import { NodeIO } from "@gltf-transform/core";
import {
  EXTMeshoptCompression,
  KHRMeshQuantization,
  KHRMaterialsEmissiveStrength,
  KHRTextureBasisu,
} from "@gltf-transform/extensions";
import {
  dedup,
  weld,
  prune,
  meshopt,
  simplify,
  cloneDocument,
} from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { execFileSync } from "node:child_process";
import { readFile, chmod } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
const require = createRequire(import.meta.url);
const os = process.platform === "win32" ? "win" : process.platform;
const binary = join(
  dirname(require.resolve("basisu/package.json")),
  "bin",
  os,
  process.arch,
  os === "win" ? "basisu.exe" : "basisu",
);
if (os !== "win") await chmod(binary, 0o755);
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions([
    EXTMeshoptCompression,
    KHRMeshQuantization,
    KHRMaterialsEmissiveStrength,
    KHRTextureBasisu,
  ])
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const doc = await io.read("scripts/relief-source.glb");
doc.createExtension(KHRTextureBasisu).setRequired(true);
for (const [i, name] of ["Basalt", "Midnight", "Malachite"].entries()) {
  const src = "scripts/bake" + (i + 1);
  execFileSync(binary, [
    "-ktx2",
    "-linear",
    "-q",
    "170",
    "-mipmap",
    "-file",
    src + ".png",
    "-output_file",
    src + ".ktx2",
  ]);
  const tex = doc
    .createTexture("Baked sky visibility " + (i + 1))
    .setMimeType("image/ktx2")
    .setImage(await readFile(src + ".ktx2"));
  doc
    .getRoot()
    .listMaterials()
    .find((m) => m.getName() === name)
    .setOcclusionTexture(tex)
    .setOcclusionStrength(0.7);
}
const low = cloneDocument(doc);
await low.transform(
  weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio: 0.3, error: 0.015 }),
);
for (const [file, asset] of [
  ["relief.glb", doc],
  ["relief-low.glb", low],
]) {
  await asset.transform(
    weld(),
    dedup(),
    prune(),
    meshopt({ encoder: MeshoptEncoder, level: "medium" }),
  );
  await io.write("public/assets/" + file, asset);
}
