// Android checks for the app build (Playwright + Chromium, Pixel 7 profile = Android Chrome user agent).
//   NODE_PATH=$(npm root -g) node test/android.test.cjs [outdir]
// The page runs on https://localhost/ like Capacitor Android (www/ is served there with page.route),
// with a fake window.Capacitor whose getPlatform() is 'android'. Covers:
//   L. the live-update loader on https://localhost: bundled when offline, live when online, saved next time
//   W. Android wording: «En el teléfono», no iPhone silent-switch hint, Android notifications hint
//   N. reminders are inexact alarms (no «Alarms & reminders» screen on Android)
//   K. back button: closes the open sheet / album / celebration first, then minimizes (never exits)
//   I. control: the same page with an iPhone profile still says «En el iPhone» and shows the silent-switch hint
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), www = path.join(root, 'www');
const out = path.resolve(process.argv[2] || path.join(root, 'test', 'out'));
fs.mkdirSync(out, { recursive: true });
const ctxVm = vm.createContext({}); vm.runInContext(fs.readFileSync(path.join(root, 'src', 'loader.js'), 'utf8'), ctxVm);
const REMOTE = ctxVm.VGL.REMOTE, ORIGIN = 'https://localhost/';
const game = fs.readFileSync(path.join(www, 'game.html'), 'utf8');
const live = game.replace('<title>¡Vuela, Guayaba!</title>', '<title>¡Vuela, Guayaba! live</title>');
if (live === game) throw new Error('title anchor');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };

const STUB = (platform) => `(() => {
  const calls = window.__calls = []; window.__perm = 'granted'; window.__back = [];
  const rec = (p, m, impl) => (o) => { calls.push({ plugin: p, method: m, opts: JSON.parse(JSON.stringify(o || {})) }); return Promise.resolve(impl ? impl(o) : undefined); };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => '${platform}', Plugins: {
    Haptics: { impact: rec('Haptics', 'impact'), notification: rec('Haptics', 'notification') },
    LocalNotifications: { checkPermissions: rec('LocalNotifications', 'checkPermissions', () => ({ display: window.__perm })),
      requestPermissions: rec('LocalNotifications', 'requestPermissions', () => ({ display: window.__perm })),
      schedule: rec('LocalNotifications', 'schedule', (o) => ({ notifications: o.notifications.map(n => ({ id: n.id })) })), cancel: rec('LocalNotifications', 'cancel') },
    StatusBar: { setStyle: rec('StatusBar', 'setStyle') },
    SplashScreen: { hide: rec('SplashScreen', 'hide') },
    App: { addListener: (ev, fn) => { calls.push({ plugin: 'App', method: 'addListener', opts: { ev } }); if (ev === 'backButton') window.__back.push(fn); return Promise.resolve({ remove() {} }); },
      minimizeApp: rec('App', 'minimizeApp'), exitApp: rec('App', 'exitApp') } } };
  // what Android's back button does: the App plugin calls every backButton listener
  window.__pressBack = () => window.__back.forEach(f => f({ canGoBack: false }));
})();`;

const results = {}; let fail = 0;
const ok = (name, cond, info) => { results[name] = cond ? 'ok' : ('FAIL ' + JSON.stringify(info ?? '').slice(0, 700)); if (!cond) fail++; };

