// Po změně souborů zvyš verzi. Všechny části hry včetně písem patří k sobě.
const CACHE = "kpn-v7";
const ASSETS = [
  "./",
  "index.html",
  "style.css",
  "app.js",
  "cards.js",
  "manifest.webmanifest",
  "icons/cards.svg",
  "icons/grain.svg",
  "icons/mark.svg",
  "icons/ui.svg",
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
  "fonts/fredoka-latin-wght-normal.woff2",
  "fonts/nunito-latin-wght-normal.woff2",
  "fonts/nunito-latin-ext-wght-normal.woff2"
];

self.addEventListener("install", e => {
  // Verze v adrese obejde i mezipaměť před serverem, která drží staré soubory až 10 minut po nasazení.
  const fresh = ASSETS.map(url => new Request(`${url}?v=${CACHE}`, { cache: "reload" }));
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(fresh)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    // Na github.io sdílí původ i jiné aplikace, mazat jen naše staré soubory.
    for (const key of await caches.keys()) {
      if (key.startsWith("kpn-") && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || !req.url.startsWith(self.registration.scope)) return;

  // Nahradit celou sadu souborů až při úspěšné instalaci nové verze.
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(req, { ignoreSearch: true });
    return hit || fetch(req);
  }));
});
