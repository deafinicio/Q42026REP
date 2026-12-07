import * as T from "three/webgpu";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { rooms } from "./exhibits";
import { makeWorld, roomX, type ExhibitHit } from "./exhibition-world";
import type { Photo } from "./report";

export type TourView = {
  month: number;
  gallery: boolean;
  motion: boolean;
  paused: boolean;
  photos: Photo[];
};
type Pose = { eye: T.Vector3; target: T.Vector3; fov: number };
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const pose = (eye: T.Vector3, target: T.Vector3, fov: number): Pose => ({
  eye,
  target,
  fov,
});

function viewPose(
  month: number,
  gallery: boolean,
  narrow: boolean,
  aspect: number,
) {
  if (month < 0) {
    const fov = narrow ? 52 : 43;
    const depth = Math.max(
      23,
      (rooms.length * 4.48 + 1.5) /
        (aspect * Math.tan(T.MathUtils.degToRad(fov / 2))),
    );
    return pose(v(0, 3.2, depth), v(0, narrow ? 2.15 : 2.86, 0), fov);
  }
  const x = roomX(month);
  if (gallery)
    return pose(
      v(x + 0.2, 2.5, -2.8),
      v(x + 4.1, 2.32, narrow ? -2.8 : -3.85),
      narrow ? 63 : 48,
    );
  return pose(
    v(x + (narrow ? 0 : -1.42), 2.67, -0.62),
    v(x + (narrow ? 0 : -2.27), 2.08, -8.02),
    narrow ? 56 : 44,
  );
}
function gate(month: number, inside: boolean) {
  const x = roomX(month);
  const z = inside ? 0.38 : 4.4;
  return pose(v(x, 2.04, z), v(x, 2.02, z - 8), 43);
}
function flight(points: Pose[]) {
  const curve = new T.CatmullRomCurve3(
    points.map((point) => point.eye),
    false,
    "centripetal",
  );
  const rotationMatrix = new T.Matrix4(),
    up = v(0, 1, 0);
  const rotations = points.map((point) =>
    new T.Quaternion().setFromRotationMatrix(
      rotationMatrix.lookAt(point.eye, point.target, up),
    ),
  );
  const last = points.at(-1)!;
  return {
    last,
    sample(progress: number): Pose {
      const t = curve.getUtoTmapping(progress, progress * curve.getLength());
      const segment = Math.min(
        points.length - 2,
        Math.floor(t * (points.length - 1)),
      );
      const part = t * (points.length - 1) - segment;
      const turn = part * part * (3 - 2 * part);
      const orientation = rotations[segment]
        .clone()
        .slerp(rotations[segment + 1], turn);
      const eye = curve.getPoint(t);
      return pose(
        eye,
        v(0, 0, -1).applyQuaternion(orientation).add(eye),
        T.MathUtils.lerp(points[segment].fov, points[segment + 1].fov, turn),
      );
    },
  };
}

