import { useEffect, useState, useCallback } from "react";
import type { Project, Recap } from "./types";

const KEY = "recap-studio-projects";

function read(): Project[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}
function write(p: Project[]) {
  localStorage.setItem(KEY, JSON.stringify(p));
  window.dispatchEvent(new Event("projects-changed"));
}

export function getProject(id: string) {
  return read().find((p) => p.id === id);
}

export function saveProject(p: Project) {
  const all = read().filter((x) => x.id !== p.id);
  write([{ ...p, updatedAt: Date.now() }, ...all]);
}

export function deleteProject(id: string) {
  write(read().filter((p) => p.id !== id));
}

export function useProjects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const refresh = useCallback(() => setProjects(read()), []);
  useEffect(() => {
    refresh();
    window.addEventListener("projects-changed", refresh);
    return () => window.removeEventListener("projects-changed", refresh);
  }, [refresh]);
  return projects;
}

export const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
export const readTime = (words: number) => {
  const sec = Math.round((words / 150) * 60);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
};

export const scriptText = (r: Recap) => r.scenes.map((s) => s.narration).join("\n\n");

export function toMarkdown(title: string, r: Recap, shorts: Recap[] = []) {
  const block = (x: Recap) =>
    x.scenes
      .map(
        (s) =>
          `### Scene ${s.n} — ${s.chapter}\n\n${s.narration}\n\n> 🎬 **Cut:** ${s.visual}  \n> ⏱ **Timecode:** ${s.timecode} · **Clip:** ${s.duration}`,
      )
      .join("\n\n");
  let md = `# ${title} — ${r.mode === "long" ? "Long-Form Recap" : "Short"}\n\n## Script & Cut Guide\n\n${block(r)}\n\n## Titles\n${r.titles.map((t) => `- ${t}`).join("\n")}\n\n## Description\n\n${r.description}\n\n## Tags\n${r.tags.join(", ")}\n\n## Hashtags\n${r.hashtags.join(" ")}\n`;
  shorts.forEach((s, i) => {
    md += `\n\n---\n\n## Short ${i + 1}: ${s.label ?? ""}\n\n${block(s)}\n`;
  });
  return md;
}

export function download(name: string, content: string, type = "text/markdown") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
