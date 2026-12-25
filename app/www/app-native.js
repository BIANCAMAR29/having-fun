/* ¡Vuela, Guayaba! native bridge (iOS app only).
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
 * Native features: haptics, the iOS share sheet for the game's share cards,
 * an optional daily reto reminder (local notification), status bar style,
 * and Game Center (only when the GameCenter plugin from extras/ is installed).
 */
(function () {
  'use strict';
  var C = window.Capacitor;
  if (!C || typeof C.isNativePlatform !== 'function' || !C.isNativePlatform()) return;
  var P = C.Plugins || {};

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
          list.push({ id: REM_BASE + d, title: '¡Vuela, Guayaba!', body: body,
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

  // ── share: the game's share buttons use the Web Share API; in the app they open the iOS share sheet ──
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

  // ── settings sheet (opened from a ⚙️ button on the start and game-over card) ──
  var HOURS = [8, 12, 15, 18, 20];
  function hl(h) { return (h % 12 || 12) + (h < 12 ? ' am' : ' pm'); }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var a in attrs || {}) { if (a === 'text') e.textContent = attrs[a]; else e.setAttribute(a, attrs[a]); }
    (kids || []).forEach(function (k) { e.appendChild(k); });
    return e;
  }
  function buildUI() {
    var row = document.getElementById('of');
    if (!row || document.getElementById('vgset')) return;
    var css = document.createElement('style');
    css.textContent =
      // the web page's "Estamos haciendo updates" strip reads like an unfinished app to App Review
      '#upd{display:none!important}' +
      '#vgset{font:700 .85em Fredoka,sans-serif;color:#0c3b2c;background:#bfe8cf;border:0;border-radius:999px;padding:0 .9em;min-height:2.5em;cursor:pointer;pointer-events:auto}' +
      '#vgs .vgr{display:flex;align-items:center;justify-content:space-between;gap:.8em;padding:.7em 0;border-top:1px solid #ffffff1f}' +
      '#vgs .vgr:first-of-type{border-top:0}#vgs .vgr span{font-size:1em;line-height:1.25}#vgs .vgr small{display:block;opacity:.7;font-size:.8em}' +
      '#vgs .vgt{flex:none;width:3.2em;height:1.9em;border-radius:999px;border:0;background:#ffffff2e;position:relative;cursor:pointer}' +
      '#vgs .vgt::after{content:"";position:absolute;top:.2em;left:.2em;width:1.5em;height:1.5em;border-radius:50%;background:#fff6e0;transition:left .15s}' +
      '#vgs .vgt[aria-pressed=true]{background:#2f9e44}#vgs .vgt[aria-pressed=true]::after{left:1.5em}' +
      '#vgs .vgh{display:flex;flex-wrap:wrap;gap:.4em;padding:0 0 .6em}#vgs .vgh[hidden]{display:none}' +
      '#vgs .vgh button{font:600 .9em Fredoka,sans-serif;color:var(--ink);background:#ffffff14;border:0;border-radius:999px;padding:.35em .8em;cursor:pointer}' +
      '#vgs .vgh button[aria-pressed=true]{background:var(--sun);color:#0c3b2c}' +
      '#vgs .vgn{font-size:.8em;color:#ffd0a0;margin:.1em 0 .4em}#vgs .vgn:empty{display:none}' +
      '#vgs .vgv{font-size:.72em;opacity:.55;margin:.9em 0 0;text-align:center}' +
      '#vgs .vgb{font:700 .95em Fredoka,sans-serif;color:#0c3b2c;background:var(--sun);border:0;border-radius:999px;padding:.5em 1em;margin-top:.4em;cursor:pointer}';
    document.head.appendChild(css);

    var btn = el('button', { id: 'vgset', type: 'button', 'aria-label': 'Ajustes de la app', text: '⚙️ Ajustes' });
    var alb = document.getElementById('albb');
    if (alb && alb.parentNode === row) row.insertBefore(btn, alb.nextSibling); else row.appendChild(btn);

    function toggle(label, sub, on, fn) {
      var t = el('button', { type: 'button', 'class': 'vgt', 'aria-pressed': String(!!on), 'aria-label': label });
      t.addEventListener('click', function () { fn(t.getAttribute('aria-pressed') !== 'true', t); });
      var lab = el('span', { text: label }); if (sub) lab.appendChild(el('small', { text: sub }));
      return { row: el('div', { 'class': 'vgr' }, [lab, t]), t: t };
    }
    function setT(t, on) { t.setAttribute('aria-pressed', String(!!on)); }

    var note = el('p', { 'class': 'vgn' });
    var hap = toggle('📳 Vibración', 'Al chocar, cada 10 puntos y con medallas', S.hap, function (on, t) { S.hap = on; save(); setT(t, on); if (on) buzz('win'); });
    var fh = toggle('🪶 Vibrar al aletear', 'Un toquecito suave en cada tap', S.flapHap, function (on, t) { S.flapHap = on; save(); setT(t, on); if (on) buzz('flap'); });
    var hours = el('div', { 'class': 'vgh', role: 'group', 'aria-label': 'Hora del recordatorio' });
    HOURS.forEach(function (h) {
      var b = el('button', { type: 'button', 'aria-pressed': String(S.remH === h), text: hl(h) });
      b.addEventListener('click', function () { S.remH = h; save(); [].forEach.call(hours.children, function (c) { c.setAttribute('aria-pressed', String(c === b)); }); remSchedule(); });
      hours.appendChild(b);
    });
    hours.hidden = !S.rem;
    var rem = toggle('🔔 Recordatorio del reto', 'Un aviso al día si todavía no has hecho el reto', S.rem, function (on, t) {
      note.textContent = '';
      if (!on) { S.rem = false; save(); setT(t, false); hours.hidden = true; remSchedule(); return; }
      remTurnOn().then(function (ok) {
        setT(t, ok); hours.hidden = !ok;
        if (!ok) note.textContent = 'Las notificaciones de Guayaba están apagadas. Puedes prenderlas en Ajustes del iPhone, Notificaciones, Guayaba.';
      });
    });
    var kids = [el('button', { 'class': 'shx', type: 'button', 'aria-label': 'Cerrar', text: '✕' }), el('h3', { id: 'vgst', text: '⚙️ Ajustes' }),
      hap.row, fh.row, rem.row, hours, note];
    // which copy of the game is running (src/loader.js): helps check that live updates arrive
    var bi = window.__vgBoot;
    if (bi && bi.src) {
      var when = bi.at ? new Date(bi.at).toLocaleDateString('es-PR', { day: 'numeric', month: 'short' }) : '';
      kids.push(el('p', { 'class': 'vgv', text: bi.src === 'live' ? 'Juego al día (en vivo)' : bi.src === 'saved' ? 'Juego guardado' + (when ? ' del ' + when : '') : 'Juego que vino con la app' }));
    }
    if (gcOn()) {
      var gc = el('button', { type: 'button', 'class': 'vgb', text: '🏆 Game Center' });
      gc.addEventListener('click', function () {
        (gcReady ? Promise.resolve(true) : gcSignIn()).then(function (ok) { if (ok) call('GameCenter', 'showLeaderboard', { leaderboardId: GC_LEADERBOARD }); });
      });
      kids.push(gc);
    }
    var card = el('div', { 'class': 'shc', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'vgst' }, kids);
    var sheet = el('div', { id: 'vgs', 'class': 'sht' }, [card]);
    sheet.hidden = true;
    document.body.appendChild(sheet);
    function close() { sheet.hidden = true; }
    card.querySelector('.shx').addEventListener('click', close);
    sheet.addEventListener('click', function (e) { if (e.target === sheet) close(); });
    btn.addEventListener('click', function (e) { e.stopPropagation(); note.textContent = ''; sheet.hidden = false; btn.blur(); });
  }

  // ── start ──
  function start() {
    try { buildUI(); } catch (e) { log('ui', e); }
    call('StatusBar', 'setStyle', { style: 'DARK' });
    remSchedule();
    gcSignIn();
    if (has('App', 'addListener')) {
      try { P.App.addListener('appStateChange', function (s) { if (s && s.isActive === false) remSchedule(); else if (s && s.isActive) { remSchedule(); } }); } catch (e) {}
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
