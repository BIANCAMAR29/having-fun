/* ¡Vuela, Guayaba! app loader (www/loader.js, loaded by www/index.html).
 *
 * Every time the app opens it tries to boot the newest game from GitHub Pages, so game
 * changes reach the phone without a new app build. The page stays on the app's own origin
 * (capacitor://localhost on iOS, https://localhost on Android):
 * the game is written into this same document (document.open/write), so localStorage,
 * the native plugins and app-native.js work exactly as with the bundled copy.
 *
 * Order:  1. live game (GitHub Pages), if it arrives within WAIT ms and passes check()
 *         2. last good live copy saved on the phone (IndexedDB), from this same app build
 *         3. the copy bundled in the app (www/game.html)
 * If the live copy arrives late it is saved for the next launch (never swapped mid-game).
 * A copy that fails check() is never booted. A copy that throws on start is remembered as
 * bad and skipped from then on (the app reloads once into the previous copy).
 * See LIVE_UPDATES.md.
 */
(function () {
  'use strict';
  var REMOTE = 'https://biancamar29.github.io/having-fun/cotorra/index.html';
  var API = 1;                 // hook contract app-native.js understands (src/hooks.mjs)
  var WAIT = 2500;             // ms the launch waits for the live game
  var BUILD = '__VG_BUILD__';  // bundled game sha, set by build.mjs; a new app build drops old saved copies
  var HOOKS = ['over', 'pass', 'banner', 'medal', 'flap'];
  var MIN = 1000000;

  // ── check: '' when the html is a complete, compatible game, else the reason ──
  function check(html, opts) {
    if (typeof html !== 'string') return 'not text';
    if (html.length < MIN) return 'too small (' + html.length + ' bytes)';
    if (!/^\s*<!doctype html>/i.test(html)) return 'no doctype';
    if (!/<\/html>\s*$/i.test(html)) return 'cut off (no </html> at the end)';
    if (html.lastIndexOf('</body>') < 0) return 'no </body>';
    if (html.indexOf('function flap(){') < 0) return 'not the game (no flap)';
    var m = html.match(/<meta name="vg-app-api" content="(\d+)">/);
    if (!m) return 'no vg-app-api meta (app updates switched off)';
    if (+m[1] < 1 || +m[1] > API) return 'vg-app-api ' + m[1] + ' (this app understands ' + API + ')';
    for (var i = 0; i < HOOKS.length; i++) {
      var n = html.split("window.__vgN&&window.__vgN('" + HOOKS[i] + "',").length - 1;
      if (n !== 1) return 'hook ' + HOOKS[i] + ' found ' + n + ' times';
    }
    if (opts && opts.quick) return '';
    // every classic inline script must compile (catches a half-saved or broken file)
    var re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi, s, k = 0;
    while ((s = re.exec(html))) {
      k++;
      if (/\bsrc\s*=/i.test(s[1])) continue;
      var t = s[1].match(/\btype\s*=\s*["']?([^"'\s>]+)/i);
      if (t && !/^(text|application)\/(java|ecma)script$/i.test(t[1])) continue;
      try { new Function(s[2]); } catch (e) { return 'script ' + k + ' does not compile: ' + (e && e.message); }
    }
    return '';
  }

  // ── fixup: what the app adds to the game before booting it (same for live and bundled) ──
  function fixup(html) {
    // bundled Fredoka instead of Google Fonts (works offline, no font flash)
    html = html.replace(/<link rel="preconnect" href="https:\/\/fonts\.(googleapis|gstatic)\.com"[^>]*>\n?/g, '');
    html = html.replace(/<link href="https:\/\/fonts\.googleapis\.com\/css2\?[^"]*family=Fredoka[^"]*" rel="stylesheet">/, '<link rel="stylesheet" href="fonts/fredoka.css">');
    // native bridge, from the app (relative to capacitor://localhost/ or https://localhost/)
    var i = html.lastIndexOf('</body>');
    return html.slice(0, i) + '<script src="app-native.js"></script>\n' + html.slice(i);
  }

  function fnv(html) { // FNV-1a over the whole text, plus length (slow fallback, ~0.5 s)
    var h = 0x811c9dc5;
    for (var i = 0; i < html.length; i++) { h ^= html.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return html.length + '-' + (h >>> 0).toString(36);
  }
  function sig(html) { // Promise of a short fingerprint of the text (SHA-256 when the WebView has it, a few ms)
    try {
      if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
        return crypto.subtle.digest('SHA-256', new TextEncoder().encode(html)).then(function (b) {
          var a = new Uint8Array(b), s = '';
          for (var i = 0; i < 12; i++) s += (a[i] < 16 ? '0' : '') + a[i].toString(16);
          return html.length + '-' + s;
        }, function () { return fnv(html); });
      }
    } catch (e) {}
    return Promise.resolve(fnv(html));
  }

  if (typeof document === 'undefined') { // node (build.mjs, tests)
    globalThis.VGL = { check: check, fixup: fixup, sig: sig, REMOTE: REMOTE, API: API, HOOKS: HOOKS };
    return;
  }

  // ── storage: one record in IndexedDB ──
  var DB = 'vgLive', ST = 'kv', KEY = 'game';
  function idb(mode, fn) {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error('no indexedDB'));
      var o = indexedDB.open(DB, 1);
      o.onupgradeneeded = function () { o.result.createObjectStore(ST); };
      o.onerror = function () { rej(o.error); };
      o.onsuccess = function () {
        var db = o.result, tx = db.transaction(ST, mode), r = fn(tx.objectStore(ST));
        tx.oncomplete = function () { db.close(); res(r && r.result); };
        tx.onerror = tx.onabort = function () { db.close(); rej(tx.error); };
      };
    });
  }
  function getSaved() {
    return idb('readonly', function (s) { return s.get(KEY); }).then(function (v) {
      return v && v.build === BUILD && typeof v.html === 'string' && !check(v.html, { quick: true }) ? v : null;
    }, function () { return null; });
  }
  function save(html, s) {
    return idb('readwrite', function (st) { st.put({ html: html, sig: s, build: BUILD, at: Date.now() }, KEY); })
      .catch(function (e) { log('save failed', e && e.message); });
  }

  // copies that crashed on start: never boot them again
  var BAD = 'vgLiveBad';
  function bad() { try { return JSON.parse(localStorage.getItem(BAD) || '[]'); } catch (e) { return []; } }
  function markBad(s) { try { var b = bad(); if (b.indexOf(s) < 0) b.push(s); localStorage.setItem(BAD, JSON.stringify(b.slice(-10))); } catch (e) {} }

  var logs = [];
  function log() { var a = [].slice.call(arguments).join(' '); logs.push(a); try { console.log('[vg-live] ' + a); } catch (e) {} }

  function getRemote(signal) {
    // no-cache: always asks GitHub, but an unchanged game comes back as a tiny 304 from the web cache
    return fetch(REMOTE, { cache: 'no-cache', credentials: 'omit', signal: signal }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    }).then(function (html) {
      return sig(html).then(function (s) {
        if (bad().indexOf(s) >= 0) throw new Error('this version crashed before');
        return { html: html, sig: s };
      });
    });
  }
  function getBundled() {
    return fetch('game.html', { cache: 'no-store' }).then(function (r) {
      if (!r.ok && r.status !== 0) throw new Error('bundled HTTP ' + r.status);
      return r.text();
    }).then(function (html) { return sig(html).then(function (s) { return { html: html, sig: s }; }); });
  }

  var booted = false;
  var pageLoaded = new Promise(function (res) {
    if (document.readyState === 'complete') res(); else window.addEventListener('load', function () { res(); });
  });
  function boot(g, src, saved, onHealthy) {
    if (booted) return; booted = true;
    window.__vgBoot = { src: src, at: saved && saved.at || null, sig: g.sig, log: logs };
    var html = fixup(g.html);
    // boot only after this tiny page has loaded, so the game gets its own load event
    pageLoaded.then(function () {
      document.open();
      // listeners go on after open(): document.open() removes every listener on window
      watch(g, src, onHealthy);
      var gotLoad = false;
      window.addEventListener('load', function () { gotLoad = true; log('game load event'); }, { once: true });
      document.write(html);
      document.close();
      // the game waits for 'load' in a few places; if a WebView skips it after document.write, send one
      setTimeout(function () { if (!gotLoad && document.readyState === 'complete') { log('sent load'); window.dispatchEvent(new Event('load')); } }, 3000);
    });
  }

  // crash guard: an error while a live/saved copy starts marks it bad and goes back one step.
  // A live copy is saved for next launches only after it started fine.
  function watch(g, src, onHealthy) {
    if (src === 'bundled') return;
    var errs = 0;
    function onErr(e) { errs++; log('error on start: ' + (e && e.message)); }
    window.addEventListener('error', onErr);
    setTimeout(function () {
      window.removeEventListener('error', onErr);
      // broken = the page is missing, or it threw AND the game is not drawing. A harmless error
      // with the game running does not count (it would block every later update for nothing).
      var c = document.getElementById('c');
      var ok = c && document.getElementById('ov') && (!errs || drawing(c));
      if (ok) { if (onHealthy) onHealthy(); return; }
      log('copy from ' + src + ' failed on start, skipping it from now on');
      markBad(g.sig);
      var n = 0; try { n = +sessionStorage.getItem('vgLiveRetry') || 0; sessionStorage.setItem('vgLiveRetry', n + 1); } catch (e) {}
      if (n < 2) location.reload();
    }, 5000);
  }

  function drawing(c) {
    try {
      var w = Math.min(64, c.width), h = Math.min(64, c.height);
      if (!w || !h) return false;
      var d = c.getContext('2d').getImageData((c.width - w) >> 1, (c.height - h) >> 1, w, h).data;
      for (var i = 3; i < d.length; i += 4) if (d[i]) return true;
      return false;
    } catch (e) { return true; } // can't tell: assume fine
  }

  // live copy that arrived too late, or a later check in the background: keep it for next launch
  function refreshLater(saved) {
    setTimeout(function () {
      getRemote().then(function (g) {
        if (saved && saved.sig === g.sig) return;
        var why = check(g.html);
        if (why) return log('live game rejected: ' + why);
        return save(g.html, g.sig).then(function () { log('new live game saved for next launch'); });
      }).catch(function (e) { log('background check failed: ' + (e && e.message)); });
    }, 4000);
  }

  function start() {
    var savedP = getSaved();
    var fallback = function (why) {
      if (booted) return;
      log('using fallback: ' + why);
      savedP.then(function (saved) {
        if (booted) return;
        if (saved && bad().indexOf(saved.sig) < 0) { boot({ html: saved.html, sig: saved.sig }, 'saved', saved); return saved; }
        return getBundled().then(function (g) { boot(g, 'bundled'); return saved; });
      }).then(function (saved) { if (lateFetch) refreshLater(saved); }, function (e) { showError(e); });
    };
    var lateFetch = false;
    if (navigator.onLine === false) { lateFetch = false; fallback('offline'); return; }
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { lateFetch = true; if (ctl) ctl.abort(); fallback('live game took over ' + WAIT + ' ms'); }, WAIT);
    getRemote(ctl && ctl.signal).then(function (g) {
      return savedP.then(function (saved) {
        if (booted) return;
        var same = saved && saved.sig === g.sig;
        var why = same ? '' : check(g.html);
        if (why) { clearTimeout(timer); fallback('live game rejected: ' + why); return; }
        clearTimeout(timer);
        boot(g, 'live', null, same ? null : function () { save(g.html, g.sig); });
      });
    }).catch(function (e) {
      if (booted) return;
      clearTimeout(timer);
      fallback('live game not available: ' + (e && e.message || e));
    });
  }

  function showError(e) {
    log('could not start: ' + (e && e.message || e));
    document.body.innerHTML = '<div style="font:600 18px -apple-system,sans-serif;color:#fff6e0;text-align:center;padding:40vh 24px 0">' +
      'Guayaba no pudo abrir. <br><br><button style="font:inherit;padding:10px 22px;border-radius:999px;border:0;background:#ffd34d;color:#0c3b2c" onclick="location.reload()">Intentar otra vez</button></div>';
  }

  start();
})();
