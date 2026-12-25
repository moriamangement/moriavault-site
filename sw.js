/* MORIA VAULT service worker — precache shell + graph data; cache-first with
   background refresh so repeat visits paint before the network is asked. */
const SHELL = [
  "index.html", "probe.html", "evidence.html",
  "pricing.html", "status.html", "docs.html",
  "agents.md", "agentskill/", "dealpartners/",
  "compare/", "compare/pitchbook.html", "compare/crunchbase.html",
  "compare/factset.html", "compare/bloomberg.html", "compare/caplight.html", "compare/boardy.html",
  "compare/kruncher.html", "compare/apollo.html", "compare/cognism.html",
  "compare/leadocean.html", "compare/dakota.html", "compare/sayari.html",
  "integrations/", "integrations/clay.html", "integrations/instantly.html", "integrations/apollo.html",
  "data/edges.json", "llms.txt"
];
const CACHE = "moria-vault-v7";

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
