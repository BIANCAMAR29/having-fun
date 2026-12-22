// ¡Vuela, Guayaba! service worker: lets the installed game open with no internet.
// Update rule: the game page is always fetched from the network first (revalidated with the
// server, so a new version shows up on the next open). The saved copy is used only when the
// network fails or takes longer than NET_WAIT. Icons and fonts come from the cache.
// Supabase and every non-GET request are never touched: they go straight to the network.
const VERSION = 'guayaba-v1';            // bump to drop old caches
const NET_WAIT = 4000;                    // ms to wait for the network before using the saved game
const CORE = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('guayaba-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const scopePath = new URL(self.registration.scope).pathname;          // e.g. /having-fun/cotorra/
const isGame = u => u.origin === location.origin && (u.pathname === scopePath || u.pathname === scopePath + 'index.html');

async function gameFirstFromNetwork(req) {
  const cache = await caches.open(VERSION);
  const net = fetch(req, { cache: 'no-cache' }).then(r => {          // no-cache = ask the server, 304 if unchanged
    if (r && r.ok) cache.put('./', r.clone());
    return r;
  });
  const timeout = new Promise(res => setTimeout(res, NET_WAIT));
  try {
    const r = await Promise.race([net, timeout]);
    if (r && r.ok) return r;
  } catch (e) {}
  const saved = await cache.match('./');
  if (saved) return saved;
  return net;                                                           // nothing saved yet: keep waiting
}

async function cacheFirst(req) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r && (r.ok || r.type === 'opaque')) cache.put(req, r.clone());
  return r;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.hostname.endsWith('supabase.co')) return;
  if (req.mode === 'navigate' && isGame(u)) { e.respondWith(gameFirstFromNetwork(req)); return; }
  const sameScope = u.origin === location.origin && u.pathname.startsWith(scopePath) &&
    (u.pathname.endsWith('.png') || u.pathname.endsWith('.webmanifest'));
  const font = u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
  if (sameScope || font) e.respondWith(cacheFirst(req));
});
