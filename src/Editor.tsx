import PeerEditor from "./PeerEditor";
import { galleryPhotos } from "./galleries";
import { months } from "./exhibits";
import { useState, useRef } from "react";
import { Upload, Save, Trash2, Plus } from "lucide-react";
import {
  chapters,
  metricKeys,
  metrics,
  parseReport,
  type Month,
  type Photo,
  type SlideCopy,
  type SlideId,
} from "./report";
import { defaultSlides, slideCopy } from "./slide-content";
import { t, bilingual, usePreferences, type Language } from "./i18n";
import { saveDraft, useDeck } from "./state";
const asData = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
async function compress(file: File): Promise<Blob> {
  if (typeof OffscreenCanvas === "undefined") return file;
  const worker = new Worker(new URL("./media.worker.ts", import.meta.url), {
    type: "module",
  });
  try {
    return await new Promise((resolve) => {
      worker.onmessage = (e) => resolve(e.data || file);
      worker.onerror = () => resolve(file);
      worker.postMessage(file);
    });
  } finally {
    worker.terminate();
  }
}
export default function Editor() {
  const base = useDeck((s) => s.data);
  const language = usePreferences((s) => s.language);
  const [draft, update] = useState(() => structuredClone(base));
  const [roomId, setRoom] = useState<SlideId>(
    () => useDeck.getState().editRoom,
  );
  const [textLanguage, setTextLanguage] = useState<Language>(language);
  const [monthIndex, setMonthIndex] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const copy = slideCopy(draft, roomId, textLanguage);
  const row = draft.months[monthIndex];
  const photos = roomId === "cover" ? [] : galleryPhotos(roomId, draft);
  function changeCopy(patch: Partial<SlideCopy>) {
    update((prev) => {
      const current =
        prev.slides?.[roomId] ?? structuredClone(defaultSlides[roomId]);
      return {
        ...prev,
        slides: {
          ...prev.slides,
          [roomId]: {
            ...current,
            [textLanguage]: { ...current[textLanguage], ...patch },
          },
        },
      };
    });
  }
  function changePhotos(next: Photo[]) {
    update((prev) => ({
      ...prev,
      slides: {
        ...prev.slides,
        [roomId]: {
          ...(prev.slides?.[roomId] ?? structuredClone(defaultSlides[roomId])),
          photos: next,
        },
      },
    }));
  }
  function changeMonth(patch: Partial<Month>) {
    update((prev) => ({
      ...prev,
      months: prev.months.map((month, i) =>
        i === monthIndex ? { ...month, ...patch } : month,
      ),
    }));
  }
  async function addPhoto(file?: File) {
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 8e6
    ) {
      setError(t("Оберіть JPEG, PNG або WebP до 8 МБ."));
      return;
    }
    setBusy(true);
    try {
      const src = await asData(await compress(file));
      changePhotos([...photos, { src, caption: "", captionEn: "" }]);
      setError("");
    } catch {
      setError(t("Не вдалося прочитати зображення."));
    } finally {
      setBusy(false);
    }
  }
  async function importFile(file?: File) {
    if (!file) return;
    try {
      update(parseReport(JSON.parse(await file.text())));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? t(e.message) : t("Помилка файлу."));
    }
  }
  async function save() {
    setBusy(true);
    try {
      await saveDraft(draft);
    } catch {
      setError(
        t("Не вдалося зберегти чернетку. Перевірте значення та вільне місце."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className="editor"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const file = e.dataTransfer.files[0];
        if (file?.name.endsWith(".json")) void importFile(file);
        else if (roomId !== "cover" && roomId !== "finale" && roomId !== "map")
          void addPhoto(file);
      }}
    >
      <p className="hint">
        {t(
          "Зміни зберігаються в цьому браузері. Для публікації експортуйте JSON та оновіть public/report.json у репозиторії.",
        )}
      </p>
      <nav
        className="tabs editor-rooms"
        aria-label={t("Кімната для редагування")}
      >
        {chapters.map(({ id }) => (
          <button
            key={id}
            aria-pressed={roomId === id}
            disabled={busy}
            onClick={() => setRoom(id)}
          >
            {slideCopy(draft, id, language).label}
          </button>
        ))}
      </nav>
      <div
        className="editor-language"
        role="group"
        aria-label={t("Мова тексту")}
      >
        {(["uk", "en"] as const).map((lang) => (
          <button
            key={lang}
            aria-pressed={textLanguage === lang}
            onClick={() => setTextLanguage(lang)}
          >
            {lang === "uk" ? t("Українська") : "English"}
          </button>
        ))}
      </div>
      <div className="edit-copy-grid">
        <label>
          {t("Назва в навігації")}
          <input
            aria-label={t("Назва в навігації")}
            value={copy.label}
            onChange={(e) => changeCopy({ label: e.target.value })}
          />
        </label>
        <label>
          {t("Період або підпис")}
          <input
            aria-label={t("Період або підпис")}
            value={copy.date}
            onChange={(e) => changeCopy({ date: e.target.value })}
          />
        </label>
      </div>
      <label>
        {t("Заголовок слайда")}
        <textarea
          rows={2}
          aria-label={t("Заголовок слайда")}
          value={copy.title}
          onChange={(e) => changeCopy({ title: e.target.value })}
        />
      </label>
      <label>
        {t("Опис")}
        <textarea
          rows={3}
          aria-label={t("Опис")}
          value={copy.description}
          onChange={(e) => changeCopy({ description: e.target.value })}
        />
      </label>
      <label>
        {t("Пункти слайда · один пункт на рядок")}
        <textarea
          rows={4}
          aria-label={t("Пункти слайда · один пункт на рядок")}
          value={copy.items.join("\n")}
          onChange={(e) => changeCopy({ items: e.target.value.split("\n") })}
        />
      </label>
      {roomId === "safety" && (
        <label>
          {t("Кількість класів безпеки")}
          <input
            aria-label={t("Кількість класів безпеки")}
            value={copy.figure ?? ""}
            onChange={(e) => changeCopy({ figure: e.target.value })}
          />
        </label>
      )}
      {roomId === "results" && (
        <>
          <h3>{t("Показники за місяцями")}</h3>
          <div className="tabs editor-months">
            {months.map((month, i) => (
              <button
                key={month.id}
                aria-pressed={monthIndex === i}
                onClick={() => setMonthIndex(i)}
              >
                {t(month.title)}
              </button>
            ))}
          </div>
          <div className="edit-metrics">
            {metricKeys.map((key) => (
              <label key={key}>
                {t(metrics[key])}
                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="—"
                  value={row[key] ?? ""}
                  onChange={(e) =>
                    changeMonth({
                      [key]:
                        e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </label>
            ))}
          </div>
          <label>
            {t("Ключові події")}
            <textarea
              rows={4}
              value={
                textLanguage === "en"
                  ? (row.highlightEn ?? t(row.highlight))
                  : row.highlight
              }
              onChange={(e) =>
                changeMonth({
                  [textLanguage === "en" ? "highlightEn" : "highlight"]:
                    e.target.value,
                })
              }
            />
          </label>
          <details className="editor-conclusions">
            <summary>{t("Висновки й наступні кроки")}</summary>
            {(["conclusions", "nextSteps"] as const).map((key) => {
              const enKey =
                key === "conclusions" ? "conclusionsEn" : "nextStepsEn";
              const list =
                textLanguage === "en"
                  ? (draft[enKey] ?? draft[key].map(t))
                  : draft[key];
              return (
                <label key={key}>
                  {t(
                    key === "conclusions"
                      ? t("Що показав період")
                      : t("Наступні кроки"),
                  )}
                  <textarea
                    rows={3}
                    value={list.join("\n")}
                    onChange={(e) =>
                      update({
                        ...draft,
                        [textLanguage === "en" ? enKey : key]:
                          e.target.value.split("\n"),
                      })
                    }
                  />
                </label>
              );
            })}
          </details>
        </>
      )}
      {roomId !== "cover" && roomId !== "finale" && roomId !== "map" && (
        <>
          <h3>{t("Фотографії кімнати")}</h3>
          {photos.map((photo, i) => (
            <div className="photo-edit" key={i}>
              <img src={photo.src} alt="" />
              <input
                aria-label={t("Підпис фото ") + (i + 1)}
                placeholder={t("Підпис фото")}
                value={
                  textLanguage === "en"
                    ? (photo.captionEn ?? t(photo.caption))
                    : photo.caption
                }
                onChange={(e) =>
                  changePhotos(
                    photos.map((item, j) =>
                      i === j
                        ? {
                            ...item,
                            [textLanguage === "en" ? "captionEn" : "caption"]:
                              e.target.value,
                          }
                        : item,
                    ),
                  )
                }
              />
              <button
                aria-label={t("Видалити фото")}
                onClick={() => changePhotos(photos.filter((_, j) => j !== i))}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          <label className="filebtn">
            <Plus size={16} />
            {t("Додати фотографію")}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={busy}
              onChange={(e) => {
                void addPhoto(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        </>
      )}
      <PeerEditor value={draft} onData={update} />
      <p role="alert" className="error">
        {t(error)}
      </p>
      <div className="editor-foot">
        <button className="secondary" onClick={() => input.current?.click()}>
          <Upload size={15} />
          {t("Імпорт JSON")}
        </button>
        <input
          hidden
          ref={input}
          type="file"
          accept=".json"
          onChange={(e) => {
            void importFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button className="primary" disabled={busy} onClick={save}>
          <Save size={16} />
          {t("Зберегти чернетку")}
        </button>
      </div>
    </div>
  );
}
