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
  Sun,
  Moon,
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
import { galleryPhotos, hasGallery } from "./galleries";
import { t, bilingual, usePreferences } from "./i18n";
import { slideCopy } from "./slide-content";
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
        {t(
          "Цей режим потребує WebGL 2. Закрийте майстерню, щоб повернутися до звіту.",
        )}
      </p>
    ) : (
      this.props.children
    );
  }
}
export const lightAccent = (id: string) =>
  ({
    results: "#006b82",
    camp: "#8b5c0a",
    map: "#006b82",
    safety: "#245cbe",
    studio: "#6850b6",
    vr: "#a14868",
  })[id] ?? "#006b82";
const pad = (n: number) => String(n).padStart(2, "0");
export default function App() {
  const { language, theme, setLanguage, setTheme } = usePreferences();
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
  const copy = slideCopy(data, chapters[step].id, language);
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
  const finale = chapters[step].id === "finale";
  const wide = cover || finale;
  function enter(index: number) {
    goto(index + 1);
  }
  function addPhoto() {
    if (!ready || !galleryAvailable) return;
    useDeck.setState({ editRoom: chapters[step].id });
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
      useDeck.setState({
        message: t("Браузер не дозволив повноекранний режим."),
      });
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
          <small>{t("Харківська ОО ТЧХУ")}</small>
        </div>
        <div className="header-actions">
          <div
            className="language-toggle"
            role="group"
            aria-label={t("Мова презентації")}
          >
            <button
              onClick={() => setLanguage("uk")}
              aria-pressed={language === "uk"}
              aria-label={t("Українська")}
            >
              UA
            </button>
            <button
              onClick={() => setLanguage("en")}
              aria-pressed={language === "en"}
              aria-label="English"
            >
              EN
            </button>
          </div>
          <button
            className="icon-btn"
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            aria-label={t(
              theme === "light"
                ? "Увімкнути темну тему"
                : "Увімкнути світлу тему",
            )}
          >
            {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <button className="contents-btn" onClick={() => showMenu("index")}>
            <Grid2X2 size={16} />
            {t("Зміст")}
          </button>
          <span className="vline" />
          <button
            className="icon-btn"
            aria-label={t("Налаштування показу")}
            onClick={() => showMenu("settings")}
          >
            <Settings2 size={18} />
          </button>
          <button
            className="icon-btn full"
            aria-label={full ? t("Вийти з повного екрана") : t("На весь екран")}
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
            ? ({
                "--accent":
                  theme === "light" ? lightAccent(exhibit.id) : exhibit.color,
              } as React.CSSProperties)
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
            (wide ? "tour-cover" : "tour-room") +
            (finale ? " tour-finale" : "") +
            (gallery ? " tour-wall" : "") +
            (chart && !gallery ? " tour-results" : "")
          }
        >
          <Exhibition
            index={wide ? -1 : exhibitIndex}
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
          {wide ? (
            <div className="tour-cover-copy">
              <div className="eyebrow">
                <i />
                {finale ? copy.label : t("ЗВІТ ПРО ДІЯЛЬНІСТЬ")}
              </div>
              <h1 aria-label={copy.title.replace(/\n/g, " ")}>
                {copy.title.split("\n").map((line, i) => (
                  <span className={i ? "headline-accent" : ""} key={i}>
                    {line}
                  </span>
                ))}
              </h1>
              <p>{copy.description}</p>
              {copy.items.some(Boolean) && (
                <ul className="feature-list">
                  {copy.items.filter(Boolean).map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              )}
              <span className="tour-period">
                <CalendarDays size={16} />
                {copy.date}
              </span>
            </div>
          ) : chart && !gallery ? (
            <div className="results-layout">
              <DynamicsChart
                key={selectedMonth ?? "period"}
                months={data.months}
                copy={copy}
                initialMonth={selectedMonth}
              />
            </div>
          ) : (
            <div className="tour-room-copy" key={exhibit.id}>
              <button className="tour-return" onClick={() => goto(0)}>
                <ArrowLeft size={16} />
                {t("До входу")}
              </button>
              <p className="room-date">{copy.date}</p>
              <h1>{gallery ? t("Фотостінка") : copy.title}</h1>
              {gallery ? (
                <p className="room-description">
                  {photos.length
                    ? t(
                        "Натисни «вперед», щоб відкрити кожне зображення на весь екран.",
                      )
                    : t("Додайте фотографії цієї кімнати через редактор.")}
                </p>
              ) : (
                <>
                  {copy.figure && (
                    <div className="room-figure">{copy.figure}</div>
                  )}
                  <p className="room-description">{copy.description}</p>
                  {exhibit.id === "map" && (
                    <div className="room-actions">
                      <button
                        className="primary"
                        onClick={() => goto(step, "dashboard")}
                      >
                        {t("Відкрити дашборд")}
                        <ArrowUpRight size={17} />
                      </button>
                      <button
                        className="secondary"
                        onClick={() => goto(step, "map")}
                      >
                        <MapPin size={17} />
                        {t("Мапа сесій")}
                      </button>
                    </div>
                  )}
                  {copy.items.some(Boolean) && (
                    <ul className="feature-list">
                      {copy.items.filter(Boolean).map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          )}
          {cover ? (
            <div className="tour-bottom">
              <button className="primary tour-start" onClick={() => enter(0)}>
                {t("Розпочати перегляд")}
                <ArrowRight size={18} />
              </button>
              <ExhibitLinks onSelect={enter} />
            </div>
          ) : finale ? (
            <div className="tour-bottom">
              <button className="secondary tour-start" onClick={() => goto(0)}>
                <RotateCcw size={17} />
                {t("На початок")}
              </button>
            </div>
          ) : galleryAvailable ? (
            <div className="tour-tools" aria-label={t("Ракурс залу")}>
              <button aria-pressed={!gallery} onClick={() => goto(step)}>
                <DoorOpen size={16} />
                {t("Огляд залу")}
              </button>
              <button aria-pressed={gallery} onClick={() => goto(step, "wall")}>
                <Images size={16} />
                {t("Фотостінка")}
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
              <summary>{t("Висновки й наступні кроки")}</summary>
              <div className="findings">
                {(
                  [
                    [
                      t("Що показав період"),
                      language === "en"
                        ? (data.conclusionsEn ?? data.conclusions.map(t))
                        : data.conclusions,
                    ],
                    [
                      t("Наступні кроки"),
                      language === "en"
                        ? (data.nextStepsEn ?? data.nextSteps.map(t))
                        : data.nextSteps,
                    ],
                  ] as const
                )
                  .filter(([, items]) => items.length)
                  .map(([title, items]) => (
                    <section key={title}>
                      <h2>{t(title)}</h2>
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
            {t("РОЗДІЛИ ЗВІТУ")}
          </span>
          <span className="pagecount">
            <b>{pad(step + 1)}</b> / {pad(chapters.length)}
          </span>
          <div className="nav-arrows">
            <button
              disabled={step === backward.step && cue === backward.cue}
              aria-label={t("Попередній розділ")}
              onClick={() => move(-1)}
            >
              <ChevronLeft size={19} />
            </button>
            <button
              disabled={step === forward.step && cue === forward.cue}
              aria-label={t("Наступний розділ")}
              onClick={() => move(1)}
            >
              <ChevronRight size={19} />
            </button>
          </div>
        </div>
        <nav className="rail" aria-label={t("Розділи звіту")}>
          {chapters.map((c, i) => (
            <button
              aria-current={step === i ? "step" : undefined}
              aria-label={slideCopy(data, c.id, language).label}
              onClick={() => goto(i)}
              key={c.id}
            >
              <span className="rail-line" />
              <small>{pad(i + 1)}</small>
              <span>{slideCopy(data, c.id, language).label}</span>
            </button>
          ))}
        </nav>
      </footer>
      <div className="sr-only" role="status" aria-live="polite">
        {copy.label}, {step + 1} / {chapters.length}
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
                  ? t(titles[menu])
                  : copy.label + " · " + (photo + 1) + " / " + photos.length}
              </Dialog.Title>
              <Dialog.Close aria-label={t("Закрити")}>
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
                    <b>{slideCopy(data, c.id, language).label}</b>
                    <ArrowUpRight size={17} />
                  </button>
                ))}
              </div>
            )}
            {menu === "settings" && (
              <div className="settings">
                <label>
                  {t("Анімація")}{" "}
                  <input
                    type="checkbox"
                    checked={motion}
                    onChange={(e) =>
                      useDeck.setState({ motion: e.target.checked })
                    }
                  />
                </label>
                <label>
                  {t("Графіка")}
                  <select
                    value={quality}
                    onChange={(e) =>
                      useDeck.setState({
                        quality: e.target.value as typeof quality,
                      })
                    }
                  >
                    <option value="auto">{t("Адаптивна 3D")}</option>
                    <option value="poster">{t("Запечений рендер")}</option>
                  </select>
                </label>
                <p className="hint">
                  {t(
                    "Стрілки або Page Up / Page Down перемикають розділи. F — повний екран. M — зміст.",
                  )}
                </p>
                <div className="setting-group">
                  <button
                    disabled={!ready}
                    onClick={() => {
                      useDeck.setState({
                        editRoom: chapters[step].id,
                      });
                      open("edit");
                    }}
                  >
                    <Pencil size={16} />
                    {t("Редагувати звіт")}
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
                    {t("Експортувати дані")}
                  </button>
                  <button onClick={() => open("studio")}>
                    <Box size={16} />
                    {t("Відкрити майстерню моделі")}
                    <ArrowUpRight size={15} />
                  </button>
                  {source === "local" && (
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            t(
                              "Видалити локальну чернетку та відкрити опубліковану версію?",
                            ),
                          )
                        )
                          resetDraft().catch(() =>
                            useDeck.setState({
                              message: t("Не вдалося відновити версію."),
                            }),
                          );
                      }}
                    >
                      <RotateCcw size={16} />
                      {t("Відновити опубліковану версію")}
                    </button>
                  )}
                </div>
              </div>
            )}
            {menu === "edit" && (
              <Suspense fallback={<p>{t("Відкриваємо редактор…")}</p>}>
                <Editor />
              </Suspense>
            )}
            {menu === "studio" && (
              <StudioBoundary>
                <Suspense fallback={<p>{t("Завантажуємо інструменти…")}</p>}>
                  <Studio />
                </Suspense>
              </StudioBoundary>
            )}
            {!menu && photoItem && (
              <div className="photo-show">
                <img
                  src={photoItem.src}
                  alt={
                    bilingual(photoItem.caption, photoItem.captionEn) ||
                    t("Фотографія залу")
                  }
                />
                <p>{bilingual(photoItem.caption, photoItem.captionEn)}</p>
                <div>
                  <button
                    aria-label={t("Попереднє фото")}
                    onClick={() => move(-1)}
                  >
                    <ArrowLeft />
                  </button>
                  {photo + 1} / {photos.length}
                  <button
                    aria-label={t("Наступне фото")}
                    onClick={() => move(1)}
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
          {t(message)}
        </div>
      )}
    </div>
  );
}
