import { it, expect } from "vitest";
import {
  parseReport,
  total,
  advance,
  emptyReport,
  indexFromHash,
} from "../src/report";
it("preserves missing values and confirmed zeros", () => {
  const d = structuredClone(emptyReport);
  d.months[0].sessions = 0;
  expect(total(d.months, "sessions")).toBeNull();
  d.months[1].sessions = 2;
  d.months[2].sessions = 0;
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
  expect(advance(5, 1)).toBe(5);
  expect(advance(0, -1)).toBe(0);
  expect(indexFromHash("#october")).toBe(2);
  expect(indexFromHash("#unknown")).toBe(0);
});
