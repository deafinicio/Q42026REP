import { it, expect } from "vitest";
import {
  parseReport,
  chapters,
  total,
  advance,
  emptyReport,
  indexFromHash,
  monthFromHash,
} from "../src/report";
it("preserves missing values and confirmed zeros", () => {
  const d = structuredClone(emptyReport);
  d.months[0].sessions = 0;
  expect(total(d.months, "sessions")).toBeNull();
  d.months[1].sessions = 2;
  d.months[2].sessions = 0;
  d.months[3].sessions = 0;
  d.months[4].sessions = 0;
  expect(total(parseReport(d).months, "sessions")).toBe(2);
});
it("rejects invalid numbers, months and external image URLs", () => {
  for (const value of [-1, 1.5, NaN, "0"]) {
    const d = structuredClone(emptyReport);
    Object.assign(d.months[0], { participants: value });
    expect(() => parseReport(d)).toThrow();
  }
  const d = structuredClone(emptyReport);
  d.months.reverse();
  expect(() => parseReport(d)).toThrow();
  d.months.reverse();
  d.months[0].photos.push({ src: "https://example.com/x.png", caption: "" });
  expect(() => parseReport(d)).toThrow();
});
it("bounds clicker navigation and restores deep links", () => {
  expect(advance(chapters.length - 1, 1)).toBe(chapters.length - 1);
  expect(advance(0, -1)).toBe(0);
  expect(indexFromHash("#october")).toBe(indexFromHash("#results"));
  expect(monthFromHash("#october")).toBe(2);
  expect(monthFromHash("#results/december")).toBe(4);
  expect(indexFromHash("#camp")).toBe(2);
  expect(indexFromHash("#unknown")).toBe(0);
});

it("migrates a three-month draft while keeping photos, highlights and measured zeros", () => {
  const data = structuredClone(emptyReport);
  data.months[1].photos = [
    { src: "assets/september.webp", caption: "Вересень" },
  ];
  data.months[1].participants = 0;
  data.months[1].highlight = "Подія";
  const upgraded = parseReport({
    ...data,
    version: 1,
    months: data.months.slice(1, 4),
  });
  expect(upgraded.version).toBe(3);
  expect(upgraded.months[0]).toEqual(emptyReport.months[0]);
  expect(upgraded.months[1]).toEqual(data.months[1]);
  expect(upgraded.months[3].id).toBe("november");
});

it("migrates the four-month report and keeps its photos", () => {
  const report = structuredClone(emptyReport);
  report.months[0].photos.push({
    src: "assets/august.webp",
    caption: "Серпень",
  });
  const migrated = parseReport({
    ...report,
    version: 2,
    months: report.months.slice(0, 4),
  });
  expect(migrated.months[0].photos).toEqual(report.months[0].photos);
  expect(migrated.months[4]).toEqual(emptyReport.months[4]);
});
