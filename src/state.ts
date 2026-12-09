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
import { hashCue, type Cue } from "./tour";
type Menu = "index" | "edit" | "settings" | "studio" | null;
interface State {
  step: number;
  cue: Cue;
  menu: Menu;
  editRoom: (typeof chapters)[number]["id"];
  data: Report;
  source: "published" | "local";
  ready: boolean;
  message: string;
  motion: boolean;
  quality: "auto" | "poster";
  goto: (i: number, cue?: Cue) => void;
  open: (m: Menu) => void;
}
export const useDeck = create<State>((update) => ({
  step: indexFromHash(location.hash),
  cue: hashCue(location.hash),
  menu: null,
  editRoom: "results",
  data: emptyReport,
  source: "published",
  ready: false,
  message: "",
  motion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  quality: "auto",
  goto(i, cue = "overview") {
    const step = advance(0, i);
    const hash =
      "#" + chapters[step].id + (cue === "overview" ? "" : "/" + cue);
    if (location.hash !== hash) history.pushState(null, "", hash);
    update({ step, cue, menu: null });
  },
  open(menu) {
    update({ menu });
  },
}));
window.addEventListener("hashchange", () =>
  useDeck.setState({
    step: indexFromHash(location.hash),
    cue: hashCue(location.hash),
    menu: null,
  }),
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
        data: mergeDraft(draft, data),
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
function mergeDraft(raw: { version?: number }, published: Report): Report {
  const draft = parseReport(raw);
  if (raw.version === 3) return draft;
  return {
    ...draft,
    months: draft.months.map((m, i) => {
      const baseline = published.months[i];
      return {
        ...m,
        sessions: m.sessions ?? baseline.sessions,
        participants: m.participants ?? baseline.participants,
        communities: m.communities ?? baseline.communities,
        highlight: m.highlight || baseline.highlight,
      };
    }),
  };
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
