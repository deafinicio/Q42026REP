import {
  useEffect,
  useRef,
  useState,
  lazy,
  Suspense,
  Component,
  type ReactNode,
} from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowUpRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Grid2X2,
  Maximize,
  Minimize,
  Settings2,
  X,
  CalendarDays,
  ChevronDown,
  BookOpen,
  Box,
  Image as ImageIcon,
  ArrowLeft,
  Download,
  Pencil,
  RotateCcw,
} from "lucide-react";
import {
  chapters,
  metrics,
  metricKeys,
  format,
  total,
  type Metric,
} from "./report";
import { useDeck, download, resetDraft } from "./state";
import { Relief } from "./Relief";
const Editor = lazy(() => import("./Editor"));
const Studio = lazy(() => import("./Studio"));
const titles = {
  index: "Зміст презентації",
  edit: "Редактор звіту",
  settings: "Налаштування показу",
  studio: "Майстерня моделі",
  photo: "Фотографії місяця",
};
class StudioBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p>
        Цей режим потребує WebGL 2. Закрийте майстерню, щоб повернутися до
        звіту.
      </p>
    ) : (
      this.props.children
    );
  }
}
const pad = (n: number) => String(n).padStart(2, "0");
function Chart() {
  const { data } = useDeck(),
    [key, setKey] = useState<Metric>("sessions"),
    max = Math.max(1, ...data.months.map((m) => m[key] ?? 0));
  return (
    <section className="chart-box">
      <label className="select-label">
        Показник{" "}
        <span>
          <select
            value={key}
            onChange={(e) => setKey(e.target.value as Metric)}
          >
            {metricKeys.map((k) => (
              <option key={k} value={k}>
                {metrics[k]}
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
        </span>
      </label>
      <div className="bars">
        {data.months.map((m, i) => (
          <div key={m.id}>
            <span>{chapters[i + 1].title}</span>
            <div className="track">
              <i style={{ width: ((m[key] ?? 0) * 100) / max + "%" }} />
            </div>
            <b>{format(m[key])}</b>
          </div>
        ))}
      </div>
      {key !== "communities" && (
        <div className="total">
          <span>
            {key === "participants"
              ? "Сума місячних показників"
              : "Усього за період"}
          </span>
          <b>{format(total(data.months, key))}</b>
        </div>
      )}
      <small>
        {key === "communities"
          ? "Одна громада може повторюватися в різні місяці."
          : "Пропуск означає, що показник ще не внесено."}
      </small>
    </section>
  );
}
export default function App() {
  const {
    step,
    goto,
    data,
    open,
    menu,
    source,
    quality,
    motion,
    message,
    ready,
  } = useDeck();
  const [photo, setPhoto] = useState(0),
    [full, setFull] = useState(false);
  const down = useRef<{ x: number; y: number } | null>(null),
    returnFocus = useRef<HTMLElement | null>(null);
  const month = step >= 1 && step <= 3 ? data.months[step - 1] : null;
  function showMenu(m: NonNullable<typeof menu>) {
    returnFocus.current = document.activeElement as HTMLElement;
    open(m);
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      useDeck.setState({ message: "Браузер не дозволив повноекранний режим." });
    }
  }
  useEffect(() => {
    const handle = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handle);
    return () => document.removeEventListener("fullscreenchange", handle);
  }, []);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => useDeck.setState({ message: "" }), 5200);
    return () => clearTimeout(t);
  }, [message]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      const el = e.target as HTMLElement;
      if (/INPUT|TEXTAREA|SELECT/.test(el.tagName) || el.isContentEditable)
        return;
      if (menu) return;
      if (
        [
          "ArrowRight",
          "ArrowDown",
          "PageDown",
          " ",
          "ArrowLeft",
          "ArrowUp",
          "PageUp",
          "Home",
          "End",
        ].includes(e.key)
      ) {
        if (e.key === " " && el.tagName === "BUTTON") return;
        e.preventDefault();
        if (e.key === "Home") goto(0);
        else if (e.key === "End") goto(5);
        else
          goto(
            step +
              (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key) ? -1 : 1),
          );
      } else if (e.key.toLowerCase() === "f") void fullscreen();
      else if (e.key.toLowerCase() === "m") showMenu("index");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [step, menu, goto, open]);
  const photoItem = month?.photos[photo];
  return (
    <div className={"app " + (motion ? "" : "still")}>
      <header className="mast">
        <div className="brand">
          <img src="./mark.svg" alt="" width="39" height="39" />
          <span>RASB</span>
          <i />
          <small>Харківська ОО ТЧХУ</small>
        </div>
        <div className="header-actions">
          <button className="contents-btn" onClick={() => showMenu("index")}>
            <Grid2X2 size={16} />
            Зміст
          </button>
          <span className="vline" />
          <button
            className="icon-btn"
            aria-label="Налаштування показу"
            onClick={() => showMenu("settings")}
          >
            <Settings2 size={18} />
          </button>
          <button
            className="icon-btn full"
            aria-label={full ? "Вийти з повного екрана" : "На весь екран"}
            onClick={fullscreen}
          >
            {full ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
        </div>
      </header>
      <main
        className={"stage step-" + step}
        onTouchStart={(e) => {
          if (e.touches.length === 1)
            down.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchEnd={(e) => {
          if (!down.current) return;
          const dx = e.changedTouches[0].clientX - down.current.x,
            dy = e.changedTouches[0].clientY - down.current.y;
          down.current = null;
          if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.6)
            goto(step + (dx < 0 ? 1 : -1));
        }}
      >
        <div className="stage-inner">
          <div className="story" key={step}>
            <div className="eyebrow">
              <i />
              {step === 0
                ? "ЗВІТ ПРО ДІЯЛЬНІСТЬ"
                : month
                  ? "МІСЯЧНИЙ ОГЛЯД"
                  : step === 4
                    ? "ПОКАЗНИКИ ПЕРІОДУ"
                    : "ПІДСУМКИ ПЕРІОДУ"}
            </div>
            {step === 0 ? (
              <>
                <h1>
                  Хроніка
                  <br />
                  <em>осені.</em>
                </h1>
                <p className="period">
                  <CalendarDays size={17} />
                  Вересень — листопад 2026
                </p>
                <p className="intro">
                  Відділ протимінної діяльності
                  <br />
                  Харківської обласної організації ТЧХУ
                </p>
                <button className="primary" onClick={() => goto(1)}>
                  Розпочати перегляд <ArrowRight size={18} />
                </button>
              </>
            ) : month ? (
              <>
                <h1>
                  {chapters[step].title}
                  <em>.</em>
                </h1>
                <p className="period">
                  <CalendarDays size={16} />
                  {step === 2 ? "01 — 31" : "01 — 30"} / {chapters[step].code} /
                  2026
                </p>
                <div className="metrics">
                  {metricKeys.map((k) => (
                    <div key={k}>
                      <b>{format(month[k])}</b>
                      <span>{metrics[k]}</span>
                    </div>
                  ))}
                </div>
                <p className="month-copy">
                  {month.highlight ||
                    "Показники та ключові події з’являться після наповнення звіту."}
                </p>
                {month.photos.length > 0 && (
                  <button
                    className="secondary"
                    onClick={() => {
                      setPhoto(0);
                      showMenu("photo");
                    }}
                  >
                    <ImageIcon size={16} />
                    Фотографії ({month.photos.length})
                  </button>
                )}
              </>
            ) : step === 4 ? (
              <>
                <h1>
                  Динаміка<em>.</em>
                </h1>
                <p className="period">Вересень — листопад 2026</p>
                <p className="intro">
                  Порівняння сесій, учасників і громад за три місяці.
                </p>
              </>
            ) : (
              <>
                <h1>
                  Висновки<em>.</em>
                </h1>
                <div className="findings">
                  {[
                    ["Що показав період", data.conclusions],
                    ["Наступні кроки", data.nextSteps],
                  ].map(([title, items]) => (
                    <section key={String(title)}>
                      <h2>{title}</h2>
                      {(items as string[]).length ? (
                        <ul>
                          {(items as string[]).map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      ) : (
                        <p>Очікує на наповнення</p>
                      )}
                    </section>
                  ))}
                </div>
                <button className="secondary" onClick={() => goto(0)}>
                  <RotateCcw size={15} />
                  На обкладинку
                </button>
              </>
            )}
          </div>
          <div className={"figure-wrap " + (step === 4 ? "chart-visible" : "")}>
            <Relief />
            {step === 4 && <Chart />}
          </div>
        </div>
      </main>
      <footer>
        <div className="foot-meta">
          <span className="foot-heading">
            <BookOpen size={14} />
            РОЗДІЛИ ЗВІТУ
          </span>
          <span className="pagecount">
            <b>{pad(step + 1)}</b> / {pad(chapters.length)}
          </span>
          <div className="nav-arrows">
            <button
              disabled={step === 0}
              aria-label="Попередній розділ"
              onClick={() => goto(step - 1)}
            >
              <ChevronLeft size={19} />
            </button>
            <button
              disabled={step === 5}
              aria-label="Наступний розділ"
              onClick={() => goto(step + 1)}
            >
              <ChevronRight size={19} />
            </button>
          </div>
        </div>
        <nav className="rail" aria-label="Розділи звіту">
          {chapters.map((c, i) => (
            <button
              aria-current={step === i ? "step" : undefined}
              onClick={() => goto(i)}
              key={c.id}
            >
              <span className="rail-line" />
              <small>{pad(i + 1)}</small>
              <span>{c.title}</span>
            </button>
          ))}
        </nav>
      </footer>
      <div className="sr-only" role="status" aria-live="polite">
        {chapters[step].title}, розділ {step + 1} із 6
      </div>
      <Dialog.Root
        open={!!menu}
        onOpenChange={(v) => {
          if (!v) open(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content
            className={"dialog dialog-" + menu}
            aria-describedby={undefined}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              returnFocus.current?.focus();
            }}
          >
            <div className="dialog-head">
              <Dialog.Title>{menu && titles[menu]}</Dialog.Title>
              <Dialog.Close aria-label="Закрити">
                <X size={20} />
              </Dialog.Close>
            </div>
            {menu === "index" && (
              <div className="index-list">
                {chapters.map((c, i) => (
                  <button
                    aria-current={step === i ? "step" : undefined}
                    key={c.id}
                    onClick={() => goto(i)}
                  >
                    <small>{pad(i + 1)}</small>
                    <b>{c.title}</b>
                    <ArrowUpRight size={17} />
                  </button>
                ))}
              </div>
            )}
            {menu === "settings" && (
              <div className="settings">
                <label>
                  Анімація{" "}
                  <input
                    type="checkbox"
                    checked={motion}
                    onChange={(e) =>
                      useDeck.setState({ motion: e.target.checked })
                    }
                  />
                </label>
                <label>
                  Графіка
                  <select
                    value={quality}
                    onChange={(e) =>
                      useDeck.setState({
                        quality: e.target.value as typeof quality,
                      })
                    }
                  >
                    <option value="auto">Адаптивна 3D</option>
                    <option value="poster">Запечений рендер</option>
                  </select>
                </label>
                <p className="hint">
                  Стрілки або Page Up / Page Down перемикають розділи. F —
                  повний екран. M — зміст.
                </p>
                <div className="setting-group">
                  <button disabled={!ready} onClick={() => open("edit")}>
                    <Pencil size={16} />
                    Редагувати звіт
                    <ArrowUpRight size={15} />
                  </button>
                  <button
                    onClick={() =>
                      download(
                        new Blob([JSON.stringify(data, null, 2)], {
                          type: "application/json",
                        }),
                        "report.json",
                      )
                    }
                  >
                    <Download size={16} />
                    Експортувати дані
                  </button>
                  <button onClick={() => open("studio")}>
                    <Box size={16} />
                    Відкрити майстерню моделі
                    <ArrowUpRight size={15} />
                  </button>
                  {source === "local" && (
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            "Видалити локальну чернетку та відкрити опубліковану версію?",
                          )
                        )
                          resetDraft().catch(() =>
                            useDeck.setState({
                              message: "Не вдалося відновити версію.",
                            }),
                          );
                      }}
                    >
                      <RotateCcw size={16} />
                      Відновити опубліковану версію
                    </button>
                  )}
                </div>
              </div>
            )}
            {menu === "edit" && (
              <Suspense fallback={<p>Відкриваємо редактор…</p>}>
                <Editor />
              </Suspense>
            )}
            {menu === "studio" && (
              <StudioBoundary>
                <Suspense fallback={<p>Завантажуємо інструменти…</p>}>
                  <Studio />
                </Suspense>
              </StudioBoundary>
            )}
            {menu === "photo" && photoItem && (
              <div className="photo-show">
                <img
                  src={photoItem.src}
                  alt={photoItem.caption || "Фотографія місяця"}
                />
                <p>{photoItem.caption}</p>
                <div>
                  <button
                    aria-label="Попереднє фото"
                    disabled={photo === 0}
                    onClick={() => setPhoto(photo - 1)}
                  >
                    <ArrowLeft />
                  </button>
                  {photo + 1} / {month!.photos.length}
                  <button
                    aria-label="Наступне фото"
                    disabled={photo === month!.photos.length - 1}
                    onClick={() => setPhoto(photo + 1)}
                  >
                    <ArrowRight />
                  </button>
                </div>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </div>
  );
}
