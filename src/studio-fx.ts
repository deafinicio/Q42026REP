import {
  Vector2,
  Color,
  type WebGLRenderer,
  type Scene,
  type Camera,
  type Object3D,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { SSAOPass } from "three/addons/postprocessing/SSAOPass.js";
import { SSRPass } from "three/addons/postprocessing/SSRPass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { OutlinePass } from "three/addons/postprocessing/OutlinePass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
export type Look =
  | "normal"
  | "ao"
  | "reflection"
  | "focus"
  | "outline"
  | "glow";
export function makeLook(
  gl: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  look: Look,
  selected: Object3D | null,
) {
  const size = gl.getSize(new Vector2()),
    c = new EffectComposer(gl);
  c.setPixelRatio(Math.min(1, gl.getPixelRatio()));
  if (look === "ao") {
    const ao = new SSAOPass(scene, camera, size.x, size.y, 12);
    ao.kernelRadius = 5;
    c.addPass(ao);
  } else if (look === "reflection") {
    const ssr = new SSRPass({
      renderer: gl,
      scene,
      camera,
      selects: null,
      groundReflector: null,
      width: size.x,
      height: size.y,
    });
    ssr.opacity = 0.35;
    c.addPass(ssr);
  } else {
    c.addPass(new RenderPass(scene, camera));
    if (look === "focus")
      c.addPass(
        new BokehPass(scene, camera, {
          focus: camera.position.length(),
          aperture: 0.0003,
          maxblur: 0.007,
        }),
      );
    if (look === "glow") c.addPass(new UnrealBloomPass(size, 0.27, 0.4, 0.82));
    if (look === "outline") {
      const outline = new OutlinePass(
        size,
        scene,
        camera,
        selected ? [selected] : [],
      );
      outline.visibleEdgeColor = new Color("#a3ffce");
      c.addPass(outline);
    }
  }
  c.addPass(new OutputPass());
  c.addPass(new SMAAPass());
  c.setSize(size.x, size.y);
  return {
    render: () => c.render(),
    resize: (w: number, h: number) => c.setSize(w, h),
    dispose: () => {
      c.passes.forEach((p) => p.dispose());
      c.dispose();
    },
  };
}
