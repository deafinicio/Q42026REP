import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { brotliCompressSync, constants } from "node:zlib";
async function walk(dir) {
  const items = await readdir(dir, { withFileTypes: true });
  return (
    await Promise.all(
      items.map((i) =>
        i.isDirectory() ? walk(dir + "/" + i.name) : dir + "/" + i.name,
      ),
    )
  )
    .flat()
    .sort();
}
const files = (await walk("dist")).filter(
  (p) => !p.endsWith(".br") && !p.endsWith("/sw.js"),
);
const hash = createHash("sha256");
for (const p of files) {
  const data = await readFile(p);
  hash.update(p).update(data);
  if (/\.(js|css|json|html)$/.test(p) && data.length > 3000)
    await writeFile(
      p + ".br",
      brotliCompressSync(data, {
        params: { [constants.BROTLI_PARAM_QUALITY]: 5 },
      }),
    );
}
const version = hash.digest("hex").slice(0, 14);
const core = files
  .filter(
    (p) =>
      !/physics.worker-|studio-fx-|Studio-|webm-muxer-|GLTFExporter-|OBJExporter-|STLExporter-|src-[\w-]+\.js$/.test(
        p,
      ) &&
      !p.endsWith("/social.jpg") &&
      !p.endsWith("/relief.png"),
  )
  .map((p) => "./" + p.slice(5));
await writeFile(
  "dist/sw.js",
  `const KEY='rasb-autumn-${version}',CORE=${JSON.stringify(core)};
self.addEventListener('install',e=>{e.waitUntil(caches.open(KEY).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('rasb-autumn-')&&k!==KEY).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
if(r.method!=='GET'||!u.href.startsWith(self.registration.scope))return;
e.respondWith((async()=>{const c=await caches.open(KEY);
if(r.mode==='navigate'){try{const response=await fetch(r);if(response.ok)return response}catch{}return(await c.match('./index.html'))||Response.error()}
if(u.pathname.endsWith('/report.json')){try{const response=await fetch(r);if(response.ok){await c.put(r,response.clone());return response}}catch{}}
const cached=await c.match(r);if(cached)return cached;const response=await fetch(r);if(response.ok)await c.put(r,response.clone());return response})())});`,
);
console.log("Offline cache", version, core.length, "resources");
