// Cache only the static site and explicitly public archive responses.
const SHELL = 'roots-site-v1',
  PUBLIC = 'roots-public-v1';
const ttl = 15 * 60 * 1000;
const pages = ['/', '/archive', '/explore', '/workspace', '/programmer'];
const files = new Set([
  ...pages,
  '/index.html',
  ...pages.slice(1).map((p) => p + '.html'),
  '/app.js',
  '/site.js',
  '/workspace.js',
  '/styles.css',
  '/site.css',
  '/integration/roots-api.mjs',
  '/integration/world-map.mjs',
  ...[
    'mark.svg',
    'atlas.svg',
    'world.svg',
    'maplibre-gl.css',
    'maplibre-gl.js',
    'inter-latin-400-normal.woff2',
    'inter-latin-600-normal.woff2',
    'newsreader-latin-500-normal.woff2',
    'newsreader-latin-500-italic.woff2',
    'newsreader-latin-600-normal.woff2',
  ].map((f) => '/assets/' + f),
]);
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      await cache.addAll([...files]);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (/^roots-(site|public)-/.test(key) && ![SHELL, PUBLIC].includes(key))
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('message', (e) => {
  if (e.data === 'clear-public') e.waitUntil(caches.delete(PUBLIC));
});
async function shell(request, path) {
  const store = await caches.open(SHELL);
  try {
    const fresh = await fetch(request);
    if (fresh.ok && !fresh.redirected) await store.put(path, fresh.clone()).catch(() => {});
    return fresh;
  } catch (e) {
    const saved = await store.match(path);
    if (saved) return saved;
    throw e;
  }
}
async function publicData(event) {
  const request = event.request,
    store = await caches.open(PUBLIC);
  let fresh;
  try {
    fresh = await fetch(request);
  } catch (e) {
    const saved = await store.match(request);
    const cachedAt = Number(saved?.headers.get('X-Roots-Saved'));
    if (!saved || !cachedAt || Date.now() - cachedAt > ttl) {
      await store.delete(request);
      throw e;
    }
    const client = event.clientId && (await self.clients.get(event.clientId));
    if (client) client.postMessage({ cachedAt });
    return saved;
  }
  if (fresh.status === 404 || fresh.status === 410) await caches.delete(PUBLIC);
  if (fresh.ok && !fresh.redirected && fresh.headers.get('content-type')?.includes('application/json')) {
    try {
      const snapshot = new Response(await fresh.clone().blob(), {
        headers: {
          'Content-Type': 'application/json',
          'X-Roots-Saved': String(Date.now()),
          'Cache-Control': 'no-store',
        },
      });
      await store.put(request, snapshot);
      const keys = await store.keys();
      await Promise.all(keys.slice(0, Math.max(0, keys.length - 60)).map((k) => store.delete(k)));
    } catch {
      /* Quota failures must not prevent online reading. */
    }
  }
  return fresh;
}
self.addEventListener('fetch', (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (files.has(url.pathname)) event.respondWith(shell(req, url.pathname));
  else if (
    /^\/api\/(?:places|categories|languages|map\.geojson|items(?:\/[\w-]+(?:\/(?:graph|versions))?)?)$/.test(
      url.pathname,
    )
  ) {
    event.respondWith(publicData(event));
  }
});
