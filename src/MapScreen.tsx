import { t } from "./i18n";
import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, X } from "lucide-react";

const mapUrl = "https://deafinicio.github.io/mine-risk-map/";
const dashboardUrl = mapUrl + "dashboard.html?edition=20261208";

export function MapScreen({
  view,
  onKey,
  onBack,
  onNext,
  onClose,
}: {
  view: "map" | "dashboard";
  onKey: (event: KeyboardEvent) => void;
  onBack: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const toolbar = useRef<HTMLButtonElement>(null);
  const key = useRef(onKey);
  key.current = onKey;
  const url = view === "map" ? mapUrl : dashboardUrl;
  const title = view === "map" ? t("Мапа сесій") : t("Дашборд мапи");
  useEffect(() => {
    const iframe = frame.current!;
    let linked: Document | null = null;
    const listener = (event: KeyboardEvent) => key.current(event);
    const attach = () => {
      const doc = iframe.contentDocument;
      // GitHub Pages serves the presentation and map on the same origin.
      // The new document is available before it finishes loading tiles and scripts.
      if (!doc || doc === linked) return;
      const actual = new URL(doc.URL);
      const expected = new URL(url);
      if (
        actual.origin !== expected.origin ||
        actual.pathname !== expected.pathname
      )
        return;
      linked?.removeEventListener("keydown", listener, true);
      linked = doc;
      doc.addEventListener("keydown", listener, true);
      clearInterval(poll);
    };
    const poll = window.setInterval(attach, 100);
    const stop = window.setTimeout(() => clearInterval(poll), 15000);
    iframe.addEventListener("load", attach);
    attach();
    toolbar.current?.focus({ preventScroll: true });
    return () => {
      iframe.removeEventListener("load", attach);
      linked?.removeEventListener("keydown", listener, true);
      clearInterval(poll);
      clearTimeout(stop);
    };
  }, [url]);
  return (
    <section className="map-screen" role="region" aria-label={title}>
      <header className="map-controls">
        <button
          onClick={onClose}
          aria-label={t("Повернутися до залу дашборду")}
        >
          <X size={18} />
        </button>
        <h1>{title}</h1>
        <a href={url} target="_blank" rel="noopener noreferrer">
          <span>{t("Відкрити окремо")}</span>
          <ArrowUpRight size={16} />
        </a>
        <button onClick={onBack} aria-label={t("Попередній крок мапи")}>
          <ArrowLeft size={17} />
        </button>
        <button
          ref={toolbar}
          onClick={onNext}
          aria-label={t("Наступний крок мапи")}
        >
          <ArrowRight size={17} />
        </button>
      </header>
      <iframe ref={frame} title={title} src={url} allow="fullscreen" />
    </section>
  );
}
