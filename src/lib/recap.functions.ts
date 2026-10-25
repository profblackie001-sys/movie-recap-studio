import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Movie, Recap } from "./types";

const SYS =
  "You are an expert movie recap scriptwriter for YouTube recap channels. You write gripping, present-tense, second-person-free narration that hooks viewers instantly.";

/** Movie discovery uses TMDB only — never Lovable AI credits. */
export const discoverMovies = createServerFn({ method: "POST" })
  .inputValidator(z.object({ category: z.string().max(80), query: z.string().max(200).optional() }))
  .handler(async ({ data }): Promise<Movie[]> => {
    const { searchMovies, categoryMovies } = await import("./tmdb.server");
    return data.query ? searchMovies(data.query) : categoryMovies(data.category);
  });

const recapShape = `{"scenes":[{"n":number,"chapter":string,"narration":string,"visual":string (precise shot to cut to),"timecode":string ("HH:MM:SS" estimated position in the film),"duration":string (clip length e.g. "6s")}],"titles":string[5 high-CTR titles],"description":string (SEO YouTube description with a spoiler warning line and chapter timestamps like 00:00 Hook),"tags":string[15],"hashtags":string[8 including #]}`;

export const generateRecap = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      title: z.string().max(200),
      year: z.number().optional(),
      source: z.string().max(60000).optional(),
      mode: z.enum(["long", "short"]),
    }),
  )
  .handler(async ({ data }) => {
    const { runJson } = await import("./ai.server");
    const spec =
      data.mode === "long"
        ? "LONG-FORM YouTube recap (8-15 min). Total narration 1,200-2,200 words across 14-22 scenes. Chapters in order: Hook, Setup, Escalation, Twist, Climax, Resolution. Each scene narration 60-130 words. Clip durations 15-45s."
        : "SHORTS/TikTok script (30-60s). Total narration 100-140 words across 8-14 rapid scenes. Open with an insane hook, end on a cliffhanger. Chapters: Hook, Build, Cliffhanger. Each clip 2-4s.";
    const src = data.source ? `\nSource material (plot/subtitles):\n${data.source.slice(0, 50000)}` : "";
    const r = await runJson<Omit<Recap, "mode">>(
      SYS,
      `Movie: ${data.title}${data.year ? ` (${data.year})` : ""}.\nWrite a ${spec}${src}\nReturn ${recapShape}`,
    );
    return { ...r, mode: data.mode } as Recap;
  });

export const extractShorts = createServerFn({ method: "POST" })
  .inputValidator(z.object({ title: z.string().max(200), script: z.string().max(40000) }))
  .handler(async ({ data }) => {
    const { runJson } = await import("./ai.server");
    const r = await runJson<{ shorts: (Omit<Recap, "mode">)[] }>(
      SYS,
      `From this long-form recap of "${data.title}", extract 3 viral 60-second Shorts from different peak moments. Each: 100-140 words, 8-12 scenes of 2-4s, insane hook opener, cliffhanger ending, a "label" naming the moment.\nRecap:\n${data.script}\nReturn {"shorts":[{"label":string, ...${recapShape.slice(1)}]}`,
    );
    return (r.shorts ?? []).map((s) => ({ ...s, mode: "short" as const }));
  });
