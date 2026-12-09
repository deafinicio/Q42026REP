import PeerEditor from "./PeerEditor";
import { featureGalleryIds, featurePhotos } from "./galleries";
import { months, rooms } from "./exhibits";
import { useState, useRef } from "react";
import { Upload, Save, Trash2, Plus } from "lucide-react";
import { metricKeys, metrics, parseReport, type Month } from "./report";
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
  const base = useDeck((s) => s.data),
    [draft, update] = useState(() => structuredClone(base)),
    [tab, setTab] = useState(() => useDeck.getState().editMonth),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const row = draft.months[tab];
  const feature = featureGalleryIds[tab - months.length];
  const photos = row?.photos ?? (feature ? featurePhotos(feature, draft) : []);
  const changePhotos = (next: typeof photos) => {
    if (feature)
      update((prev) => ({
        ...prev,
        featurePhotos: { ...prev.featurePhotos, [feature]: next },
      }));
    else change({ photos: next });
  };
  const change = (patch: Partial<Month>) =>
    update((prev) => ({
      ...prev,
      months: prev.months.map((m, i) => (i === tab ? { ...m, ...patch } : m)),
    }));
  async function addPhoto(file?: File) {
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 8e6
    ) {
      setError("Оберіть JPEG, PNG або WebP до 8 МБ.");
      return;
    }
    setBusy(true);
    try {
      const src = await asData(await compress(file));
      changePhotos([...photos, { src, caption: "" }]);
      setError("");
    } catch {
      setError("Не вдалося прочитати зображення.");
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
      setError(e instanceof Error ? e.message : "Помилка файлу.");
    }
  }
  async function save() {
    setBusy(true);
    try {
      await saveDraft({
        ...draft,
        conclusions: draft.conclusions.map((v) => v.trim()).filter(Boolean),
        nextSteps: draft.nextSteps.map((v) => v.trim()).filter(Boolean),
      });
    } catch {
      setError(
        "Не вдалося зберегти чернетку. Перевірте значення та вільне місце.",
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
        const f = e.dataTransfer.files[0];
        if (f?.name.endsWith(".json")) void importFile(f);
        else if (row || feature) void addPhoto(f);
      }}
    >
      <p className="hint">
        Зміни зберігаються в цьому браузері. Для публікації експортуйте дані й
        оновіть public/report.json у репозиторії.
      </p>
      <div className="tabs">
        {[
          ...months.map((c) => c.title),
          ...featureGalleryIds.map(
            (id) => rooms.find((room) => room.id === id)!.title,
          ),
          "Висновки",
        ].map((s, i) => (
          <button
            aria-pressed={i === tab}
            disabled={busy}
            key={s}
            onClick={() => setTab(i)}
          >
            {s}
          </button>
        ))}
      </div>
      {row ? (
        <>
          <div className="edit-metrics">
            {metricKeys.map((k) => (
              <label key={k}>
                {metrics[k]}
                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="—"
                  value={row[k] ?? ""}
                  onChange={(e) =>
                    change({
                      [k]:
                        e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </label>
            ))}
          </div>
          <label>
            Ключові події
            <textarea
              rows={3}
              value={row.highlight}
              onChange={(e) => change({ highlight: e.target.value })}
            />
          </label>
        </>
      ) : null}
      {row || feature ? (
        <>
          {photos.map((p, i) => (
            <div className="photo-edit" key={i}>
              <img src={p.src} alt="" />
              <input
                aria-label={"Підпис фото " + (i + 1)}
                placeholder="Підпис фото"
                value={p.caption}
                onChange={(e) =>
                  changePhotos(
                    photos.map((v, j) =>
                      i === j ? { ...v, caption: e.target.value } : v,
                    ),
                  )
                }
              />
              <button
                aria-label="Видалити фото"
                onClick={() => changePhotos(photos.filter((_, j) => j !== i))}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          <label className="filebtn">
            <Plus size={16} />
            Додати фотографію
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
      ) : (
        <>
          {(["conclusions", "nextSteps"] as const).map((k, i) => (
            <label key={k}>
              {i ? "Наступні кроки" : "Що показав період"} · один пункт на рядок
              <textarea
                rows={4}
                value={draft[k].join("\n")}
                onChange={(e) =>
                  update({ ...draft, [k]: e.target.value.split("\n") })
                }
              />
            </label>
          ))}
        </>
      )}
      <PeerEditor value={draft} onData={update} />
      <p role="alert" className="error">
        {error}
      </p>
      <div className="editor-foot">
        <button className="secondary" onClick={() => input.current?.click()}>
          <Upload size={15} />
          Імпорт JSON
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
          Зберегти чернетку
        </button>
      </div>
    </div>
  );
}