(async () => {
  const b = await chromium.launch();
  const newCtx = async (device, platform) => {
    const c = await b.newContext({ ...devices[device] });
    await c.route(u => !String(u).startsWith(ORIGIN) && String(u) !== REMOTE, r => r.abort());   // nothing else on the network
    await c.route(ORIGIN + '**', (r) => {   // Capacitor Android serves www/ on https://localhost
      let p = decodeURIComponent(new URL(r.request().url()).pathname); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(www, p); if (!f.startsWith(www) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      return r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } });
    });
    await c.addInitScript(STUB(platform)); return c;
  };
  const launch = async (c, remote) => {
    await c.unroute(REMOTE).catch(() => {});
    await c.route(REMOTE, (r) => remote === 'down' ? r.abort()
      : r.fulfill({ status: 200, body: remote, headers: { 'content-type': 'text/html; charset=utf-8', 'access-control-allow-origin': '*' } }));
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(ORIGIN);
    await p.waitForFunction(() => window.__vgBoot && document.getElementById('ov') && document.readyState === 'complete', null, { timeout: 20000 });
    await p.waitForTimeout(1500);
    return { p, errs, boot: await p.evaluate(() => ({ src: __vgBoot.src, title: document.title, url: location.href, ua: navigator.userAgent,
      bridge: !!document.querySelector('script[src="app-native.js"]') && typeof window.__vgN === 'function',
      font: document.fonts.check('700 20px Fredoka'), vgs: !!document.querySelector('#ch_ps #vgs') })) };
  };
  const calls = (p) => p.evaluate(() => window.__calls.splice(0));

  // ── L. loader on https://localhost ──
  const c = await newCtx('Pixel 7', 'android');
  let r = await launch(c, 'down');
  ok('L Android user agent', /Android/.test(r.boot.ua) && !/iPhone/.test(r.boot.ua), r.boot.ua);
  ok('L offline first launch → bundled copy on https://localhost', r.boot.src === 'bundled' && r.boot.url === ORIGIN && r.boot.bridge && r.boot.font && r.boot.vgs, r.boot);
  ok('L bundled: no page errors', !r.errs.length, r.errs); await r.p.close();
  r = await launch(c, live);
  ok('L online → live copy', r.boot.src === 'live' && /live$/.test(r.boot.title) && r.boot.bridge && r.boot.vgs, r.boot);
  ok('L live: no page errors', !r.errs.length, r.errs); await r.p.waitForTimeout(5500); await r.p.close();   // crash guard passes, copy saved
  r = await launch(c, 'down');
  ok('L offline next launch → saved live copy', r.boot.src === 'saved' && /live$/.test(r.boot.title), r.boot);
  const p = r.p, errs = r.errs;

  // ── W. Android wording ──
  let k = await calls(p);
  ok('W startup: back button listener', k.some(x => x.plugin === 'App' && x.opts.ev === 'backButton'), k);
  await p.tap('#ch_gr'); await p.waitForTimeout(400);
  const words = await p.evaluate(async () => { const o = {}; const t = () => ({ h4: document.querySelector('#vgs h4').textContent, sheet: document.getElementById('ch_ps').innerText });
    for (const l of ['es', 'en', 'sp']) { window.gSetLang(l); await new Promise(z => setTimeout(z, 80)); o[l] = t(); }
    window.gSetLang('es'); await new Promise(z => setTimeout(z, 80));
    o.silentHint = !!document.querySelector('#ch_ps .pl2_ios'); return o; });
  await p.screenshot({ path: path.join(out, 'android_settings.png') });
  ok('W group says «En el teléfono» (ES, Spanglish) / «On this phone» (EN)', words.es.h4 === 'En el teléfono' && words.sp.h4 === 'En el teléfono' && words.en.h4 === 'On this phone', words);
  ok('W no iPhone silent-switch hint', !words.silentHint && !/silencio|silent switch/i.test(words.es.sheet + words.en.sheet + words.sp.sheet), words);
  ok('W no «iPhone» anywhere in Ajustes', !/iPhone/.test(words.es.sheet + words.en.sheet + words.sp.sheet), words);

  // ── N. reminders ──
  await calls(p);
  const remT = p.locator('#vgs .vgt').nth(2);
  await remT.tap(); await p.waitForTimeout(300); k = await calls(p);
  const sch = k.find(x => x.method === 'schedule');
  ok('N reminder schedules inexact alarms', !!sch && sch.opts.notifications.length >= 6 && sch.opts.notifications.every(n => n.isExactNotification === false && n.schedule.allowWhileIdle), sch);
  await remT.tap(); await p.waitForTimeout(200); await p.evaluate(() => { window.__perm = 'denied'; });
  await remT.tap(); await p.waitForTimeout(300);
  const note = await p.evaluate(() => document.querySelector('#vgs .vgn').textContent);
  ok('N denied: Android settings hint, no iPhone', /Ajustes del teléfono/.test(note) && !/iPhone/.test(note), note);
  await p.evaluate(() => { window.__perm = 'granted'; });

  // ── K. back button ──
  const state = () => p.evaluate(() => ({ ps: document.getElementById('ch_ps').hidden, alb: document.getElementById('alb').hidden,
    sheets: [...document.querySelectorAll('.sht')].filter(s => !s.hidden).map(s => s.id) }));
  await calls(p);
  await p.evaluate(() => window.__pressBack()); await p.waitForTimeout(200);
  let s = await state(); k = await calls(p);
  ok('K back with Ajustes open → closes Ajustes, app stays', s.ps && !k.some(x => x.plugin === 'App' && /minimize|exit/.test(x.method)), { s, k });
  await p.evaluate(() => window.__pressBack()); await p.waitForTimeout(200); k = await calls(p);
  ok('K back with nothing open → minimize (never exit)', k.some(x => x.method === 'minimizeApp') && !k.some(x => x.method === 'exitApp'), k);
  await p.evaluate(() => document.getElementById('albb').click()); await p.waitForTimeout(300);
  const albOpen = !(await state()).alb;
  await p.evaluate(() => window.__pressBack()); await p.waitForTimeout(200); s = await state(); k = await calls(p);
  ok('K back with the album open → closes the album', albOpen && s.alb && !k.some(x => x.method === 'minimizeApp'), { albOpen, s, k });
  // a sheet whose Escape handler is not wired: back taps its close button instead
  await p.evaluate(() => { const sh = [...document.querySelectorAll('.sht')].find(x => x.querySelector('.shx') && x.hidden); window.__fallbackSheet = sh.id; sh.hidden = false;
    window.addEventListener('keydown', e => { if (e.key === 'Escape') e.stopImmediatePropagation(); }, { capture: true, once: true }); });
  await p.evaluate(() => window.__pressBack()); await p.waitForTimeout(200);
  const fb = await p.evaluate(() => ({ id: window.__fallbackSheet, hidden: document.getElementById(window.__fallbackSheet).hidden })); k = await calls(p);
  ok('K back falls back to the sheet\'s close button', fb.hidden && !k.some(x => x.method === 'minimizeApp'), { fb, k });
  // celebration (retos del día) on top of the game over card
  const cel = await p.evaluate(() => { try { window.gCg.test('retos'); } catch (e) { return 'no gCg: ' + e.message; } return 'ok'; });
  await p.waitForTimeout(900);
  const celOpen = await p.evaluate(() => window.gCg && window.gCg.open && window.gCg.open());
  await p.evaluate(() => window.__pressBack()); await p.waitForTimeout(500);
  const celAfter = await p.evaluate(() => window.gCg && window.gCg.open && window.gCg.open()); k = await calls(p);
  ok('K back with a celebration open → closes it, app stays', cel === 'ok' && celOpen === 'retos' && !celAfter && !k.some(x => x.method === 'minimizeApp'), { cel, celOpen, celAfter, k });
  ok('K no page errors', !errs.length, errs);
  await p.screenshot({ path: path.join(out, 'android_home.png') });
  await c.close();

  // ── I. control: iPhone keeps its own wording ──
  const ci = await newCtx('iPhone 13', 'ios'); const ri = await launch(ci, 'down');
  await ri.p.tap('#ch_gr'); await ri.p.waitForTimeout(400);
  const iw = await ri.p.evaluate(() => ({ h4: document.querySelector('#vgs h4').textContent, hint: !!document.querySelector('#ch_ps .pl2_ios'),
    back: window.__back.length }));
  ok('I iPhone: «En el iPhone», silent-switch hint, no back listener', iw.h4 === 'En el iPhone' && iw.hint && iw.back === 0, iw);
  await ci.close();

  await b.close();
  console.log(JSON.stringify(results, null, 1)); console.log(fail ? fail + ' FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
