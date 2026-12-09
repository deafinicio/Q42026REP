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
import { chapters, monthFromHash } from "./report";
import { DynamicsChart } from "./DynamicsChart";
import { useDeck, download, resetDraft } from "./state";
import {
  Exhibition,
  ExhibitLinks,
  GalleryPreview,
  PhotoWall,
} from "./Exhibition";
import { rooms, period } from "./exhibits";
import { MapScreen } from "./MapScreen";
import { galleryEditorTab, galleryPhotos, hasGallery } from "./galleries";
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
  const cue = normalizeCue(step, rawCue, data);
  const gallery = cue === "wall" || photoIndex(cue) >= 0;
  const photo = photoIndex(cue);
  const galleryId = exhibit?.id ?? "";
  const galleryAvailable = hasGallery(galleryId, data);
  const photos = galleryPhotos(galleryId, data);
  const photoItem = photos[photo];
  const galleryTab = galleryEditorTab(galleryId);
  const mapScreen = cue === "map" || cue === "dashboard" ? cue : null;
  const forward = nextPosition({ step, cue }, 1, data);
  const backward = nextPosition({ step, cue }, -1, data);
  function move(delta: 1 | -1) {
    const pos = delta === 1 ? forward : backward;
    goto(pos.step, pos.cue);
  }
  const chart = exhibit?.id === "results";
  const selectedMonth = monthFromHash(location.hash);
  const cover = step === 0;
  function enter(index: number) {
    goto(index + 1);
  }
  function addPhoto() {
    if (!ready || !galleryAvailable) return;
    useDeck.setState({ editMonth: galleryTab });
    showMenu("edit");
  }
  function openPhoto(index: number) {
    if (!photos[index]) {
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
        className={"stage tour-stage"}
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
        <div
          className={
            "tour " +
            (cover ? "tour-cover" : "tour-room") +
            (gallery ? " tour-wall" : "") +
            (chart && !gallery ? " tour-results" : "")
          }
        >
          <Exhibition
            index={cover ? -1 : exhibitIndex}
            gallery={gallery}
            onSelect={enter}
          >
            {gallery && (
              <GalleryPreview
                photos={photos}
                onPhoto={openPhoto}
                onAdd={addPhoto}
              />
            )}
          </Exhibition>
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
          ) : chart && !gallery ? (
            <div className="results-layout">
              <DynamicsChart
                key={selectedMonth ?? "period"}
                months={data.months}
                initialMonth={selectedMonth}
              />
            </div>
          ) : (
            <div className="tour-room-copy" key={exhibit.id}>
              <button className="tour-return" onClick={() => goto(0)}>
                <ArrowLeft size={16} /> До входу
              </button>
              {"date" in exhibit && <p className="room-date">{exhibit.date}</p>}
              <h1>{gallery ? "Фотостінка" : exhibit.theme}</h1>
              {gallery ? (
                <p className="room-description">
                  {photos.length
                    ? "Натисни «вперед», щоб відкрити кожне зображення на весь екран."
                    : "Тут можна додати фотографії з літнього табору."}
                </p>
              ) : (
                <>
                  {"description" in exhibit && (
                    <p className="room-description">{exhibit.description}</p>
                  )}
                  {exhibit.id === "map" && (
                    <div className="room-actions">
                      <button
                        className="primary"
                        onClick={() => goto(step, "dashboard")}
                      >
                        Відкрити дашборд <ArrowUpRight size={17} />
                      </button>
                      <button
                        className="secondary"
                        onClick={() => goto(step, "map")}
                      >
                        <MapPin size={17} /> Мапа сесій
                      </button>
                    </div>
                  )}
                  {exhibit.id === "studio" && (
                    <ul className="feature-list">
                      <li>Навчальні відео та короткі ролики</li>
                      <li>Інтерв’ю з фахівцями</li>
                      <li>Онлайн-сесії з мінної небезпеки</li>
                    </ul>
                  )}
                  {exhibit.id === "vr" && (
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
              <button aria-pressed={gallery} onClick={() => goto(step, "wall")}>
                <Images size={16} /> Фотостінка
              </button>
            </div>
          ) : null}
        </div>
        {galleryAvailable && (gallery || !chart) && (
          <PhotoWall photos={photos} onPhoto={openPhoto} onAdd={addPhoto} />
        )}
        {chart &&
          !gallery &&
          (data.conclusions.length > 0 || data.nextSteps.length > 0) && (
            <details className="report-findings">
              <summary>Висновки й наступні кроки</summary>
              <div className="findings">
                {(
                  [
                    ["Що показав період", data.conclusions],
                    ["Наступні кроки", data.nextSteps],
                  ] as const
                )
                  .filter(([, items]) => items.length)
                  .map(([title, items]) => (
                    <section key={title}>
                      <h2>{title}</h2>
                      <ul>
                        {items.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </section>
                  ))}
              </div>
            </details>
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
              disabled={step === backward.step && cue === backward.cue}
              aria-label="Попередній розділ"
              onClick={() => move(-1)}
            >
              <ChevronLeft size={19} />
            </button>
            <button
              disabled={step === forward.step && cue === forward.cue}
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
              aria-label={c.title}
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
                    photos.length}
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
                        editMonth: chart ? (selectedMonth ?? 0) : galleryTab,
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
                  alt={photoItem.caption || "Фотографія залу"}
                />
                <p>{photoItem.caption}</p>
                <div>
                  <button aria-label="Попереднє фото" onClick={() => move(-1)}>
                    <ArrowLeft />
                  </button>
                  {photo + 1} / {photos.length}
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
