import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization, KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { dedup, weld, prune, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression,KHRMeshQuantization,KHRMaterialsEmissiveStrength]).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const doc = await io.read('scripts/relief-source.glb');
await doc.transform(weld(),dedup(),prune(),meshopt({encoder:MeshoptEncoder,level:'medium'}));
await io.write('public/assets/relief.glb',doc);
