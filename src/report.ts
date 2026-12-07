export const chapters = [
  { id: "cover", title: "Обкладинка", code: "00" },
  { id: "september", title: "Вересень", code: "09" },
  { id: "october", title: "Жовтень", code: "10" },
  { id: "november", title: "Листопад", code: "11" },
  { id: "results", title: "Динаміка", code: "Σ" },
  { id: "outlook", title: "Висновки", code: "→" },
] as const;
export const metrics = {
  sessions: "Сесії",
  participants: "Учасники",
  communities: "Громади",
} as const;
export type Metric = keyof typeof metrics;
export type Photo = { src: string; caption: string };
export type Month = { id: string; highlight: string; photos: Photo[] } & Record<
  Metric,
  number | null
>;
export interface Report {
  version: 1;
  months: Month[];
  conclusions: string[];
  nextSteps: string[];
}
export const metricKeys = Object.keys(metrics) as Metric[];
export const emptyReport: Report = {
  version: 1,
  months: chapters
    .slice(1, 4)
    .map(({ id }) => ({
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
  return (
    /^assets\/(?!.*\.\.\/)[\w./%-]+$/u.test(value.src) ||
    /^data:image\/(png|jpeg|webp);base64,[a-z\d+/=]+$/i.test(value.src)
  );
}
export function parseReport(raw: unknown): Report {
  const r = raw as Report | null;
  if (
    !r ||
    r.version !== 1 ||
    !Array.isArray(r.months) ||
    r.months.length !== 3 ||
    !list(r.conclusions) ||
    !list(r.nextSteps)
  )
    throw Error("Перевірте версію та структуру звіту.");
  r.months.forEach((m, i) => {
    if (
      !m ||
      m.id !== chapters[i + 1].id ||
      typeof m.highlight !== "string" ||
      !Array.isArray(m.photos) ||
      !m.photos.every(photo) ||
      !metricKeys.every(
        (k) => m[k] === null || (Number.isSafeInteger(m[k]) && m[k]! >= 0),
      )
    )
      throw Error("Перевірте дані за місяць «" + chapters[i + 1].title + "».");
  });
  return r;
}
export function indexFromHash(hash: string) {
  return Math.max(
    0,
    chapters.findIndex((s) => s.id === hash.replace(/^#\/?/, "")),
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
