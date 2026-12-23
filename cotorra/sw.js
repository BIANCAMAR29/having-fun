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

// ===== Avisos (Web Push) =====
// The server sends JSON. Two shapes work:
//  a) Declarative Web Push (preferred, also shows on iPhone 18.4+ even if this worker is asleep):
//     {"web_push":8030,"notification":{"title":"…","body":"…","navigate":"https://…/cotorra/?from=push&tag=x","tag":"x"}}
//  b) plain: {"title":"…","body":"…","url":"./","tag":"x"}
// Only pages of this game are ever opened (a link to another site falls back to the game).
const PUSH_ICON = 'icons/icon-192.png', PUSH_BADGE = 'icons/favicon-32.png';
const SB_URL = 'https://hwosgfnelretbfwnfvow.supabase.co', SB_KEY = 'sb_publishable_gMxlQkH6AFIbGC3nQ4OdVQ_SUbX9LqU';  // public, same as the game

function pushMsg(e) {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (er) { try { d = { body: e.data.text() }; } catch (er2) {} }
  const n = (d && d.notification) || d || {};
  const tag = String(n.tag || d.tag || 'guayaba');
  return {
    title: String(n.title || '¡Vuela, Guayaba!').slice(0, 60),
    body: String(n.body || '¡Ven a volar conmigo! 💚🇵🇷').slice(0, 180),
    tag, url: gameUrl(n.navigate || n.url || d.url || './', tag)
  };
}
function gameUrl(raw, tag) {
  let u;
  try { u = new URL(raw, self.registration.scope); } catch (er) { u = new URL(self.registration.scope); }
  if (u.origin !== location.origin || !u.pathname.startsWith(scopePath)) u = new URL(self.registration.scope);
  u.searchParams.set('from', 'push');
  if (!u.searchParams.get('tag')) u.searchParams.set('tag', tag);
  return u.href;
}

self.addEventListener('push', e => {
  const m = pushMsg(e);
  e.waitUntil(self.registration.showNotification(m.title, {
    body: m.body, icon: PUSH_ICON, badge: PUSH_BADGE, tag: m.tag, renotify: false, lang: 'es', data: { url: m.url }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || gameUrl('./', e.notification.tag || 'guayaba');
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = list.find(c => new URL(c.url).pathname.startsWith(scopePath));
    if (open) {                                   // the game is already open: bring it up, never reload a run in progress
      try { await open.focus(); } catch (er) {}
      try { open.postMessage({ type: 'push-open', tag: e.notification.tag || '' }); } catch (er) {}
      return;
    }
    if (self.clients.openWindow) await self.clients.openWindow(url);   // ?from=push&tag=… lets the game count the open
  })());
});

// the browser replaced the subscription (rare): subscribe again and tell Supabase, so the player keeps getting avisos
self.addEventListener('pushsubscriptionchange', e => {
  const old = e.oldSubscription, opts = old && old.options;
  e.waitUntil((e.newSubscription ? Promise.resolve(e.newSubscription)
    : opts && opts.applicationServerKey ? self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: opts.applicationServerKey })
    : Promise.resolve(null)).then(sub => {
      if (!sub) return;
      const j = sub.toJSON();
      return fetch(SB_URL + '/rest/v1/rpc/push_subscribe', {
        method: 'POST', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, old_endpoint: old ? old.endpoint : null, created_at: new Date().toISOString() } })
      });
    }).catch(() => {}));
});
