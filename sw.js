/* MORIA VAULT service worker — precache shell + graph data; cache-first with
   background refresh so repeat visits paint before the network is asked. */
const SHELL = [
  "index.html", "probe.html", "evidence.html",
  "js/main.js", "js/apparatus.js", "js/drill.js",
  "vendor/three.module.js", "vendor/loaders/GLTFLoader.js", "vendor/loaders/RGBELoader.js",
  "vendor/loaders/KTX2Loader.js", "vendor/libs/meshopt_decoder.module.js",
  "vendor/libs/ktx-parse.module.js", "vendor/libs/zstddec.module.js",
  "vendor/libs/basis/basis_transcoder.js", "vendor/libs/basis/basis_transcoder.wasm",
  "vendor/utils/BufferGeometryUtils.js", "vendor/utils/WorkerPool.js",
  "models/door_plain.glb", "models/vault_lod0_plain.glb",
  "textures/brick_diff.jpg", "textures/brick_nor.jpg", "textures/floor_diff.jpg", "textures/floor_nor.jpg",
  "data/slice.json", "data/company_pages.json", "data/dossiers.json",
  "pricing.html", "status.html", "docs.html",
  "agents.md", "agentskill/", "dealpartners/",
  "compare/", "compare/pitchbook.html", "compare/crunchbase.html",
  "compare/factset.html", "compare/bloomberg.html", "compare/caplight.html", "compare/boardy.html",
  "compare/kruncher.html", "compare/apollo.html", "compare/cognism.html",
  "compare/leadocean.html", "compare/dakota.html", "compare/sayari.html",
  "integrations/", "integrations/clay.html", "integrations/instantly.html", "integrations/apollo.html",
  "data/edges.json", "llms.txt"
];
const CACHE = "moria-vault-v9";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      const refresh = fetch(req).then((res) => {
        if (res && res.ok) { const cl = res.clone(); caches.open(CACHE).then((c) => c.put(req, cl)); }
        return res;
      }).catch(() => hit);
      return hit || refresh;
    })
  );
});
