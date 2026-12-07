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
  Images,
  DoorOpen,
  MapPin,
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
import { Exhibition, ExhibitLinks, PhotoWall } from "./Exhibition";
import { exhibits, rooms, period } from "./exhibits";
import { MapScreen } from "./MapScreen";
import {
  galleryPhotos,
  hasGallery,
  isFeatureGallery,
  presentationPhotos,
  featureGalleryIds,
} from "./galleries";
import { nextPosition, normalizeCue, photoIndex } from "./tour";
const Editor = lazy(() => import("./Editor"));
const Studio = lazy(() => import("./Studio"));
const titles = {
  index: "Зміст презентації",
  edit: "Редактор звіту",
  settings: "Налаштування показу",
  studio: "Майстерня моделі",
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
  const scale = 10 ** Math.floor(Math.log10(Math.max(1, max / 4)));
  const step =
    ([1, 1.25, 1.5, 2, 2.5, 5, 10].find((mark) => mark * scale >= max / 4) ??
      10) * scale;
  const axis = Array.from(
    { length: 5 },
    (_, i) => Math.round(i * step * 100) / 100,
  );
  const limit = axis.at(-1)!;
  const reported = data.months.filter((m) => m[key] !== null);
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
      <div
        className="horizontal-chart"
        role="img"
        aria-label={
          metrics[key] +
          " за місяцями: " +
          data.months
            .map(
              (m, i) =>
                `${chapters[i + 1].title} ${m[key] === null ? "дані відсутні" : format(m[key])}`,
            )
            .join(", ")
        }
      >
        <div className="chart-axis" aria-hidden="true">
          <span />
          {
            <div>
              {axis.map((value) => (
                <span key={value}>{value.toLocaleString("uk-UA")}</span>
              ))}
            </div>
          }
          <span />
        </div>
        {data.months.map((m, i) => (
          <div className="chart-row" key={m.id} aria-hidden="true">
            <span>{chapters[i + 1].title}</span>
            <div className="chart-plot">
              {m[key] === null ? (
                <span className="chart-no-data">Дані ще не внесено</span>
              ) : m[key] === 0 ? (
                <span className="chart-zero" />
              ) : (
                <div
                  className="chart-bar"
                  style={{ width: `${(m[key]! / limit) * 100}%` }}
                />
              )}
            </div>
            <b>{format(m[key])}</b>
          </div>
        ))}
      </div>
      {key !== "communities" && (
        <div className="total">
          <span>
            {reported.length !== data.months.length
              ? "Підсумок за місяці з даними"
              : key === "participants"
                ? "Сума місячних показників"
                : "Усього за період"}
          </span>
          <b>{format(reported.length ? total(reported, key) : null)}</b>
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
    cue: rawCue,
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
  const [full, setFull] = useState(false);
  const down = useRef<{ x: number; y: number } | null>(null),
    returnFocus = useRef<HTMLElement | null>(null),
    photoDialog = useRef<HTMLDivElement>(null);
  const exhibitIndex = step - 1;
  const exhibit = rooms[exhibitIndex];
  const month = data.months[exhibitIndex];
  const cue = normalizeCue(step, rawCue, data);
  const gallery = cue === "wall" || photoIndex(cue) >= 0;
  const photo = photoIndex(cue);
  const galleryId = exhibit?.id ?? "";
  const galleryAvailable = hasGallery(galleryId);
  const photos = galleryPhotos(galleryId, data);
  const presentedPhotos = presentationPhotos(galleryId, data);
  const photoItem = presentedPhotos[photo];
  const photoIsIllustration = galleryAvailable && !photos.length;
  const galleryTab = month
    ? exhibitIndex
    : isFeatureGallery(galleryId)
      ? exhibits.length + featureGalleryIds.indexOf(galleryId)
      : 0;
  const mapScreen = cue === "map" || cue === "dashboard" ? cue : null;
  const mapRoom = exhibit?.id === "map",
    studioRoom = exhibit?.id === "studio",
    vrRoom = exhibit?.id === "vr";
  function move(delta: 1 | -1) {
    const pos = nextPosition({ step, cue }, delta, data);
    goto(pos.step, pos.cue);
  }
  const chart = chapters[step].id === "results";
  const cover = step === 0;
  const inTour = cover || !!exhibit;
  function enter(index: number) {
    goto(index + 1);
  }
  function addPhoto() {
    if (!ready || !galleryAvailable) return;
    useDeck.setState({ editMonth: galleryTab });
    showMenu("edit");
  }
  function openPhoto(index: number) {
    if (!presentedPhotos[index]) {
      addPhoto();
      return;
    }
    returnFocus.current = document.activeElement as HTMLElement;
    goto(step, `photo-${index + 1}`);
  }
  useEffect(() => {
    if (cue === "overview" || cue === "wall") window.scrollTo(0, 0);
  }, [step, cue]);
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
  function handleKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || menu) return;
    const element = e.target as HTMLElement | null;
    if (
      /INPUT|TEXTAREA|SELECT/.test(element?.tagName ?? "") ||
      element?.isContentEditable
    )
      return;
    if (e.key === "Escape" && (gallery || mapScreen)) {
      if (!photoItem) goto(step);
      return;
    }
    if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      goto(e.key === "Home" ? 0 : chapters.length - 1);
    } else if (
      [
        "ArrowRight",
        "ArrowDown",
        "PageDown",
        " ",
        "ArrowLeft",
        "ArrowUp",
        "PageUp",
      ].includes(e.key)
    ) {
      if (e.key === " " && /BUTTON|A/.test(element?.tagName ?? "")) return;
      e.preventDefault();
      if (mapScreen) e.stopPropagation();
      move(["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key) ? -1 : 1);
    } else if (e.key.toLowerCase() === "f") void fullscreen();
    else if (e.key.toLowerCase() === "m") showMenu("index");
  }
  useEffect(() => {
    // Radix also handles Escape in the photo dialog, where it restores the wall.
    const key = (e: KeyboardEvent) => handleKey(e);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [step, cue, menu, data, mapScreen]);
  return (
    <div className={"app " + (motion ? "" : "still")}>
      <header className="mast" inert={!!mapScreen}>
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
        inert={!!mapScreen}
        className={
          "stage step-" +
          step +
          (inTour ? " tour-stage" : " summary-stage") +
          (chart ? " results-stage" : "")
        }
        style={
          exhibit
            ? ({ "--accent": exhibit.color } as React.CSSProperties)
            : undefined
        }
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
            move(dx < 0 ? 1 : -1);
        }}
      >
        {inTour && (
          <div
            className={
              "tour " +
              (cover ? "tour-cover" : "tour-room") +
              (gallery && exhibit ? " tour-wall" : "")
            }
          >
            <Exhibition
              index={cover ? -1 : exhibitIndex}
              gallery={!!exhibit && gallery}
              photos={presentedPhotos}
              onSelect={enter}
              onPhoto={openPhoto}
            />
            {cover ? (
              <div className="tour-cover-copy">
                <div className="eyebrow">
                  <i /> ЗВІТ ПРО ДІЯЛЬНІСТЬ
                </div>
                <h1>
                  Протимінна
                  <br />
                  <em>діяльність.</em>
                </h1>
                <p>Харківська обласна організація ТЧХУ</p>
                <span className="tour-period">
                  <CalendarDays size={16} />
                  {period}
                </span>
              </div>
            ) : (
              <div className="tour-room-copy" key={exhibit.id}>
                <button className="tour-return" onClick={() => goto(0)}>
                  <ArrowLeft size={16} /> До входу
                </button>
                <p className="room-date">
                  {month
                    ? exhibit.title + " · " + exhibit.code + " / 2026"
                    : mapRoom
                      ? "Харківська область"
                      : studioRoom
                        ? "Запуск · грудень 2026"
                        : "Початок використання · 2027"}
                </p>
                <h1>{gallery ? "Фотостінка" : exhibit.theme}</h1>
                {gallery ? (
                  <p className="room-description">
                    {photoIsIllustration
                      ? "Фото для цього залу ще не додано. Наступне натискання відкриє ілюстрацію залу."
                      : "Натисни «вперед», щоб переглядати зображення крупним планом."}
                  </p>
                ) : (
                  <>
                    <p className="room-description">{exhibit.description}</p>
                    {month && (
                      <>
                        <div className="room-metrics">
                          {metricKeys.map((k) => (
                            <div key={k}>
                              <b>{format(month[k])}</b>
                              <span>{metrics[k]}</span>
                            </div>
                          ))}
                        </div>
                        {month.sessions === null && (
                          <p className="metric-note">
                            Звітні дані ще не внесено.
                          </p>
                        )}
                        {month.highlight && (
                          <section className="room-events">
                            <h2>Ключові події</h2>
                            <ul>
                              {month.highlight
                                .split("\n")
                                .filter(Boolean)
                                .map((line, i) => (
                                  <li key={i}>{line}</li>
                                ))}
                            </ul>
                          </section>
                        )}
                      </>
                    )}
                    {mapRoom && (
                      <button
                        className="primary"
                        onClick={() => goto(step, "map")}
                      >
                        <MapPin size={17} /> Відкрити мапу
                      </button>
                    )}
                    {studioRoom && (
                      <ul className="feature-list">
                        <li>Навчальні відео та короткі ролики</li>
                        <li>Інтерв’ю з фахівцями</li>
                        <li>Онлайн-сесії з мінної небезпеки</li>
                      </ul>
                    )}
                    {vrRoom && (
                      <ul className="feature-list">
                        <li>Для підлітків, молоді й дорослих</li>
                        <li>Заплановано на початок 2027 року</li>
                      </ul>
                    )}
                  </>
                )}
              </div>
            )}
            {cover ? (
              <div className="tour-bottom">
                <button className="primary tour-start" onClick={() => enter(0)}>
                  Розпочати перегляд <ArrowRight size={18} />
                </button>
                <ExhibitLinks onSelect={enter} />
              </div>
            ) : galleryAvailable ? (
              <div className="tour-tools" aria-label="Ракурс залу">
                <button aria-pressed={!gallery} onClick={() => goto(step)}>
                  <DoorOpen size={16} /> Огляд залу
                </button>
                <button
                  aria-pressed={gallery}
                  onClick={() => goto(step, "wall")}
                >
                  <Images size={16} /> Фотостінка
                </button>
              </div>
            ) : null}
          </div>
        )}
        {galleryAvailable && (
          <PhotoWall photos={photos} onPhoto={openPhoto} onAdd={addPhoto} />
        )}
        {!inTour && (
          <div className="stage-inner">
            <div className="story" key={step}>
              <div className="eyebrow">
                <i />
                {chart ? "ПОКАЗНИКИ ПЕРІОДУ" : "ПІДСУМКИ ПЕРІОДУ"}
              </div>
              {chart ? (
                <>
                  <h1>
                    Динаміка<em>.</em>
                  </h1>
                  <p className="period">{period}</p>
                  <p className="intro">
                    Порівняння сесій, учасників і громад за звітний період.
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
            <div className="figure-wrap">
              {chart ? (
                <Chart />
              ) : (
                <div className="outlook-visual">
                  <img src="./assets/exhibition/foyer.webp" alt="" />
                  <span>
                    <MapPin size={16} /> Харківська область · {period}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
      <footer inert={!!mapScreen}>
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
              onClick={() => move(-1)}
            >
              <ChevronLeft size={19} />
            </button>
            <button
              disabled={step === chapters.length - 1}
              aria-label="Наступний розділ"
              onClick={() => move(1)}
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
        {chapters[step].title}, розділ {step + 1} із {chapters.length}
      </div>
      {mapScreen && (
        <MapScreen
          view={mapScreen}
          onKey={handleKey}
          onBack={() => move(-1)}
          onNext={() => move(1)}
          onClose={() => goto(step)}
        />
      )}
      <Dialog.Root
        open={!!menu || !!photoItem}
        onOpenChange={(v) => {
          if (!v) {
            if (photoItem && !menu) goto(step, "wall");
            else open(null);
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content
            className={"dialog dialog-" + (menu ?? "photo")}
            ref={photoDialog}
            onOpenAutoFocus={(e) => {
              if (!menu && photoItem) {
                e.preventDefault();
                photoDialog.current?.focus();
              }
            }}
            aria-describedby={undefined}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              returnFocus.current?.focus();
            }}
          >
            <div className="dialog-head">
              <Dialog.Title>
                {menu
                  ? titles[menu]
                  : chapters[step].title +
                    " · " +
                    (photo + 1) +
                    " / " +
                    presentedPhotos.length}
              </Dialog.Title>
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
                  <button
                    disabled={!ready}
                    onClick={() => {
                      useDeck.setState({
                        editMonth: galleryTab,
                      });
                      open("edit");
                    }}
                  >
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
            {!menu && photoItem && (
              <div className="photo-show">
                <img
                  src={photoItem.src}
                  alt={photoItem.caption || "Фотографія місяця"}
                />
                <p>{photoItem.caption}</p>
                <div>
                  <button aria-label="Попереднє фото" onClick={() => move(-1)}>
                    <ArrowLeft />
                  </button>
                  {photo + 1} / {presentedPhotos.length}
                  <button aria-label="Наступне фото" onClick={() => move(1)}>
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
