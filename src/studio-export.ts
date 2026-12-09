import { t } from "./i18n";
import * as T from "three";
import { download } from "./state";
export async function binaryModel(obj: T.Object3D) {
  const [{ GLTFExporter }, utils] = await Promise.all([
    import("three/addons/exporters/GLTFExporter.js"),
    import("three/addons/utils/WebGLTextureUtils.js"),
  ]);
  return (await new GLTFExporter()
    .setTextureUtils(utils)
    .parseAsync(obj, { binary: true })) as ArrayBuffer;
}
export async function exportModel(obj: T.Object3D, type: string) {
  if (type === "GLB") {
    const bytes = await binaryModel(obj);
    download(new Blob([bytes]), "relief.glb");
  }
  if (type === "OBJ") {
    const { OBJExporter } = await import(
      "three/addons/exporters/OBJExporter.js"
    );
    download(new Blob([new OBJExporter().parse(obj)]), "relief.obj");
  }
  if (type === "STL") {
    const { STLExporter } = await import(
      "three/addons/exporters/STLExporter.js"
    );
    const bytes = new STLExporter().parse(obj, { binary: true });
    download(
      new Blob([new Uint8Array(bytes.buffer as ArrayBuffer)]),
      "relief.stl",
    );
  }
}
export async function saveImage(
  gl: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.Camera,
) {
  const size = gl.getSize(new T.Vector2()),
    ratio = gl.getPixelRatio();
  try {
    gl.setPixelRatio(1);
    gl.setSize(2400, Math.round((2400 * size.y) / size.x), false);
    gl.render(scene, camera);
    const blob = await new Promise<Blob | null>((resolve) =>
      gl.domElement.toBlob(resolve),
    );
    if (!blob) throw Error();
    download(blob, "relief.png");
  } finally {
    gl.setPixelRatio(ratio);
    gl.setSize(size.x, size.y, false);
  }
}
export async function saveVideo(
  gl: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.Camera,
) {
  const config = {
    codec: "vp8",
    width: 960,
    height: 540,
    bitrate: 2600000,
    framerate: 24,
  };
  if (
    !globalThis.VideoEncoder ||
    !(await VideoEncoder.isConfigSupported(config)).supported
  )
    throw Error(t("Цей браузер не підтримує експорт WebM через WebCodecs."));
  const { Muxer, ArrayBufferTarget } = await import("webm-muxer");
  const target = new ArrayBufferTarget();
  const mux = new Muxer({
    target,
    video: { codec: "V_VP8", width: 960, height: 540 },
    firstTimestampBehavior: "offset",
  });
  let failure: Error | undefined;
  const enc = new VideoEncoder({
    output: (chunk, meta) => mux.addVideoChunk(chunk, meta),
    error: (e) => {
      failure = e;
    },
  });
  const buffer = document.createElement("canvas");
  buffer.width = 960;
  buffer.height = 540;
  const ctx = buffer.getContext("2d")!;
  const cam = camera.clone(),
    center = new T.Box3()
      .setFromObject(scene.getObjectByName("Exhibit") || scene)
      .getCenter(new T.Vector3()),
    start = cam.position.clone().sub(center);
  if (cam instanceof T.PerspectiveCamera) {
    cam.aspect = 960 / 540;
    cam.updateProjectionMatrix();
  }
  try {
    enc.configure(config);
    for (let i = 0; i < 96; i++) {
      cam.position
        .copy(start)
        .applyAxisAngle(new T.Vector3(0, 1, 0), (i / 96) * Math.PI * 2)
        .add(center);
      cam.lookAt(center);
      gl.render(scene, cam);
      ctx.drawImage(gl.domElement, 0, 0, 960, 540);
      const frame = new VideoFrame(buffer, {
        timestamp: Math.round((i * 1e6) / 24),
      });
      try {
        enc.encode(frame, { keyFrame: i % 24 === 0 });
      } finally {
        frame.close();
      }
      if (i % 6 === 5) {
        await enc.flush();
        await new Promise((r) => setTimeout(r, 0));
      }
      if (failure) throw failure;
    }
    await enc.flush();
    mux.finalize();
    download(new Blob([target.buffer], { type: "video/webm" }), "relief.webm");
  } finally {
    if (enc.state !== "closed") enc.close();
    gl.render(scene, camera);
  }
}
