import { useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { months as calendar, period } from "./exhibits";
import { format, metrics, type Metric, type Month } from "./report";
import "./dynamics.css";

const options: Metric[] = ["participants", "sessions", "communities"];
const unit = {
  participants: "учасників",
  sessions: "сесій",
  communities: "громад",
} satisfies Record<Metric, string>;

function axisInterval(values: (number | null)[]) {
  const target = Math.max(1, ...values.map((value) => value ?? 0)) / 4;
  const scale = 10 ** Math.floor(Math.log10(Math.max(1, target)));
  return (
    scale *
    ([1, 1.25, 1.5, 2, 2.5, 5, 10].find(
      (mark) => Math.round(mark * scale) >= target,
    ) ?? 10)
  );
}

function drawCurve(
  canvas: HTMLCanvasElement,
  values: (number | null)[],
  max: number,
  accent: string,
) {
  const { width, height } = canvas.getBoundingClientRect();
  const ctx = canvas.getContext("2d");
  if (!ctx || !width || !height) return;

  const ratio = Math.max(1, Math.min(3, window.devicePixelRatio));
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);

  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, `color-mix(in srgb, ${accent} 18%, transparent)`);
  gradient.addColorStop(1, "transparent");
  ctx.fillStyle = gradient;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";

  // Each contiguous run gets its own line and area. Unknown months stay open.
  const runs: { x: number; y: number }[][] = [];
  values.forEach((value, index) => {
    if (value === null) return;
    if (index === 0 || values[index - 1] === null) runs.push([]);
    runs.at(-1)!.push({
      x: (index * width) / Math.max(1, values.length - 1),
      y: height * (1 - value / max),
    });
  });
  for (const run of runs) {
    if (run.length < 2) continue;
    const path = new Path2D();
    path.moveTo(run[0].x, run[0].y);
    run.slice(1).forEach((point) => path.lineTo(point.x, point.y));
    const area = new Path2D(path);
    area.lineTo(run.at(-1)!.x, height);
    area.lineTo(run[0].x, height);
    area.closePath();
    ctx.fill(area);
    ctx.stroke(path);
  }
}

export function DynamicsChart({
  months,
  initialMonth,
}: {
  months: Month[];
  initialMonth: number | null;
}) {
  const [metric, setMetric] = useState<Metric>("participants");
  const [selected, setSelected] = useState<number | null>(initialMonth);
  const [preview, setPreview] = useState<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const values = months.map((month) => month[metric]);
  const interval = axisInterval(values);
  const max = Math.round(interval) * 4;
  const selectedValues = (
    selected === null ? values : [values[selected]]
  ).filter((value): value is number => value !== null);
  const selectedMonth = selected === null ? null : months[selected];
  const point = preview;
  const x = (index: number) => (100 * index) / Math.max(1, months.length - 1);

  let summary = format(null);
  if (selectedValues.length) {
    if (metric === "communities" && selected === null) {
      const low = Math.min(...selectedValues);
      const high = Math.max(...selectedValues);
      summary = low === high ? format(high) : `${format(low)}–${format(high)}`;
    } else {
      summary = format(selectedValues.reduce((sum, value) => sum + value, 0));
    }
  }

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const accent = getComputedStyle(canvas).getPropertyValue("--accent").trim();
    const redraw = () =>
      drawCurve(
        canvas,
        months.map((month) => month[metric]),
        max,
        accent,
      );
    redraw();
    const observer = new ResizeObserver(redraw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [months, metric, max]);

  return (
    <section className="dynamics-card" aria-labelledby="dynamics-title">
      <div className="dynamics-head">
        <div>
          <p className="dynamics-period">{period}</p>
          <h1 id="dynamics-title">Робота в цифрах</h1>
        </div>
      </div>
      <div className="dynamics-options" role="group" aria-label="Показник">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={metric === option}
            onClick={() => {
              setMetric(option);
              setPreview(null);
            }}
          >
            {metrics[option]}
          </button>
        ))}
      </div>
      <div className="dynamics-summary">
        <div aria-live="polite">
          <strong data-testid="dynamics-total">{summary}</strong>
          <span>
            {unit[metric]} ·{" "}
            {selected !== null
              ? calendar[selected].title.toLowerCase()
              : metric === "communities"
                ? "на місяць"
                : "за місяці з даними"}
          </span>
        </div>
      </div>
      <div className="dynamics-chart">
        <div className="dynamics-grid" aria-hidden="true">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} style={{ top: `${index * 25}%` }}>
              <span>{format((4 - index) * Math.round(interval))}</span>
            </div>
          ))}
        </div>
        <div
          className="dynamics-plot"
          role="group"
          aria-label={`${metrics[metric]} за місяцями`}
        >
          <canvas ref={canvasRef} aria-hidden="true" />
          {values.map(
            (value, index) =>
              value !== null && (
                <button
                  type="button"
                  className="dynamics-marker"
                  key={months[index].id}
                  aria-label={`${calendar[index].title} 2026: ${format(value)} ${unit[metric]}`}
                  aria-pressed={selected === index}
                  style={{
                    left: `${x(index)}%`,
                    top: `${100 * (1 - value / max)}%`,
                  }}
                  onMouseEnter={() => setPreview(index)}
                  onMouseLeave={() => setPreview(null)}
                  onFocus={() => setPreview(index)}
                  onBlur={() => setPreview(null)}
                  onClick={() => setSelected(index)}
                >
                  <span aria-hidden="true">{format(value)}</span>
                </button>
              ),
          )}
          {point !== null && values[point] !== null && (
            <div
              className="dynamics-tooltip"
              aria-hidden="true"
              style={{
                left: `clamp(75px, ${x(point)}%, calc(100% - 75px))`,
                top: `clamp(-22px, calc(${100 * (1 - values[point]! / max)}% - 76px), 100%)`,
              }}
            >
              <span>{calendar[point].title} 2026</span>
              <strong>
                {format(values[point])} {unit[metric]}
              </strong>
            </div>
          )}
        </div>
      </div>
      <div className="dynamics-months" role="group" aria-label="Місяці">
        {months.map((month, index) => (
          <button
            type="button"
            key={month.id}
            aria-pressed={selected === index}
            data-empty={values[index] === null || undefined}
            style={{ left: `${x(index)}%` }}
            aria-label={
              calendar[index].title +
              (values[index] === null ? " · даних ще немає" : "")
            }
            onClick={() => {
              setSelected(index);
              setPreview(null);
            }}
          >
            <span className="dynamics-month-name">{calendar[index].title}</span>
            <span className="dynamics-month-short" aria-hidden="true">
              {calendar[index].title.slice(0, 3)}
            </span>
          </button>
        ))}
      </div>
      <div className="dynamics-footer">
        <p role="status">
          {selected !== null && values[selected] === null
            ? "Дані за цей місяць ще не внесено."
            : metric === "communities"
              ? "Одна громада може повторюватися в різні місяці."
              : "Обери місяць, щоб переглянути його показник."}
        </p>
        <button
          type="button"
          onClick={() => {
            setSelected(null);
            setPreview(null);
          }}
        >
          Увесь період <ArrowUpRight size={14} />
        </button>
      </div>
      {selectedMonth && (
        <div className="dynamics-month-detail">
          <dl>
            {options.map((key) => (
              <div key={key}>
                <dt>{metrics[key]}</dt>
                <dd>{format(selectedMonth[key])}</dd>
              </div>
            ))}
          </dl>
          {selectedMonth.highlight && (
            <section>
              <h2>Ключові події</h2>
              <ul>
                {selectedMonth.highlight
                  .split("\n")
                  .filter(Boolean)
                  .map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </section>
  );
}
