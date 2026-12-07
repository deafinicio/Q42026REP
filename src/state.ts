import { create } from "zustand";
import { get, set, del } from "idb-keyval";
import {
  advance,
  chapters,
  emptyReport,
  indexFromHash,
  parseReport,
  type Report,
} from "./report";
type Menu = "index" | "edit" | "settings" | "studio" | "photo" | null;
interface State {
  step: number;
  menu: Menu;
  editMonth: number;
  data: Report;
  source: "published" | "local";
  ready: boolean;
  message: string;
  motion: boolean;
  quality: "auto" | "poster";
  goto: (i: number) => void;
  open: (m: Menu) => void;
}
export const useDeck = create<State>((update) => ({
  step: indexFromHash(location.hash),
  menu: null,
  editMonth: 0,
  data: emptyReport,
  source: "published",
  ready: false,
  message: "",
  motion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  quality: "auto",
  goto(i) {
    const step = advance(0, i);
    if (location.hash !== "#" + chapters[step].id)
      location.hash = chapters[step].id;
    update({ step, menu: null });
  },
  open(menu) {
    update({ menu });
  },
}));
window.addEventListener("hashchange", () =>
  useDeck.setState({ step: indexFromHash(location.hash), menu: null }),
);
export async function loadReport() {
  let data: Report;
  try {
    const r = await fetch("./report.json", { cache: "no-cache" });
    if (!r.ok) throw Error();
    data = parseReport(await r.json());
  } catch {
    useDeck.setState({
      message: "Опубліковані дані недоступні. Відкрито порожній каркас.",
    });
    data = emptyReport;
  }
  try {
    const draft = await get("rasb-autumn-2026");
    if (draft) {
      useDeck.setState({
        data: parseReport(draft),
        source: "local",
        ready: true,
      });
      return;
    }
  } catch {
    useDeck.setState({ message: "Локальну версію не вдалося відкрити." });
  }
  useDeck.setState({ data, source: "published", ready: true });
}
export async function saveDraft(data: Report) {
  data = parseReport(data);
  await set("rasb-autumn-2026", data);
  useDeck.setState({
    data,
    source: "local",
    menu: null,
    message: "Чернетку збережено на цьому пристрої.",
  });
}
export async function resetDraft() {
  await del("rasb-autumn-2026");
  await loadReport();
  useDeck.setState({ menu: null, message: "Відкрито опубліковану версію." });
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
