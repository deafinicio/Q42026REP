import * as T from "three/webgpu";
import {
  Fn,
  instanceIndex,
  instancedArray,
  float,
  vec3,
  cos,
  sin,
  uniform,
  positionLocal,
  wgslFn,
  glslFn,
} from "three/tsl";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { useDeck } from "./state";

export async function startScene(
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
  ready: (backend: string) => void,
) {
  const renderer = new T.WebGPURenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera();
  const resources: { dispose: () => void }[] = [];
  let frame = 0,
    observer: ResizeObserver | undefined,
    disposed = false;
  function cleanup() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    observer?.disconnect();
    for (const obj of resources) obj.dispose();
    scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        for (const m of ([] as T.Material[]).concat(o.material)) m.dispose();
      }
    });
    renderer.dispose();
  }
  try {
    await renderer.init();
    if (signal.aborted) {
      cleanup();
      return;
    }
    renderer.onDeviceLost = () => {
      ready("2D");
      cleanup();
    };
    let stats: import("stats-gl").default | undefined;
    if (new URLSearchParams(location.search).has("stats")) {
      const { default: Stats } = await import("stats-gl");
      stats = new Stats({ trackGPU: false, trackFPS: true, minimal: true });
      await stats.init(renderer);
      canvas.parentElement?.append(stats.dom);
      resources.push({ dispose: () => stats?.dom.remove() });
    }
    const gpu = "isWebGPUBackend" in renderer.backend;
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.03;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    const group = new T.Group();
    scene.add(group);
    const ktx = new KTX2Loader()
      .setTranscoderPath("./basis/")
      .setWorkerLimit(1)
      .detectSupport(renderer);
    resources.push(ktx);
    const loader = new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .setKTX2Loader(ktx);
    const [model, env] = await Promise.all([
      loader.loadAsync("./assets/relief-low.glb"),
      new HDRLoader().loadAsync("./assets/studio.hdr"),
    ]);
    env.mapping = T.EquirectangularReflectionMapping;
    scene.environment = env;
    resources.push(env);
    group.add(model.scene);
    if (signal.aborted) {
      cleanup();
      return;
    }
    let detailed: T.Object3D | undefined,
      requested = false;
    const layerNodes = (o: T.Object3D) =>
      [1, 2, 3].map((i) => o.getObjectByName("Layer" + i));
    let layers = layerNodes(model.scene);
    function upgrade() {
      if (requested) return;
      requested = true;
      loader
        .loadAsync("./assets/relief.glb")
        .then(({ scene: high }) => {
          if (signal.aborted || disposed) {
            high.traverse((o) => {
              if (o instanceof T.Mesh) o.geometry.dispose();
            });
            return;
          }
          high.traverse((o) => {
            if (o instanceof T.Mesh) {
              o.castShadow = true;
              o.receiveShadow = true;
            }
          });
          group.add(high);
          detailed = high;
          model.scene.visible = false;
          layers = layerNodes(high);
          lastStep = -1;
        })
        .catch(() => {});
    }
    model.scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    const sun = new T.DirectionalLight(0xe7fff2, 2.1);
    sun.position.set(-4, 7, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.012;
    scene.add(sun);
    const fill = new T.DirectionalLight(0x85bedb, 1.2);
    fill.position.set(4, 2, -3);
    scene.add(fill);
    // The moving survey dots use one instanced draw and one GPU dispatch.
    const clock = uniform(0),
      count = 80;
    const positions = instancedArray(count, "vec3");
    const id = float(instanceIndex),
      phase = id.mul(2.39996),
      radius = id.mod(11).mul(0.15).add(2.45);
    const wave = gpu
      ? wgslFn("fn ripple(t:f32)->f32 {return sin(t)*0.32+cos(t*2.1)*0.04;}")
      : glslFn("float ripple(float t){return sin(t)*0.32+cos(t*2.1)*0.04;}");
    const dotPosition = vec3(
      cos(phase.add(clock.mul(0.045))).mul(radius),
      wave(phase.mul(1.7).add(clock.mul(0.18))).sub(0.85),
      sin(phase.add(clock.mul(0.045))).mul(radius),
    );
    const compute = Fn(() => {
      positions.element(instanceIndex).assign(dotPosition);
    })().compute(count);
    const mat = new T.MeshBasicNodeMaterial({
      color: 0x658f80,
      transparent: true,
      opacity: 0.55,
    });
    mat.positionNode = positionLocal.add(
      gpu ? positions.element(instanceIndex) : dotPosition,
    );
    const dots = new T.InstancedMesh(
      new T.OctahedronGeometry(0.013),
      mat,
      count,
    );
    dots.frustumCulled = false;
    scene.add(dots);
    let ratio = Math.min(devicePixelRatio, 1.65),
      slow = 0,
      quick = 0,
      prev = 0,
      elapsed = 0,
      angle = 0.61;
    const fit = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      const aspect = w / h;
      const height = Math.max(4.65, 6.55 / aspect);
      camera.left = (-height * aspect) / 2;
      camera.right = -camera.left;
      camera.top = height / 2;
      camera.bottom = -camera.top;
      camera.near = 0.1;
      camera.far = 65;
      camera.updateProjectionMatrix();
    };
    observer = new ResizeObserver(() => {
      fit();
      lastStep = -1;
    });
    observer.observe(canvas);
    fit();
    let lastStep = -1,
      didShow = false;
    const offsets = [0, 0.26, -0.22, 0.41, -0.14, 0.04];
    const draw = (now: number) => {
      if (signal.aborted) {
        cleanup();
        return;
      }
      try {
        const dt = prev ? Math.min((now - prev) / 1000, 0.2) : 0.016;
        prev = now;
        const { step, motion, menu } = useDeck.getState();
        if (document.hidden || menu) {
          frame = requestAnimationFrame(draw);
          return;
        }
        if (step === 4) {
          frame = requestAnimationFrame(draw);
          return;
        }
        if (!motion && lastStep === step) {
          frame = requestAnimationFrame(draw);
          return;
        }
        if (motion) elapsed += dt;
        const alpha = motion ? 1 - Math.exp(-dt * 3.7) : 1;
        angle +=
          (0.61 + offsets[step] + Math.sin(elapsed * 0.12) * 0.028 - angle) *
          alpha;
        camera.position.set(Math.sin(angle) * 10, 5.9, Math.cos(angle) * 10);
        camera.lookAt(0, 0.1, 0);
        layers.forEach((layer, i) => {
          if (layer) {
            const target =
              step >= 1 && step <= 3
                ? i === step - 1
                  ? 0.24
                  : i > step - 1
                    ? 0.44
                    : -0.12
                : 0;
            layer.position.y += (target - layer.position.y) * alpha;
          }
        });
        clock.value = elapsed;
        if (gpu) renderer.compute(compute);
        renderer.render(scene, camera);
        stats?.update();
        lastStep = step;
        if (!didShow) {
          didShow = true;
          ready(gpu ? "WebGPU" : "WebGL 2");
          if (!motion) upgrade();
        }
        if (!requested && elapsed > 0.45 && dt < 0.065) upgrade();
        if (detailed) {
          const useHigh = ratio > 0.8;
          if (detailed.visible !== useHigh) {
            detailed.visible = useHigh;
            model.scene.visible = !useHigh;
            layers = layerNodes(useHigh ? detailed : model.scene);
          }
        }
        if (motion) {
          slow = dt > 0.042 ? slow + 1 : 0;
          quick = dt < 0.019 ? quick + 1 : 0;
          if (slow > 28 && ratio > 0.7) {
            ratio = Math.max(0.7, ratio - 0.25);
            slow = 0;
            fit();
          }
          if (quick > 300 && ratio < Math.min(devicePixelRatio, 1.65)) {
            ratio = Math.min(devicePixelRatio, 1.65, ratio + 0.15);
            quick = 0;
            fit();
          }
        }
        frame = requestAnimationFrame(draw);
      } catch {
        ready("2D");
        cleanup();
      }
    };
    signal.addEventListener("abort", cleanup, { once: true });
    canvas.addEventListener(
      "webglcontextlost",
      () => {
        ready("2D");
        cleanup();
      },
      { once: true, signal },
    );
    draw(performance.now());
  } catch (e) {
    cleanup();
    throw e;
  }
}
