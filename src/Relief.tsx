import { useState, useRef, useEffect } from "react";
import { Box, Layers3 } from "lucide-react";
import { useDeck } from "./state";
import { chapters } from "./report";
export function Relief() {
  const canvas = useRef<HTMLCanvasElement>(null),
    [mode, setMode] = useState("2D");
  const { step, quality, goto } = useDeck();
  useEffect(() => {
    setMode("2D");
    if (quality === "poster") return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      import("./scene")
        .then((m) => {
          if (!ctrl.signal.aborted && canvas.current)
            return m.startScene(canvas.current, ctrl.signal, (v) => {
              if (!ctrl.signal.aborted) setMode(v);
            });
        })
        .catch(() => {
          if (!ctrl.signal.aborted) setMode("2D");
        });
    }, 180);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [quality]);
  return (
    <figure
      className="relief"
      aria-label="Об’ємна композиція з трьох шарів рельєфу"
    >
      <div className="viz-caption">
        <span className="crosshair">+</span> АТЛАС ПЕРІОДУ
      </div>
      <div className="visual-field">
        <div className="halo" />
        <img
          className={"poster " + (mode !== "2D" ? "hidden-media" : "")}
          src="./assets/relief.webp"
          alt=""
          fetchPriority="high"
        />
        {quality === "auto" && (
          <canvas
            className={"live-scene " + (mode === "2D" ? "hidden-media" : "")}
            ref={canvas}
            aria-hidden
          />
        )}
      </div>
      <div className="layer-keys" aria-label="Перейти до місяця">
        {chapters.slice(1, 4).map((c, i) => (
          <button
            key={c.id}
            aria-label={"Відкрити " + c.title.toLowerCase()}
            onClick={() => goto(i + 1)}
            className={step === i + 1 ? "chosen" : ""}
          >
            <i />
            {c.code}
          </button>
        ))}
      </div>
      <figcaption>
        <span>
          <Layers3 size={13} />{" "}
          {step > 0 && step < 4
            ? "ШАР " + chapters[step].code
            : "ТРИ ШАРИ ПЕРІОДУ"}
        </span>
        <span>
          <Box size={12} />
          {mode === "2D" ? "РЕНДЕР" : mode.toUpperCase()}
        </span>
      </figcaption>
    </figure>
  );
}
