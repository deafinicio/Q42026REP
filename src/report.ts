import { type FeatureGallery, isFeatureGallery } from "./galleries";
import { months, rooms, type RoomId } from "./exhibits";

export const chapters = [
  { id: "cover", title: "Обкладинка" },
  ...rooms,
  { id: "finale", title: "Завершення" },
] as const;
export const metrics = {
  sessions: "Сесії",
  participants: "Учасники",
  communities: "Громади",
} as const;
export type Metric = keyof typeof metrics;
export type Photo = { src: string; caption: string; captionEn?: string };
export type SlideCopy = {
  title: string;
  label: string;
  date: string;
  description: string;
  items: string[];
  figure?: string;
};
export type SlideContent = { uk: SlideCopy; en: SlideCopy; photos?: Photo[] };
export type SlideId = "cover" | "finale" | RoomId;
export type Month = {
  id: string;
  highlight: string;
  highlightEn?: string;
  photos: Photo[];
} & Record<Metric, number | null>;
export interface Report {
  version: 3;
  months: Month[];
  featurePhotos?: Partial<Record<FeatureGallery, Photo[]>>;
  conclusions: string[];
  nextSteps: string[];
  conclusionsEn?: string[];
  nextStepsEn?: string[];
  slides?: Partial<Record<SlideId, SlideContent>>;
}
export const metricKeys = Object.keys(metrics) as Metric[];
export const emptyReport: Report = {
  version: 3,
  months: months.map(({ id }) => ({
    id,
    highlight: "",
    photos: [],
    sessions: null,
    participants: null,
    communities: null,
  })),
  conclusions: [],
  nextSteps: [],
};
const list = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");
function photo(value: unknown): value is Photo {
  if (
    !value ||
    typeof value !== "object" ||
    !("src" in value) ||
    typeof value.src !== "string" ||
    !("caption" in value) ||
    typeof value.caption !== "string"
  )
    return false;
  if ("captionEn" in value && typeof value.captionEn !== "string") return false;
  return (
    /^assets\/(?!.*\.\.\/)[\w./%-]+$/u.test(value.src) ||
    /^data:image\/(png|jpeg|webp);base64,[a-z\d+/=]+$/i.test(value.src)
  );
}
export function parseReport(raw: unknown): Report {
  const candidate = raw as
    | (Omit<Report, "version"> & { version: number })
    | null;
  let r = candidate;
  if (candidate && Array.isArray(candidate.months)) {
    const months = candidate.months;
    if (candidate.version === 1 && months.length === 3) {
      r = {
        ...candidate,
        version: 3,
        months: [
          { ...emptyReport.months[0] },
          ...months,
          { ...emptyReport.months[4] },
        ],
      };
    } else if (candidate.version === 2 && months.length === 4) {
      r = {
        ...candidate,
        version: 3,
        months: [...months, { ...emptyReport.months[4] }],
      };
    }
  }
  if (
    !r ||
    r.version !== 3 ||
    !Array.isArray(r.months) ||
    r.months.length !== months.length ||
    !list(r.conclusions) ||
    !list(r.nextSteps)
  )
    throw Error("Перевірте версію та структуру звіту.");
  r.months.forEach((m, i) => {
    if (
      !m ||
      m.id !== months[i].id ||
      typeof m.highlight !== "string" ||
      (m.highlightEn !== undefined && typeof m.highlightEn !== "string") ||
      !Array.isArray(m.photos) ||
      !m.photos.every(photo) ||
      !metricKeys.every(
        (k) => m[k] === null || (Number.isSafeInteger(m[k]) && m[k]! >= 0),
      )
    )
      throw Error("Перевірте дані за місяць «" + months[i].title + "».");
  });
  if (
    r.featurePhotos !== undefined &&
    (!r.featurePhotos ||
      typeof r.featurePhotos !== "object" ||
      Array.isArray(r.featurePhotos) ||
      !Object.entries(r.featurePhotos).every(
        ([id, photos]) =>
          isFeatureGallery(id) && Array.isArray(photos) && photos.every(photo),
      ))
  ) {
    throw Error("Перевірте фотогалереї тематичних залів.");
  }
  const extended = r as Report;
  for (const key of ["conclusionsEn", "nextStepsEn"] as const)
    if (extended[key] !== undefined && !list(extended[key]))
      throw Error("Перевірте англійський текст висновків.");
  if (extended.slides !== undefined) {
    if (
      !extended.slides ||
      typeof extended.slides !== "object" ||
      Array.isArray(extended.slides)
    )
      throw Error("Перевірте вміст кімнат.");
    for (const [id, slide] of Object.entries(extended.slides)) {
      if (
        !chapters.some((chapter) => chapter.id === id) ||
        !slide ||
        !["uk", "en"].every((lang) => {
          const copy = slide[lang as "uk" | "en"];
          return (
            copy &&
            ["title", "label", "date", "description"].every(
              (key) => typeof copy[key as keyof SlideCopy] === "string",
            ) &&
            list(copy.items) &&
            (copy.figure === undefined || typeof copy.figure === "string")
          );
        }) ||
        (slide.photos !== undefined &&
          (!Array.isArray(slide.photos) || !slide.photos.every(photo)))
      )
        throw Error("Перевірте тексти й фотографії кімнати.");
    }
  }
  return extended;
}
export function monthFromHash(hash: string) {
  const [chapter, cue] = hash.replace(/^#\/?/, "").split("/");
  const index = months.findIndex(
    ({ id }) => id === (chapter === "results" ? cue : chapter),
  );
  return index === -1 ? null : index;
}
export function indexFromHash(hash: string) {
  const [id] = hash.replace(/^#\/?/, "").split("/");
  const target =
    id === "outlook" || monthFromHash(hash) !== null ? "results" : id;
  return Math.max(
    0,
    chapters.findIndex((chapter) => chapter.id === target),
  );
}
export function advance(step: number, delta: number) {
  return Math.min(chapters.length - 1, Math.max(0, step + delta));
}
export function total(rows: Month[], key: "sessions" | "participants") {
  return rows.some((row) => row[key] === null)
    ? null
    : rows.reduce((n, row) => n + row[key]!, 0);
}
export const format = (n: number | null) =>
  n === null ? "—" : n.toLocaleString("uk-UA");
