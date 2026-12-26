/* ¡Vuela, Guayaba! native bridge (iOS and Android app).
 *
 * Loaded after the game by src/loader.js (www/loader.js), which writes the game
 * into the page. It does nothing unless the page runs
 * inside the Capacitor app (window.Capacitor.isNativePlatform() is true), so the
 * same file is harmless in a browser.
 *
 * The game talks to it through one hook the game itself calls at a few spots
 * (one guarded line each, see src/hooks.mjs; a no-op on the web):
 *   window.__vgN(event, data)
 * events: 'flap' {st}, 'pass' {score}, 'over' {score,best,nb,mode,place},
 *         'banner' {s}, 'medal' {id}
 *
 * Native features: haptics, the system share sheet for the game's share cards,
 * an optional daily reto reminder (local notification), status bar style,
 * the Android back button, and Game Center (iOS only, when the GameCenter plugin
 * from extras/ is installed).
 */
(function () {
  'use strict';
  var C = window.Capacitor;
  if (!C || typeof C.isNativePlatform !== 'function' || !C.isNativePlatform()) return;
  var P = C.Plugins || {};
  var ANDROID = false;
  try { ANDROID = typeof C.getPlatform === 'function' && C.getPlatform() === 'android'; } catch (e) {}
  // the phone's name in the settings group and in the notifications hint
  var DEVICE = ANDROID ? ['el teléfono', 'this phone'] : ['el iPhone', 'this iPhone'];

  // Game Center flag. Even when true, nothing happens until the GameCenter plugin
  // from extras/gamecenter is added in Xcode (see GAME_CENTER.md), so the app
  // builds and runs the same with or without it. Set to false to switch it off.
  var GAME_CENTER = true;
  var GC_LEADERBOARD = 'vg_best';
  var GC_ACH_PREFIX = 'vg_medal_';

  function log() { try { console.log.apply(console, ['[vg]'].concat([].slice.call(arguments))); } catch (e) {} }
  function has(n, m) { return !!(P[n] && (!m || typeof P[n][m] === 'function')); }
  function call(n, m, a) {
    if (!has(n, m)) return Promise.resolve(undefined);
    try { return Promise.resolve(P[n][m](a || {})).catch(function (e) { log(n + '.' + m + ' failed', e && e.message || e); }); }
    catch (e) { log(n + '.' + m + ' threw', e && e.message || e); return Promise.resolve(undefined); }
  }

  // ── settings ──
  var KEY = 'guayabaApp';
  var S = { hap: true, flapHap: false, rem: false, remH: 18, gc: true };
  try { var v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v) for (var k in S) if (k in v) S[k] = v[k]; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  // ── haptics ──
  var lastBuzz = 0;
  function buzz(kind) {
    if (!S.hap) return;
    var now = Date.now();
    if (now - lastBuzz < 60 && kind !== 'win') return;
    lastBuzz = now;
    if (kind === 'flap') call('Haptics', 'impact', { style: 'LIGHT' });
    else if (kind === 'mil') call('Haptics', 'impact', { style: 'MEDIUM' });
    else if (kind === 'crash') call('Haptics', 'impact', { style: 'HEAVY' });
    else if (kind === 'win') call('Haptics', 'notification', { type: 'SUCCESS' });
    else if (kind === 'treat') call('Haptics', 'impact', { style: 'MEDIUM' });
  }

  // ── Game Center (optional plugin) ──
  var gcOn = function () { return GAME_CENTER && S.gc && has('GameCenter'); };
  var gcReady = false;
  function gcSignIn() {
    if (!gcOn()) return Promise.resolve(false);
    return call('GameCenter', 'signIn').then(function (r) {
      gcReady = !!(r && r.authenticated);
      if (gcReady) gcSyncMedals();
      return gcReady;
    });
  }
  function gcSyncMedals() {
    try { var med = (JSON.parse(localStorage.getItem('cotorraProg') || '{}').med) || {}; for (var id in med) if (med[id]) gcMedal(id); } catch (e) {}
  }
  function gcMedal(id) { if (gcOn() && gcReady) call('GameCenter', 'reportAchievement', { achievementId: GC_ACH_PREFIX + id, percent: 100 }); }
  function gcScore(n) { if (gcOn() && gcReady && n > 0) call('GameCenter', 'submitScore', { leaderboardId: GC_LEADERBOARD, score: n }); }

  // ── daily reto reminder (local notifications) ──
  var REM_BASE = 7100, REM_DAYS = 7;
  var LINES = [
    '🦜 Guayaba te está esperando. ¡El reto del día ya salió!',
    '🔥 ¿Hoy sí? Haz el reto del día y cuida tu racha.',
    '🌴 Un tapcito pa\' volar. El reto de hoy te espera.',
    '☕ Café, tap y pa\'lante. ¡El reto del día está listo!',
    '🐸 El coquí dice que hoy te toca. ¡Vamos a volar!'
  ];
  function prDay(o) { return new Date(Date.now() - 4 * 3600e3 + (o || 0) * 864e5).toISOString().slice(0, 10); }
  function prog() { try { return JSON.parse(localStorage.getItem('cotorraProg') || '{}') || {}; } catch (e) { return {}; } }
  function remCancel() {
    var ids = []; for (var i = 0; i < REM_DAYS; i++) ids.push({ id: REM_BASE + i });
    return call('LocalNotifications', 'cancel', { notifications: ids });
  }
  var remBusy = null;
  function remSchedule() {
    if (!has('LocalNotifications')) return Promise.resolve();
    if (remBusy) return remBusy;
    remBusy = remCancel().then(function () {
      if (!S.rem) return;
      return call('LocalNotifications', 'checkPermissions').then(function (p) {
        if (!p || p.display !== 'granted') return;
        var pg = prog(), st = pg.streak || {}, reto = pg.reto || {};
        var doneToday = reto.day === prDay() && reto.done;
        var streak = (st.last === prDay() || st.last === prDay(-1)) ? (st.n || 0) : 0;
        var now = new Date(), list = [];
        for (var d = 0; d < REM_DAYS; d++) {
          var t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, S.remH, 0, 0);
          if (t <= now) continue;
          if (d === 0 && doneToday) continue;
          var body = (d === 0 && streak > 0)
            ? '🔥 Llevas ' + streak + (streak === 1 ? ' día' : ' días') + ' de racha. ¡Haz el reto de hoy pa\' no perderla!'
            : LINES[(t.getDate() + d) % LINES.length];
          // isExactNotification false: on Android an exact alarm would send people to the «Alarms & reminders»
          // settings screen (and Google Play limits that permission). A reminder a few minutes late is fine. iOS ignores it.
          list.push({ id: REM_BASE + d, title: '¡Vuela, Guayaba!', body: body, isExactNotification: false,
            schedule: { on: { year: t.getFullYear(), month: t.getMonth() + 1, day: t.getDate(), hour: S.remH, minute: 0 }, allowWhileIdle: true } });
        }
        if (list.length) return call('LocalNotifications', 'schedule', { notifications: list });
      });
    }).then(function () { remBusy = null; }, function () { remBusy = null; });
    return remBusy;
  }
  function remTurnOn() {
    return call('LocalNotifications', 'requestPermissions').then(function (p) {
      if (p && p.display === 'granted') { S.rem = true; save(); remSchedule(); return true; }
      S.rem = false; save(); return false;
    });
  }

  // ── share: the game's share buttons use the Web Share API; in the app they open the system share sheet ──
  function fileToB64(f) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(String(r.result).replace(/^data:[^,]*,/, '')); };
      r.onerror = function () { rej(r.error); };
      r.readAsDataURL(f);
    });
  }
  function abortErr() { try { return new DOMException('Share canceled', 'AbortError'); } catch (e) { var x = new Error('Share canceled'); x.name = 'AbortError'; return x; } }
  if (has('Share', 'share')) {
    var nativeShare = function (d) {
      d = d || {};
      var files = [].slice.call(d.files || []);
      var getUris = (files.length && has('Filesystem', 'writeFile'))
        ? Promise.all(files.map(function (f, i) {
            return fileToB64(f).then(function (b64) {
              return P.Filesystem.writeFile({ path: 'share/' + (f.name || ('guayaba-' + i + '.png')), data: b64, directory: 'CACHE', recursive: true });
            }).then(function (r) { return r && r.uri; });
          })).then(function (u) { return u.filter(Boolean); })
        : Promise.resolve([]);
      return getUris.then(function (uris) {
        var o = { title: d.title || '¡Vuela, Guayaba!', dialogTitle: 'Compartir' };
        if (d.text) o.text = d.text;
        if (d.url && !uris.length) o.url = d.url;
        if (uris.length) o.files = uris;
        return P.Share.share(o);
      }).then(function () { buzz('treat'); }, function (e) {
        var m = String(e && (e.message || e.errorMessage || e) || '');
        if (/cancel/i.test(m)) throw abortErr();
        log('share failed', m);
        throw e;
      });
    };
    try {
      Object.defineProperty(navigator, 'share', { configurable: true, writable: true, value: nativeShare });
      Object.defineProperty(navigator, 'canShare', { configurable: true, writable: true, value: function () { return true; } });
    } catch (e) { log('could not install native share', e); }
  }

  // ── links: the webview never leaves the game for another site ──
  // A target=_blank link or window.open does nothing in the app's webview, and a relative link would point at
  // capacitor://localhost (iOS) or https://localhost (Android). «Pide tu pueblo» opens the copy bundled in www/
  // (build.mjs); every other web link goes to the browser (Browser plugin if it is ever added, else a top-level
  // navigation, which Capacitor hands to Safari on iOS and to the default browser on Android).
  var PAGES = 'https://biancamar29.github.io/having-fun/cotorra/';
  function route(href) {
    var u; try { u = new URL(href, PAGES); } catch (e) { return false; }
    if (/^capacitor:|^file:/.test(u.protocol) || u.hostname === 'localhost') { u = new URL(u.pathname.replace(/^.*\//, ''), PAGES); }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') { if (u.protocol === 'mailto:' || u.protocol === 'tel:') { location.href = u.href; return true; } return false; }
    if (/(^|\/)pedidos\.html$/.test(u.pathname) && /github\.io$/.test(u.hostname)) { location.href = 'pedidos.html'; return true; }
    if (has('Browser', 'open')) call('Browser', 'open', { url: u.href }); else location.href = u.href;
    return true;
  }
  window.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented) return;
    var h = a.getAttribute('href') || '';
    if (!h || h.charAt(0) === '#' || /^(javascript|data|blob):/i.test(h) || a.hasAttribute('download')) return;
    if (route(h)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  var openWeb = window.open;
  window.open = function (url, target, feat) {
    if (url && route(String(url))) return { closed: false, close: function () {}, focus: function () {}, opener: null };
    return openWeb ? openWeb.apply(window, arguments) : null;
  };

  // ── events from the game ──
  var mil = 0;
  window.__vgN = function (ev, d) {
    d = d || {};
    if (ev === 'flap') {
      if (d.st === 'ready' || d.st === 'over') mil = 0;
      if (S.flapHap) buzz('flap');
    } else if (ev === 'pass') {
      var m = Math.floor((d.score || 0) / 10);
      if (m > mil) { mil = m; buzz('mil'); }
    } else if (ev === 'over') {
      mil = 0;
      buzz('crash');
      if (d.nb && d.score > 0) setTimeout(function () { buzz('win'); }, 380);
      gcScore(d.score || 0);
    } else if (ev === 'banner') {
      var s = String(d.s || '');
      if (/¡Medalla!|¡Outfit nuevo!|Reto del día cumplido/.test(s)) buzz('win'); else buzz('treat');
      if (/Reto del día cumplido/.test(s)) setTimeout(remSchedule, 500);
    } else if (ev === 'medal') {
      gcMedal(d.id);
    }
  };

  // ── app settings: a group «En el iPhone» («En el teléfono» on Android) at the end of the game's own Ajustes sheet (#ch_ps, opened by the header gear) ──
  var HOURS = [8, 12, 15, 18, 20];
  function hl(h) { return (h % 12 || 12) + (h < 12 ? ' am' : ' pm'); }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var a in attrs || {}) { if (a === 'text') e.textContent = attrs[a]; else e.setAttribute(a, attrs[a]); }
    (kids || []).forEach(function (k) { e.appendChild(k); });
    return e;
  }
  var CSS =
    // the web page's "Estamos haciendo updates" strip reads like an unfinished app to App Review
    '#upd{display:none!important}' +
    // the header sits a little lower under the notch / Dynamic Island (the web keeps its own 6 px)
    'html.g-app.g-fill body header{padding-top:calc(env(safe-area-inset-top) + 12px)!important}' +
    // the group uses the game's own .sf_box / .sf_row look; only the switch, the hour chips and the small lines are new
    '#vgs .vgt{flex:none;width:3.1em;height:1.85em;border-radius:999px;border:0;padding:0;background:var(--p-tile,#3a2952);position:relative;cursor:pointer;transition:background-color .18s}' +
    '#vgs .vgt::after{content:"";position:absolute;top:.2em;left:.2em;width:1.45em;height:1.45em;border-radius:50%;background:var(--p-text,#fff3e6);box-shadow:0 1px 3px #0005;transition:left .18s cubic-bezier(.3,1.4,.5,1)}' +
    '#vgs .vgt[aria-pressed=true]{background:var(--p-sel,#3fcfc4)}#vgs .vgt[aria-pressed=true]::after{left:1.45em;background:#fff}' +
    '#vgs .vgh{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin:.15em 0 .5em}#vgs .vgh[hidden]{display:none}' +
    '#vgs .vgh button{font:600 .88em Fredoka,sans-serif;white-space:nowrap;color:#fff3e6!important;background:#3a2952;border:0;border-radius:999px;padding:0 .2em;min-height:44px;cursor:pointer;transition:background-color .15s,scale .12s}' +
    '#vgs .vgh button[aria-pressed=true]{background:#3fcfc4;color:#0b2b33!important}#vgs .vgh button:active{scale:.94}' +
    '#vgs .vgt::before{content:"";position:absolute;inset:-8px -6px}' +
    '#vgs .vgn{margin:.1em 0 .4em;font-size:.8em;color:var(--p-accentText,#ffb08f)!important}#vgs .vgn:empty{display:none}' +
    '#vgs .vgb{flex:none;font:600 .85em Fredoka,sans-serif;color:var(--p-text,#fff3e6);background:var(--p-tile,#3a2952);border:0;border-radius:999px;padding:.35em .9em;min-height:2.2em;cursor:pointer}' +
    '#vgs .vgv{margin:.7em 0 0;font-size:.75em;text-align:center;color:var(--p-muted,#d6c2cf)!important;opacity:.8}' +
    '@media (prefers-reduced-motion:reduce){#vgs .vgt,#vgs .vgt::after{transition:none}}';
  var box = null, note = null, tx = [];
  function isEn() { try { return typeof window.gLang === 'function' && window.gLang() === 'en'; } catch (e) { return false; } }
  // a text in both languages: [es, en]. Painted now and again when the game's language changes
  function T(node, es, en, attr) { tx.push([node, es, en, attr]); paintOne(tx[tx.length - 1]); return node; }
  function paintOne(t) { var v = isEn() ? t[2] : t[1]; if (t[3]) t[0].setAttribute(t[3], v); else if (t[0].textContent !== v) t[0].textContent = v; }
  function paintLang() { tx.forEach(paintOne); }
  var NOTE_OFF = ANDROID
    ? ['Las notificaciones de Guayaba están apagadas. Puedes prenderlas en Ajustes del teléfono, Notificaciones, ¡Vuela, Guayaba!',
      "Guayaba's notifications are off. You can turn them on in your phone's Settings, Notifications, ¡Vuela, Guayaba!"]
    : ['Las notificaciones de Guayaba están apagadas. Puedes prenderlas en Ajustes del iPhone, Notificaciones, Guayaba.',
      "Guayaba's notifications are off. You can turn them on in iPhone Settings, Notifications, Guayaba."];
  function buildBox() {
    // label / sub: [es, en]
    function row(label, sub, ctl) {
      var lab = el('span', {}, [T(el('b'), label[0], label[1])]); if (sub) lab.appendChild(T(el('small'), sub[0], sub[1]));
      return el('div', { 'class': 'sf_row' }, [lab, ctl]);
    }
    function toggle(label, sub, on, fn) {
      var t = el('button', { type: 'button', 'class': 'vgt', 'aria-pressed': String(!!on) });
      T(t, label[0], label[1], 'aria-label');
      t.addEventListener('click', function () { fn(t.getAttribute('aria-pressed') !== 'true', t); });
      return { row: row(label, sub, t), t: t };
    }
    function setT(t, on) { t.setAttribute('aria-pressed', String(!!on)); }
    note = el('p', { 'class': 'vgn' });
    var hap = toggle(['Vibración', 'Vibration'], ['Al chocar, cada 10 puntos y con medallas', 'When you crash, every 10 points and with medals'], S.hap, function (on, t) { S.hap = on; save(); setT(t, on); if (on) buzz('win'); });
    var fh = toggle(['Vibrar al aletear', 'Vibrate on each flap'], ['Un toquecito suave en cada tap', 'A soft tap every time you flap'], S.flapHap, function (on, t) { S.flapHap = on; save(); setT(t, on); if (on) buzz('flap'); });
    var hours = T(el('div', { 'class': 'vgh', role: 'group' }), 'Hora del recordatorio', 'Reminder time', 'aria-label');
    HOURS.forEach(function (h) {
      var b = el('button', { type: 'button', 'aria-pressed': String(S.remH === h), text: hl(h) });
      b.addEventListener('click', function () { S.remH = h; save(); [].forEach.call(hours.children, function (c) { c.setAttribute('aria-pressed', String(c === b)); }); remSchedule(); });
      hours.appendChild(b);
    });
    hours.hidden = !S.rem;
    var rem = toggle(['Recordatorio del reto', 'Daily challenge reminder'], ['Un aviso al día si todavía no has hecho el reto', "One reminder a day if you haven't done the challenge yet"], S.rem, function (on, t) {
      note.textContent = '';
      if (!on) { S.rem = false; save(); setT(t, false); hours.hidden = true; remSchedule(); return; }
      remTurnOn().then(function (ok) {
        setT(t, ok); hours.hidden = !ok;
        if (!ok) note.textContent = NOTE_OFF[isEn() ? 1 : 0];
      });
    });
    var kids = [T(el('h4'), 'En ' + DEVICE[0], 'On ' + DEVICE[1]), hap.row, fh.row, rem.row, hours, note];
    if (gcOn()) {
      var gc = T(el('button', { type: 'button', 'class': 'vgb' }), 'Abrir', 'Open');
      gc.addEventListener('click', function () {
        (gcReady ? Promise.resolve(true) : gcSignIn()).then(function (ok) { if (ok) call('GameCenter', 'showLeaderboard', { leaderboardId: GC_LEADERBOARD }); });
      });
      kids.push(row(['Game Center', 'Game Center'], ['Tu récord y tus medallas en el iPhone', 'Your best score and medals on your iPhone'], gc));
    }
    // which copy of the game is running (src/loader.js): helps check that live updates arrive
    var bi = window.__vgBoot;
    if (bi && bi.src) {
      var when = bi.at ? new Date(bi.at).toLocaleDateString('es-PR', { day: 'numeric', month: 'short' }) : '';
      kids.push(T(el('p', { 'class': 'vgv' }), bi.src === 'live' ? 'Juego al día (en vivo)' : bi.src === 'saved' ? 'Juego guardado' + (when ? ' del ' + when : '') : 'Juego que vino con la app',
        bi.src === 'live' ? 'Game up to date (live)' : bi.src === 'saved' ? 'Saved game' + (when ? ' from ' + when : '') : 'Game that came with the app'));
    }
    // .sf_box: the same group look as the game's «Ajustes» block (top rule, small heading); stopPropagation like it, so taps never reach the game
    // gi-keep: the game's ES / EN / Spanglish translator skips this group (it has its own two languages, above)
    var b = el('div', { id: 'vgs', 'class': 'sf_box gi-keep', translate: 'no' }, kids);
    b.addEventListener('click', function (e) { e.stopPropagation(); });
    return b;
  }
  // the sheet's body (the game moves its name box and the Ajustes block in and out of it): keep the group last
  function mount(sheet) {
    var body = sheet.querySelector('.shc') && sheet.querySelector('.shc').lastElementChild;
    if (!body) return false;
    box = buildBox(); body.appendChild(box);
    new MutationObserver(function () { if (box.parentNode !== body || body.lastElementChild !== box) body.appendChild(box); }).observe(body, { childList: true });
    new MutationObserver(function () { if (!sheet.hidden) note.textContent = ''; }).observe(sheet, { attributes: true, attributeFilter: ['hidden'] });
    new MutationObserver(paintLang).observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang'] });
    return true;
  }
  function buildUI() {
    if (document.getElementById('vgs')) return;
    var css = document.createElement('style'); css.id = 'vgcss'; css.textContent = CSS; document.head.appendChild(css);
    var sheet = document.getElementById('ch_ps');
    if (sheet && mount(sheet)) return;
    // the game writes its DOM in (src/loader.js): wait for the Ajustes sheet if it is not there yet
    var mo = new MutationObserver(function () { var s = document.getElementById('ch_ps'); if (s && mount(s)) mo.disconnect(); });
    mo.observe(document.body || document.documentElement, { childList: true, subtree: true });
    setTimeout(function () { mo.disconnect(); }, 20000);
  }

  // ── Android back button: close what is open on top of the game (a sheet, the album, a celebration),
  // one at a time; with nothing open, send the app to the background like Home does (never kill it, so a
  // run, the music and the saved progress stay where they were). The game closes all of those on
  // Escape already, so back is an Escape key; if nothing closed, its close button is tapped instead.
  function layers() {
    var out = [];
    [].forEach.call(document.querySelectorAll('.sht,#alb,[role=dialog],[aria-modal=true]'), function (e) {
      if (!e.hidden && !(e.parentElement && e.parentElement.closest('[hidden]')) && e.getClientRects().length) out.push(e);
    });
    // celebrations (¡Récord nuevo!, retos, medalla) are body children shown with class «on»
    if (document.body) [].forEach.call(document.body.children, function (e) { if (e.classList.contains('on')) out.push(e); });
    return out;
  }
  function same(a, b) { if (a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
  function onBack() {
    var before = layers();
    if (before.length) {
      var t = document.activeElement && document.activeElement !== document.body ? document.activeElement : document;
      try { t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true })); } catch (e) {}
      if (!same(before, layers())) return;
      var top = before[before.length - 1], x = top.querySelector('.shx,#albx,[aria-label=Cerrar],[aria-label=Close]');
      if (x) { x.click(); if (!same(before, layers())) return; }
    }
    call('App', 'minimizeApp');
  }

  // ── start ──
  function start() {
    try { buildUI(); } catch (e) { log('ui', e); }
    call('StatusBar', 'setStyle', { style: 'DARK' });
    remSchedule();
    gcSignIn();
    if (has('App', 'addListener')) {
      try { P.App.addListener('appStateChange', function (s) { if (s && s.isActive === false) remSchedule(); else if (s && s.isActive) { remSchedule(); } }); } catch (e) {}
      if (ANDROID) try { P.App.addListener('backButton', onBack); } catch (e) {}
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
