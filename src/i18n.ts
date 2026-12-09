import { create } from "zustand";
import translations from "./translations.json";
export type Language = "uk" | "en";
export type Theme = "light" | "dark";
function preference(key: string, fallback: string) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}
export const usePreferences = create<{
  language: Language;
  theme: Theme;
  setLanguage: (language: Language) => void;
  setTheme: (theme: Theme) => void;
}>((set) => ({
  language: preference("rasb-language", "uk") === "en" ? "en" : "uk",
  theme: preference("rasb-theme", "light") === "dark" ? "dark" : "light",
  setLanguage(language) {
    try {
      localStorage.setItem("rasb-language", language);
    } catch {}
    set({ language });
    applyPreferences();
  },
  setTheme(theme) {
    try {
      localStorage.setItem("rasb-theme", theme);
    } catch {}
    set({ theme });
    applyPreferences();
  },
}));
export function t(value: string): string {
  return usePreferences.getState().language === "en"
    ? ((translations as Record<string, string>)[value] ??
        value
          .split("\n")
          .map((line) => (translations as Record<string, string>)[line] ?? line)
          .join("\n"))
    : value;
}
export function bilingual(uk: string, en?: string) {
  return usePreferences.getState().language === "en" ? (en ?? t(uk)) : uk;
}
function applyPreferences() {
  const { language, theme } = usePreferences.getState();
  document.documentElement.lang = language;
  document.documentElement.dataset.theme = theme;
  document.title =
    language === "en"
      ? "Mine Action · Kharkiv Regional Branch"
      : "Протимінна діяльність · Харківська ОО ТЧХУ";
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", theme === "light" ? "#ffffff" : "#060b16");
}
applyPreferences();
