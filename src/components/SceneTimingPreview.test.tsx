import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SceneTimingPreview } from "./SceneTimingPreview";
import type { Recap } from "@/lib/types";

afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it("speaks selected scenes, pauses, resumes and advances with the selected speed", () => {
  vi.useFakeTimers();
  const synth = { speak: vi.fn(), cancel: vi.fn(), pause: vi.fn(), resume: vi.fn() };
  vi.stubGlobal("speechSynthesis", synth);
  class Utterance { rate = 1; onend: (() => void) | null = null; constructor(public text: string) {} }
  vi.stubGlobal("SpeechSynthesisUtterance", Utterance);
  const recap: Recap = { mode: "long", titles: [], description: "", tags: [], hashtags: [], scenes: [
    { n: 1, chapter: "First", narration: "First scene.", visual: "", duration: "3.5s", timecode: "00:00:00" },
    { n: 2, chapter: "Second", narration: "Second scene.", visual: "", duration: "3.5s", timecode: "00:00:04" }
  ] };
  render(<SceneTimingPreview recap={recap} />);
  fireEvent.click(screen.getByRole("radio", { name: "1.2x speed" }));
  fireEvent.click(screen.getByRole("button", { name: "Play", exact: true }));
  expect(synth.speak.mock.calls[0]?.[0].text).toBe("First scene.");
  expect(synth.speak.mock.calls[0]?.[0].rate).toBe(1.2);
  act(() => vi.advanceTimersByTime(1000));
  fireEvent.click(screen.getByRole("button", { name: "Pause", exact: true }));
  expect(synth.pause).toHaveBeenCalledOnce();
  expect(screen.getByRole("status")).toHaveTextContent("Paused");
  fireEvent.click(screen.getByRole("button", { name: "Resume", exact: true }));
  expect(synth.resume).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "Next Scene", exact: true }));
  expect(synth.speak.mock.calls.at(-1)?.[0].text).toBe("Second scene.");
  expect(synth.speak.mock.calls.at(-1)?.[0].rate).toBe(1.2);
  fireEvent.click(screen.getByRole("button", { name: "Reset", exact: true }));
  expect(screen.getByRole("status")).toHaveTextContent("Stopped");
});