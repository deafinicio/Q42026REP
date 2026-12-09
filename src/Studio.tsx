import { t, usePreferences } from "./i18n";
import { useState, useEffect, useRef, useMemo } from "react";
import { Canvas, useThree, useFrame } from "@react-three/fiber";
import {
  OrbitControls,
  TransformControls,
  Bvh,
  Splat,
} from "@react-three/drei";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import type { Look, makeLook } from "./studio-fx";
import { Pane } from "tweakpane";
import { get, set } from "idb-keyval";
import {
  binaryModel,
  exportModel,
  saveImage,
  saveVideo,
} from "./studio-export";
import { useDeck } from "./state";
type Mode = "translate" | "rotate" | "scale";
type View = { gl: T.WebGLRenderer; scene: T.Scene; camera: T.Camera };
type Command = { undo: () => void; redo: () => void };
const notify = (message: string) => useDeck.setState({ message });
function Render({
  trace,
  look,
  selected,
}: {
  trace: boolean;
  look: Look;
  selected: T.Object3D | null;
}) {
  const { gl, scene, camera, size } = useThree();
  const fx = useRef<ReturnType<typeof makeLook> | null>(null);
  useEffect(() => {
    if (trace || look === "normal") return;
    let active = true;
    import("./studio-fx")
      .then(({ makeLook }) => {
        if (active) fx.current = makeLook(gl, scene, camera, look, selected);
      })
      .catch(() => notify(t("Ефект недоступний.")));
    return () => {
      active = false;
      fx.current?.dispose();
      fx.current = null;
    };
  }, [gl, scene, camera, look, selected, trace]);
  useEffect(() => {
    fx.current?.resize(size.width, size.height);
  }, [size]);
  const tracer = useRef<import("three-gpu-pathtracer").WebGLPathTracer | null>(
      null,
    ),
    matrix = useMemo(() => new T.Matrix4(), []);
  useEffect(() => {
    if (!trace) return;
    let active = true;
    import("three-gpu-pathtracer")
      .then(({ WebGLPathTracer }) => {
        if (!active) return;
        const t = new WebGLPathTracer(gl);
        tracer.current = t;
        t.renderScale = 0.6;
        t.bounces = 3;
        t.setScene(scene, camera);
      })
      .catch(() => notify(t("Трасування недоступне на цьому пристрої.")));
    return () => {
      active = false;
      tracer.current?.dispose();
      tracer.current = null;
    };
  }, [trace, gl, scene, camera]);
  useFrame(() => {
    const t = tracer.current;
    if (!t) {
      if (fx.current) fx.current.render();
      else gl.render(scene, camera);
      return;
    }
    if (!matrix.equals(camera.matrixWorld)) {
      t.updateCamera();
      matrix.copy(camera.matrixWorld);
    }
    t.renderSample();
  }, 1);
  return null;
}
function dispose(obj: T.Object3D) {
  obj.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      for (const m of ([] as T.Material[]).concat(o.material)) m.dispose();
    }
  });
}
export default function Studio() {
  const theme = usePreferences((s) => s.theme);
  const [view, setView] = useState<View | null>(null),
    [model, show] = useState<T.Group | null>(null),
    [selected, select] = useState<T.Object3D | null>(null);
  const [look, setLook] = useState<Look>("normal"),
    [vr, setVR] = useState(false);
  useEffect(() => {
    navigator.xr
      ?.isSessionSupported("immersive-vr")
      .then(setVR)
      .catch(() => {});
  }, []);
  const [mode, setMode] = useState<Mode>("translate"),
    [snap, setSnap] = useState(true),
    [trace, setTrace] = useState(false),
    [busy, block] = useState(false),
    [fmt, setFmt] = useState("GLB"),
    [, refresh] = useState(0),
    [splat, setSplat] = useState(""),
    [label, setLabel] = useState("");
  const panel = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null),
    past = useRef<Command[]>([]),
    future = useRef<Command[]>([]),
    before = useRef(new T.Matrix4()),
    alive = useRef(true);
  const tick = () => refresh((x) => x + 1);
  function record(cmd: Command) {
    past.current.push(cmd);
    future.current = [];
    tick();
  }
  function applyMatrix(o: T.Object3D, m: T.Matrix4) {
    m.decompose(o.position, o.quaternion, o.scale);
    o.updateMatrixWorld(true);
    tick();
  }
  function changed(o: T.Object3D, old: T.Matrix4) {
    o.updateMatrix();
    const next = o.matrix.clone();
    if (!next.equals(old))
      record({
        undo: () => applyMatrix(o, old),
        redo: () => applyMatrix(o, next),
      });
  }
  function useModel(m: T.Group) {
    m.name = "Exhibit";
    past.current = [];
    future.current = [];
    show(m);
    select(m);
    setSplat("");
    setTrace(false);
    tick();
  }
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(
    () => () => {
      if (model) dispose(model);
    },
    [model],
  );
  useEffect(
    () => () => {
      if (splat) URL.revokeObjectURL(splat);
    },
    [splat],
  );
  function loader() {
    const ktx = new KTX2Loader()
      .setTranscoderPath("./basis/")
      .detectSupport(view!.gl);
    const gltf = new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .setKTX2Loader(ktx);
    return { ktx, gltf };
  }
  useEffect(() => {
    if (!view) return;
    let dead = false;
    const { ktx, gltf } = loader();
    gltf
      .loadAsync("./assets/relief.glb")
      .then(({ scene }) => {
        if (!dead) useModel(scene);
        else dispose(scene);
      })
      .catch(() => notify(t("Не вдалося відкрити модель.")));
    const h = new HDRLoader();
    let env: T.Texture | undefined;
    h.loadAsync("./assets/studio.hdr")
      .then((t) => {
        if (dead) {
          t.dispose();
          return;
        }
        env = t;
        t.mapping = T.EquirectangularReflectionMapping;
        view.scene.environment = t;
      })
      .catch(() => {});
    const pane = new Pane({
      container: panel.current!,
      title: t("Параметри перегляду"),
      expanded: false,
    });
    pane.addBinding(view.gl, "toneMappingExposure", {
      label: t("Експозиція"),
      min: 0.4,
      max: 2,
      step: 0.05,
    });
    return () => {
      dead = true;
      ktx.dispose();
      pane.dispose();
      env?.dispose();
    };
  }, [view]);
  async function run(fn: () => Promise<void>) {
    block(true);
    try {
      await fn();
    } catch (e) {
      notify(e instanceof Error ? e.message : t("Операція не вдалася."));
    } finally {
      if (alive.current) block(false);
    }
  }
  async function importBytes(bytes: ArrayBuffer) {
    if (!view) return;
    const { ktx, gltf } = loader();
    try {
      const m = await gltf.parseAsync(bytes, "");
      if (alive.current) useModel(m.scene);
      else dispose(m.scene);
    } finally {
      ktx.dispose();
    }
  }
  async function importFile(f?: File) {
    if (!f) return;
    if (f.name.toLowerCase().endsWith(".splat")) {
      setSplat(URL.createObjectURL(f));
      select(null);
      setTrace(false);
      return;
    }
    await importBytes(await f.arrayBuffer());
  }
  async function cut() {
    if (!(selected instanceof T.Mesh))
      throw Error(t("Клацніть поверхню шару для вибору його геометрії."));
    const { Brush, Evaluator, SUBTRACTION } = await import("three-bvh-csg");
    const geo = selected.geometry,
      box = (geo.computeBoundingBox(), geo.boundingBox!);
    const size = box.getSize(new T.Vector3()),
      center = box.getCenter(new T.Vector3());
    const a = new Brush(geo),
      b = new Brush(
        new T.BoxGeometry(
          Math.max(size.x, 0.01),
          Math.max(size.y * 2, 0.02),
          Math.max(size.z * 2, 0.02),
        ),
      );
    b.position.copy(center);
    b.position.x += size.x * 0.5;
    b.updateMatrixWorld();
    const ev = new Evaluator();
    ev.attributes = ["position", "normal"];
    ev.useGroups = false;
    const result = ev.evaluate(a, b, SUBTRACTION);
    b.geometry.dispose();
    const sliced = result.geometry;
    const apply = (g: T.BufferGeometry) => {
      selected.geometry = g;
      tick();
    };
    apply(sliced);
    record({ undo: () => apply(geo), redo: () => apply(sliced) });
  }
  function snapToObject() {
    if (!model || !(selected instanceof T.Mesh)) return;
    // Snap the closest pair of bounding-box corners in world space.
    function corners(mesh: T.Mesh) {
      const b = new T.Box3().setFromObject(mesh),
        points: T.Vector3[] = [];
      for (const x of [b.min.x, b.max.x])
        for (const y of [b.min.y, b.max.y])
          for (const z of [b.min.z, b.max.z])
            points.push(new T.Vector3(x, y, z));
      return points;
    }
    const from = corners(selected),
      delta = new T.Vector3();
    let best = Infinity;
    model.traverse((node) => {
      if (!(node instanceof T.Mesh) || node === selected) return;
      for (const to of corners(node))
        for (const point of from) {
          const d = point.distanceToSquared(to);
          if (d < best) {
            best = d;
            delta.subVectors(to, point);
          }
        }
    });
    if (!Number.isFinite(best)) return;
    selected.updateMatrix();
    const old = selected.matrix.clone();
    const position = selected.getWorldPosition(new T.Vector3()).add(delta);
    selected.position.copy(
      selected.parent ? selected.parent.worldToLocal(position) : position,
    );
    changed(selected, old);
  }
  async function settle() {
    if (!selected) return;
    const o = selected;
    o.updateMatrix();
    const old = o.matrix.clone(),
      box = new T.Box3().setFromObject(o),
      center = box.getCenter(new T.Vector3()),
      half = Math.max(0.01, (box.max.y - box.min.y) / 2);
    const worker = new Worker(new URL("./physics.worker.ts", import.meta.url), {
      type: "module",
    });
    try {
      const final = await new Promise<number>((res, rej) => {
        worker.onmessage = (e) =>
          e.data.error ? rej(Error(t("Помилка симуляції."))) : res(e.data.y);
        worker.onerror = rej;
        worker.postMessage({ center: center.y, half });
      });
      if (!alive.current) return;
      const p = o.getWorldPosition(new T.Vector3());
      p.y += final - center.y;
      o.position.copy(o.parent ? o.parent.worldToLocal(p) : p);
      changed(o, old);
    } finally {
      worker.terminate();
    }
  }
  const size = selected
    ? new T.Box3().setFromObject(selected).getSize(new T.Vector3())
    : null;
  const lock = busy || trace || !!splat;
  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!busy) void run(() => importFile(e.dataTransfer.files[0]));
      }}
    >
      <div className="studio-frame">
        <Canvas
          camera={{ position: [6, 5, 8], fov: 39 }}
          gl={{ antialias: true, preserveDrawingBuffer: true }}
          onCreated={({ gl, scene, camera }) => setView({ gl, scene, camera })}
        >
          <color
            attach="background"
            args={[theme === "light" ? "#f1f7fb" : "#142322"]}
          />
          <ambientLight intensity={1} />
          <directionalLight position={[4, 7, 5]} intensity={2} />
          {splat ? (
            <Splat src={splat} />
          ) : (
            model && (
              <Bvh firstHitOnly>
                <primitive
                  object={model}
                  onClick={(e: {
                    stopPropagation: () => void;
                    object: T.Object3D;
                  }) => {
                    if (lock) return;
                    e.stopPropagation();
                    select(e.object);
                  }}
                />
              </Bvh>
            )
          )}
          {selected && !lock && (
            <TransformControls
              object={selected}
              mode={mode}
              size={0.65}
              translationSnap={snap ? 0.1 : null}
              scaleSnap={snap ? 0.1 : null}
              rotationSnap={snap ? Math.PI / 12 : null}
              onMouseDown={() => {
                selected.updateMatrix();
                before.current = selected.matrix.clone();
              }}
              onMouseUp={() => changed(selected, before.current.clone())}
            />
          )}
          <OrbitControls makeDefault />
          <Render trace={trace} look={look} selected={selected} />
        </Canvas>
      </div>
      <div className="studio-info">
        {size
          ? t("Габарити · ") +
            size
              .toArray()
              .map((n) => n.toFixed(2))
              .join(" × ") +
            t(" од. моделі")
          : splat
            ? t("Перегляд 3D-скану")
            : t("Відкриття моделі…")}{" "}
        {selected?.userData.note && " · " + selected.userData.note}
      </div>
      <div className="studio-tools">
        {(["translate", "rotate", "scale"] as const).map((m, i) => (
          <button
            disabled={lock}
            key={m}
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
          >
            {[t("Рух"), t("Поворот"), t("Масштаб")][i]}
          </button>
        ))}
        <button
          disabled={lock}
          aria-pressed={snap}
          onClick={() => setSnap(!snap)}
        >
          {t("Прив’язка")}
        </button>
        <button
          disabled={lock || !past.current.length}
          onClick={() => {
            const cmd = past.current.pop()!;
            cmd.undo();
            future.current.push(cmd);
            tick();
          }}
        >
          {t("Скасувати")}
        </button>
        <button
          disabled={lock || !future.current.length}
          onClick={() => {
            const cmd = future.current.pop()!;
            cmd.redo();
            past.current.push(cmd);
            tick();
          }}
        >
          {t("Повторити")}
        </button>
        <button disabled={lock || !model} onClick={() => select(model)}>
          {t("Уся модель")}
        </button>
        <button disabled={lock || !selected} onClick={() => run(cut)}>
          {t("Переріз ½")}
        </button>
        <button
          disabled={lock || !(selected instanceof T.Mesh)}
          onClick={snapToObject}
        >
          {t("Прив’язати до сусіднього об’єкта")}
        </button>
        <button disabled={lock || !selected} onClick={() => run(settle)}>
          {t("На площину")}
        </button>
      </div>
      <div className="studio-tools">
        <input
          aria-label={t("Анотація об’єкта")}
          placeholder={t("Анотація об’єкта")}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <button
          disabled={lock || !selected}
          onClick={() => {
            if (!selected) return;
            const o = selected,
              a = o.userData.note,
              b = label;
            const apply = (v: string) => {
              o.userData.note = v;
              tick();
            };
            apply(b);
            record({ undo: () => apply(a), redo: () => apply(b) });
            setLabel("");
          }}
        >
          {t("Підписати")}
        </button>
        <button
          disabled={busy || !!splat || !model}
          aria-pressed={trace}
          onClick={() => setTrace(!trace)}
        >
          {t("Трасування променів")}
        </button>
      </div>
      <div className="studio-tools">
        <button
          disabled={busy || !view}
          onClick={() => {
            const win = window as Window & {
              showOpenFilePicker?: (
                opts: object,
              ) => Promise<{ getFile: () => Promise<File> }[]>;
            };
            if (!win.showOpenFilePicker) {
              input.current?.click();
              return;
            }
            void run(async () => {
              try {
                const [entry] = await win.showOpenFilePicker!({
                  multiple: false,
                  types: [
                    {
                      description: t("3D-моделі та скани"),
                      accept: {
                        "application/octet-stream": [".glb", ".splat"],
                      },
                    },
                  ],
                });
                await importFile(await entry.getFile());
              } catch (e) {
                if (!(e instanceof DOMException && e.name === "AbortError"))
                  input.current?.click();
              }
            });
          }}
        >
          {t("Імпорт GLB / SPLAT")}
        </button>
        <input
          hidden
          ref={input}
          type="file"
          accept=".glb,.splat"
          onChange={(e) => {
            void run(() => importFile(e.target.files?.[0]));
            e.target.value = "";
          }}
        />
        <select
          aria-label={t("Формат експорту")}
          value={fmt}
          onChange={(e) => setFmt(e.target.value)}
        >
          {["GLB", "OBJ", "STL", "PNG", "WebM"].map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        <button
          disabled={busy || !model || !!splat}
          onClick={() =>
            run(async () => {
              if (!model || !view) return;
              if (fmt === "PNG")
                await saveImage(view.gl, view.scene, view.camera);
              else if (fmt === "WebM")
                await saveVideo(view.gl, view.scene, view.camera);
              else await exportModel(model, fmt);
            })
          }
        >
          {t("Експорт")}
        </button>
        <button
          disabled={lock || !model}
          onClick={() =>
            run(async () => {
              await set("rasb-relief-project", await binaryModel(model!));
              notify(t("Модель збережено на пристрої."));
            })
          }
        >
          {t("Зберегти модель")}
        </button>
        <button
          disabled={busy || !view}
          onClick={() =>
            run(async () => {
              const b = await get<ArrayBuffer>("rasb-relief-project");
              if (!b) throw Error(t("Збереженої моделі ще немає."));
              await importBytes(b);
            })
          }
        >
          {t("Відновити")}
        </button>
      </div>
      <div className="studio-tools">
        <label>
          {t("Вигляд")}{" "}
          <select
            disabled={lock}
            value={look}
            onChange={(e) => setLook(e.target.value as Look)}
          >
            {Object.entries({
              normal: t("Студійний"),
              ao: t("Контактні тіні"),
              reflection: t("Відбиття"),
              focus: t("Глибина різкості"),
              glow: t("Світіння"),
              outline: t("Контур вибору"),
            }).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        {vr && (
          <button
            disabled={!view || lock}
            onClick={() =>
              run(async () => {
                if (!view || !navigator.xr) return;
                setLook("normal");
                const s = await navigator.xr.requestSession("immersive-vr", {
                  optionalFeatures: ["local-floor"],
                });
                view.gl.xr.enabled = true;
                await view.gl.xr.setSession(s);
              })
            }
          >
            {t("Перегляд у VR")}
          </button>
        )}
      </div>
      <div ref={panel} />
      {busy && <p role="status">{t("Обробка…")}</p>}
    </div>
  );
}