export async function openExhibition(
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
  state: () => TourView,
  forceWebGL: boolean,
  ready: (backend: string) => void,
  onGraphicsLoss: (retryWithWebGL: boolean) => void,
  onHit: (hit: ExhibitHit) => void,
) {
  const renderer = new T.WebGPURenderer({
    canvas,
    antialias: true,
    powerPreference: "low-power",
    forceWebGL,
  });
  const world = makeWorld();
  const camera = new T.PerspectiveCamera(44, 1, 0.055, 220);
  const ray = new T.Raycaster();
  let frame = 0,
    finished = false,
    seen = false,
    dpr = Math.min(devicePixelRatio, 1.65),
    observer: ResizeObserver | undefined,
    texture: T.Texture | undefined;
  let current = viewPose(-1, false, false, 2),
    waypoints: Pose[] = [],
    transition: ReturnType<typeof flight> | null = null;
  let started = 0,
    duration = 1100,
    lastMonth = -2,
    lastGallery = false,
    lastPhoto: Photo[] | undefined,
    lastFrame = 0,
    slow = 0,
    needsRender = true,
    layoutDirty = true;
  let narrow = false,
    rendererReady = false,
    usingWebGPU = !forceWebGL && !!navigator.gpu;
  const dispose = () => {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(frame);
    observer?.disconnect();
    world.dispose();
    texture?.dispose();
    if (rendererReady) renderer.dispose();
  };
  const renderFailure = (e?: unknown) => {
    if (import.meta.env.DEV && e) console.error(e);
    dispose();
    if (!signal.aborted) onGraphicsLoss(usingWebGPU);
  };
  try {
    await renderer.init();
    rendererReady = true;
    if (signal.aborted) {
      dispose();
      return;
    }
    usingWebGPU = "isWebGPUBackend" in renderer.backend;
    renderer.onDeviceLost = (info) => renderFailure(info);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    new HDRLoader()
      .loadAsync("./assets/studio.hdr")
      .then((env) => {
        if (finished) {
          env.dispose();
          return;
        }
        texture = env;
        env.mapping = T.EquirectangularReflectionMapping;
        world.scene.environment = env;
        world.scene.environmentIntensity = 0.48;
        needsRender = true;
      })
      .catch(() => {});
    const resize = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      narrow = w < 740;
      needsRender = true;
      layoutDirty = true;
    };
    observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    signal.addEventListener("abort", dispose, { once: true });
    const pointer = (event: MouseEvent) => {
      if (!seen || transition) return;
      const { month, gallery } = state(),
        bounds = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new T.Vector2(
          ((event.clientX - bounds.left) * 2) / bounds.width - 1,
          1 - ((event.clientY - bounds.top) * 2) / bounds.height,
        ),
        camera,
      );
      const items =
        month < 0
          ? world.hits
          : gallery
            ? world.rooms[month].frames.map((f) => f.mesh)
            : [];
      const hit = ray.intersectObjects(items, false)[0]?.object.userData.hit;
      if (hit) onHit(hit);
    };
    canvas.addEventListener("click", pointer, { signal });
    function draw(now: number) {
      if (finished || signal.aborted) return;
      try {
        const { month, gallery, photos, motion, paused } = state();
        if (!paused && !(document.hidden && seen)) {
          const frameTime = now - lastFrame;
          lastFrame = now;
          if (month >= 0 && lastPhoto !== photos) {
            world.setPhotos(month, photos);
            lastPhoto = photos;
            needsRender = true;
          }
          if (lastMonth !== month || lastGallery !== gallery) {
            const target = viewPose(month, gallery, narrow, camera.aspect);
            if (!seen || !motion || lastMonth === -2) {
              current = target;
              transition = null;
            } else {
              waypoints = [current];
              if (month !== lastMonth) {
                if (lastMonth >= 0)
                  waypoints.push(gate(lastMonth, true), gate(lastMonth, false));
                if (month >= 0)
                  waypoints.push(gate(month, false), gate(month, true));
              }
              waypoints.push(target);
              transition = flight(waypoints);
              started = now;
              duration =
                month >= 0 && lastMonth >= 0 && month !== lastMonth
                  ? 2320
                  : month === lastMonth
                    ? 1050
                    : 1600;
            }
            lastMonth = month;
            lastGallery = gallery;
            needsRender = true;
          }
          if (layoutDirty) {
            const target = viewPose(month, gallery, narrow, camera.aspect);
            if (transition) {
              waypoints[waypoints.length - 1] = target;
              transition = flight(waypoints);
            } else current = target;
            layoutDirty = false;
          }
          if (transition) {
            canvas.dataset.moving = "true";
            if (!motion || now >= started + duration) {
              current = transition.last;
              transition = null;
            } else {
              const p = (now - started) / duration;
              const progress = p * p * p * (10 + p * (-15 + p * 6));
              current = transition.sample(progress);
            }
            needsRender = true;
          }
          if (!transition) delete canvas.dataset.moving;
          if (needsRender || world.scene.userData.invalidate) {
            camera.position.copy(current.eye);
            camera.lookAt(current.target);
            camera.fov = current.fov;
            camera.updateProjectionMatrix();
            world.rooms.forEach(({ group }, i) => {
              group.visible =
                month < 0 ||
                i === month ||
                (!!transition && Math.abs(roomX(i) - current.eye.x) < 32);
            });
            renderer.render(world.scene, camera);
            needsRender = false;
            world.scene.userData.invalidate = false;
            if (!seen) {
              seen = true;
              ready(
                "isWebGPUBackend" in renderer.backend ? "WebGPU" : "WebGL 2",
              );
            }
            if (transition && frameTime < 500)
              slow = frameTime > 45 ? slow + 1 : Math.max(0, slow - 1);
            if (slow > 7 && dpr > 0.8) {
              slow = 0;
              dpr = Math.max(0.8, dpr - 0.22);
              renderer.setPixelRatio(dpr);
              renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
            }
          }
        }
        frame = requestAnimationFrame(draw);
      } catch (e) {
        renderFailure(e);
      }
    }
    frame = requestAnimationFrame(draw);
  } catch (e) {
    renderFailure(e);
  }
}
