import { hasGallery, presentationPhotos } from "./galleries";
import { chapters, type Report } from "./report";
export type Cue = "overview" | "wall" | "map" | "dashboard" | `photo-${number}`;
export type Position = { step: number; cue: Cue };
export function cues(step: number, data: Report): Cue[] {
  const id = chapters[step].id;
  if (id === "map") return ["overview", "map", "dashboard"];
  return hasGallery(id)
    ? [
        "overview",
        "wall",
        ...presentationPhotos(id, data).map(
          (_, i) => `photo-${i + 1}` as const,
        ),
      ]
    : ["overview"];
}
export function normalizeCue(step: number, cue: Cue, data: Report): Cue {
  return cues(step, data).includes(cue) ? cue : "overview";
}
export function nextPosition(
  position: Position,
  delta: 1 | -1,
  data: Report,
): Position {
  const options = cues(position.step, data),
    i = options.indexOf(normalizeCue(position.step, position.cue, data));
  const cue = options[i + delta];
  if (cue) return { step: position.step, cue };
  const step = position.step + delta;
  return chapters[step]
    ? { step, cue: delta > 0 ? "overview" : cues(step, data).at(-1)! }
    : position;
}
export function hashCue(hash: string): Cue {
  const part = hash.replace(/^#\/?/, "").split("/")[1];
  return part &&
    (/^photo-[1-9]\d*$/.test(part) ||
      ["wall", "map", "dashboard"].includes(part))
    ? (part as Cue)
    : "overview";
}
export function photoIndex(cue: Cue) {
  return cue.startsWith("photo-") ? Number(cue.slice(6)) - 1 : -1;
}
