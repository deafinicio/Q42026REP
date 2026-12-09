import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  BarChart3,
  Clapperboard,
  Compass,
  Gamepad2,
  Tent,
  Camera,
  ChevronRight,
  ImagePlus,
  Images,
} from "lucide-react";
import { rooms, gallerySlots } from "./exhibits";
import type { ExhibitHit } from "./exhibition-world";
import type { Photo } from "./report";
import { useDeck } from "./state";
const icons = {
  results: BarChart3,
  camp: Tent,
  map: Compass,
  studio: Clapperboard,
  vr: Gamepad2,
};
export function Exhibition({
  index,
  gallery,
  onSelect,
  children,
}: {
  index: number;
  gallery: boolean;
  onSelect: (room: number) => void;
  children?: ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [backend, setBackend] = useState("Статичний режим");
  const [forceWebGL, setForceWebGL] = useState(() =>
    new URLSearchParams(location.search).has("webgl"),
  );
  const { quality, motion, menu } = useDeck();
  const values = useRef({
    room: index,
    gallery,
    motion,
    paused: !!menu,
  });
  values.current = {
    room: index,
    gallery,
    motion,
    paused: !!menu,
  };
  const select = useRef(onSelect);
  select.current = onSelect;
  useEffect(() => {
    setBackend("Статичний режим");
    if (quality === "poster") return;
    const ctrl = new AbortController();
    import("./exhibition-renderer")
      .then(({ openExhibition }) => {
        if (!ctrl.signal.aborted && canvas.current)
          return openExhibition(
            canvas.current,
            ctrl.signal,
            () => values.current,
            forceWebGL,
            setBackend,
            (retry) => {
              setBackend("Статичний режим");
              if (retry) setForceWebGL(true);
            },
            (hit: ExhibitHit) => select.current(hit.room),
          );
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [quality, forceWebGL]);
  const id = index < 0 ? "foyer" : rooms[index].id;
  const live = backend !== "Статичний режим";
  return (
    <div
      className="ex-world"
      data-renderer={backend}
      data-exhibit={id}
      data-view={gallery ? "gallery" : "overview"}
    >
      <img
        className={"ex-poster " + (live ? "ex-conceal" : "")}
        src={`./assets/exhibition/${gallery ? "gallery" : id}.webp`}
        alt=""
      />
      {quality === "auto" && (
        <canvas
          key={String(forceWebGL)}
          ref={canvas}
          aria-hidden="true"
          className={"ex-canvas " + (live ? "" : "ex-conceal")}
        />
      )}
      <div className="ex-gradient" />
      {children}
      <div className="ex-render-tag">
        <i />
        {backend}
      </div>
    </div>
  );
}
export function ExhibitLinks({
  onSelect,
}: {
  onSelect: (index: number) => void;
}) {
  return (
    <nav className="ex-links" aria-label="Зали виставки">
      {rooms.map((ex, i) => {
        const Icon = icons[ex.id];
        return (
          <button
            key={ex.id}
            style={{ "--accent": ex.color } as React.CSSProperties}
            onClick={() => onSelect(i)}
            aria-label={"Увійти в зал · " + ex.title}
          >
            <Icon size={18} />
            <b>{ex.title}</b>
            <ArrowUpRight size={17} />
          </button>
        );
      })}
    </nav>
  );
}
export function GalleryPreview({
  photos,
  onPhoto,
  onAdd,
}: {
  photos: Photo[];
  onPhoto: (index: number) => void;
  onAdd: () => void;
}) {
  return (
    <div className="wall-frames" role="group" aria-label="Фотостінка">
      {Array.from({ length: gallerySlots }, (_, i) =>
        photos[i] ? (
          <button
            key={i}
            onClick={() => onPhoto(i)}
            aria-label={photos[i].caption || `Переглянути фото ${i + 1}`}
          >
            <img src={photos[i].src} alt="" />
          </button>
        ) : (
          <button
            key={i}
            onClick={onAdd}
            aria-label={`Додати фото у рамку ${i + 1}`}
          >
            <Camera size={21} />
          </button>
        ),
      )}
    </div>
  );
}
export function PhotoWall({
  photos,
  onPhoto,
  onAdd,
}: {
  photos: Photo[];
  onPhoto: (index: number) => void;
  onAdd: () => void;
}) {
  const count = photos.length;
  return (
    <section className="ex-photos" aria-label="Фотогалерея залу">
      <header>
        <h2>
          <Images size={19} /> Фотогалерея
        </h2>
        <button className="ex-add" onClick={onAdd}>
          <ImagePlus size={17} /> Додати фото
        </button>
      </header>
      <div className="ex-photo-grid">
        {Array.from({ length: Math.max(gallerySlots, count) }, (_, i) => {
          const photo = photos[i];
          return (
            <button
              key={i}
              className={photo ? "filled" : "empty"}
              onClick={() => (photo ? onPhoto(i) : onAdd())}
              aria-label={
                photo
                  ? "Відкрити фото " + (i + 1)
                  : "Додати фото у рамку " + (i + 1)
              }
            >
              {photo ? (
                <>
                  <img src={photo.src} alt="" loading="lazy" />
                  <span>
                    {photo.caption || "Фото " + (i + 1)}
                    <ChevronRight size={16} />
                  </span>
                </>
              ) : (
                <>
                  <Camera size={23} />
                  <span>Місце для фото {i + 1}</span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
