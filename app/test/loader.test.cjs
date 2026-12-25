// Live-update loader checks (Playwright + Chromium, iPhone 13 profile).
//   NODE_PATH=$(npm root -g) node test/loader.test.cjs [outdir]
// Serves www/ on 127.0.0.1 (stands in for capacitor://localhost) and mocks the GitHub Pages game
// with page.route(). Each "launch" is a new page in the same browser context, so localStorage
// and IndexedDB carry over like on the phone.
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), www = path.join(root, 'www');
const out = path.resolve(process.argv[2] || path.join(root, 'test', 'out'));
fs.mkdirSync(out, { recursive: true });
const ctxVm = vm.createContext({}); vm.runInContext(fs.readFileSync(path.join(root, 'src', 'loader.js'), 'utf8'), ctxVm);
const REMOTE = ctxVm.VGL.REMOTE;
const game = fs.readFileSync(path.join(www, 'game.html'), 'utf8');
const ver = (v) => game.replace('<title>¡Vuela, Guayaba!</title>', `<title>¡Vuela, Guayaba! ${v}</title>`);
if (ver('x') === game) throw new Error('title anchor');

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(www, p); if (!f.startsWith(www) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});

const results = {}; let fail = 0;
const ok = (name, cond, info) => { results[name] = cond ? 'ok' : ('FAIL ' + JSON.stringify(info ?? '').slice(0, 600)); if (!cond) fail++; };
const STUB = `(() => { const calls = window.__calls = []; const rec = (p, m, impl) => (o) => { calls.push({ plugin: p, method: m, opts: JSON.parse(JSON.stringify(o || {})) }); return Promise.resolve(impl ? impl(o) : undefined); };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {
    Haptics: { impact: rec('Haptics', 'impact'), notification: rec('Haptics', 'notification') },
    LocalNotifications: { checkPermissions: rec('LocalNotifications', 'checkPermissions', () => ({ display: 'denied' })), cancel: rec('LocalNotifications', 'cancel') },
    StatusBar: { setStyle: rec('StatusBar', 'setStyle') }, App: { addListener: rec('App', 'addListener', () => ({ remove() {} })) } } }; })();`;
const HOOKREC = `(() => { if (window.Capacitor) return; const c = window.__hooks = []; window.__vgN = (e, d) => c.push([e, JSON.parse(JSON.stringify(d))]); })();
`;

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = `http://127.0.0.1:${server.address().port}/`;
  const b = await chromium.launch();
  const newCtx = async (init) => {
    const c = await b.newContext({ ...devices['iPhone 13'] });
    await c.route(u => !String(u).startsWith(BASE), r => r.abort());   // nothing else on the network
    await c.addInitScript(init); return c;
  };
  let remoteHits = 0;
  // remote: { html } | 'down' | 500 | { html, delay }
  const launch = async (c, remote, label, opts = {}) => {
    await c.unroute(REMOTE).catch(() => {});
    await c.route(REMOTE, async (r) => {
      remoteHits++;
      if (remote === 'down') return r.abort();
      if (remote === 500) return r.fulfill({ status: 500, body: 'oops', headers: { 'access-control-allow-origin': '*' } });
      if (remote.delay) await new Promise(z => setTimeout(z, remote.delay));
      try { await r.fulfill({ status: 200, body: remote.html, headers: { 'content-type': 'text/html; charset=utf-8', 'access-control-allow-origin': '*' } }); } catch (e) {}
    });
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    const t0 = Date.now();
    await p.goto(BASE);
    await p.waitForFunction(() => window.__vgBoot && document.getElementById('ov') && document.readyState === 'complete', null, { timeout: 15000 });
    const bootMs = Date.now() - t0;
    await p.waitForTimeout(opts.wait || 1800);
    const s = await p.evaluate(() => ({ src: __vgBoot.src, title: document.title, ov: document.getElementById('ov').className, canvas: !!document.getElementById('c'),
      log: __vgBoot.log.slice(), fredoka: !!document.querySelector('link[href="fonts/fredoka.css"]'), google: !!document.querySelector('link[href*="fonts.googleapis"]'),
      bridge: !!document.querySelector('script[src="app-native.js"]'), url: location.href }));
    s.bootMs = bootMs; s.errs = errs;
    await p.screenshot({ path: path.join(out, 'loader_' + label + '.png') });
    if (!opts.keep) await p.close(); else s.page = p;
    return s;
  };
  const home = (s) => s.canvas && !/\boff\b/.test(s.ov) && s.title.startsWith('¡Vuela, Guayaba!') && s.fredoka && !s.google && s.bridge && !s.errs.length;

  // ── 1. plain browser context (no Capacitor), hooks recorded ──
  const c = await newCtx(HOOKREC);
  let s = await launch(c, 'down', '1_first_offline');
  ok('1 first launch offline → bundled copy', s.src === 'bundled' && s.title === '¡Vuela, Guayaba!', s);
  ok('1 home screen, local fonts + bridge, no errors', home(s), s);
  ok('1 game gets its load event', s.log.includes('game load event') && !s.log.includes('sent load'), s.log);

  s = await launch(c, { html: ver('v1') }, '2_online_v1', { keep: true });
  ok('2 online → live copy', s.src === 'live' && s.title.endsWith('v1'), s);
  ok('2 home screen, no errors', home(s), s);
  // play: start, a few flaps, then fall to game over; hooks fire with the shapes app-native expects
  const p = s.page;
  await p.evaluate(() => { localStorage.setItem('vgTestKey', 'keep me'); window.__hooks.length = 0; });
  await p.tap('#hint'); await p.waitForTimeout(250);
  for (let i = 0; i < 3; i++) { await p.touchscreen.tap(195, 420); await p.waitForTimeout(250); }
  await p.waitForFunction(() => window.__hooks.some(h => h[0] === 'over'), null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(600);
  const hk = await p.evaluate(() => ({ hooks: window.__hooks.slice(), ls: Object.keys(localStorage).sort(), ov: document.getElementById('ov').className }));
  await p.screenshot({ path: path.join(out, 'loader_2_gameover.png') });
  const over = hk.hooks.find(h => h[0] === 'over'), flaps = hk.hooks.filter(h => h[0] === 'flap');
  ok('2 flap hook fires with {st}', flaps.length >= 3 && flaps.every(h => typeof h[1].st === 'string'), hk.hooks.slice(0, 8));
  ok('2 over hook fires with {score,best,nb,mode,place}', !!over && ['score', 'best', 'nb', 'mode', 'place'].every(k => k in over[1]), over);
  ok('2 no page errors while playing', !s.errs.length, s.errs);
  await p.close();
  await new Promise(z => setTimeout(z, 300));
  const lsBefore = hk.ls;

  s = await launch(c, 'down', '3_offline_saved');
  ok('3 offline next launch → saved live copy (v1)', s.src === 'saved' && s.title.endsWith('v1') && home(s), s);

  s = await launch(c, { html: ver('v2') }, '4_update_v2', { keep: true, wait: 6500 });  // saved once it ran 5 s fine
  const ls2 = await s.page.evaluate(() => ({ keys: Object.keys(localStorage).sort(), t: localStorage.getItem('vgTestKey') })); await s.page.close();
  ok('4 game updated live → v2', s.src === 'live' && s.title.endsWith('v2') && home(s), s);
  ok('4 localStorage kept across the update', ls2.t === 'keep me' && lsBefore.every(k => ls2.keys.includes(k)), { lsBefore, ls2 });
  await new Promise(z => setTimeout(z, 300));

  s = await launch(c, 500, '5_remote_500');
  ok('5 remote 500 → saved v2', s.src === 'saved' && s.title.endsWith('v2') && home(s), s);
  s = await launch(c, { html: ver('v3').slice(0, 3e6) }, '6_truncated');
  ok('6 truncated remote rejected → saved v2', s.src === 'saved' && s.title.endsWith('v2') && home(s) && s.log.some(l => /cut off/.test(l)), s);
  s = await launch(c, { html: ver('v3').replace(/<meta name="vg-app-api"[^>]*>/, '') }, '7_killswitch');
  ok('7 kill switch (no vg-app-api) → saved v2', s.src === 'saved' && s.title.endsWith('v2') && home(s), s);
  s = await launch(c, { html: ver('v3').replace("window.__vgN&&window.__vgN('over',", 'void 0&&(') }, '8_nohook');
  ok('8 remote missing a hook → saved v2', s.src === 'saved' && s.title.endsWith('v2') && home(s) && s.log.some(l => /hook over/.test(l)), s);
  s = await launch(c, { html: ver('v3').replace('function flap(){', 'function flap(){ (') }, '9_syntax');
  ok('9 remote with a JS syntax error → saved v2', s.src === 'saved' && s.title.endsWith('v2') && home(s) && s.log.some(l => /compile/.test(l)), s);

  s = await launch(c, { html: ver('v3'), delay: 4000 }, '10_slow', { wait: 12000 });
  ok('10 slow remote: boots saved v2 at ~2.5 s', s.src === 'saved' && s.title.endsWith('v2') && s.bootMs < 4000 && home(s), s);
  s = await launch(c, 'down', '11_after_slow');
  ok('11 late download kept for next launch → v3', s.src === 'saved' && s.title.endsWith('v3') && home(s), s);

  const crash = ver('v4').replace(/<\/body>(?![\s\S]*<\/body>)/, '<script>setTimeout(function(){window.requestAnimationFrame=function(){};setTimeout(function(){var c=document.getElementById("c");c.width=c.width;throw new Error("boom v4")},300)},50)</script></body>');
  s = await launch(c, { html: crash }, '12_crash', { wait: 7000 });
  ok('12 live copy that breaks on start → reload into saved v3', s.src === 'saved' && s.title.endsWith('v3') && s.canvas && s.log.some(l => /crashed before/.test(l)) && s.errs.includes('boom v4'), s);
  s = await launch(c, { html: crash }, '13_crash_again');
  ok('13 broken copy stays skipped', s.src === 'saved' && s.title.endsWith('v3') && home(s), s);

  const soft = ver('v5').replace(/<\/body>(?![\s\S]*<\/body>)/, '<script>setTimeout(function(){throw new Error("harmless v5")},50)</script></body>');
  s = await launch(c, { html: soft }, '13b_harmless_error', { wait: 6500 });
  ok('13b harmless error while the game runs → stays live (not marked bad)', s.src === 'live' && s.title.endsWith('v5') && s.errs.length === 1 && !s.log.some(l => /skipping/.test(l)), s);
  s = await launch(c, 'down', '13c_after_harmless');
  ok('13c and it was saved', s.src === 'saved' && s.title.endsWith('v5'), s);

  // a new app build drops saved copies from older builds (bundled is newer)
  { const q = await c.newPage(); await q.goto(BASE + 'build-info.json');
    await q.evaluate(() => new Promise((res, rej) => { const o = indexedDB.open('vgLive', 1); o.onsuccess = () => { const tx = o.result.transaction('kv', 'readwrite'); const st = tx.objectStore('kv');
      const g = st.get('game'); g.onsuccess = () => { g.result.build = 'older'; st.put(g.result, 'game'); }; tx.oncomplete = res; tx.onerror = rej; }; }));
    await q.close(); }
  s = await launch(c, 'down', '14_app_updated');
  ok('14 saved copy from an older app build ignored → bundled', s.src === 'bundled' && s.title === '¡Vuela, Guayaba!' && home(s), s);
  await c.close();

  // ── 2. with a fake Capacitor: app-native.js runs inside the booted game ──
  const n = await newCtx(STUB);
  s = await launch(n, { html: ver('v1') }, 'n1_native_live', { keep: true });
  ok('N1 live boot with native bridge', s.src === 'live' && home(s), s);
  const nat = await s.page.evaluate(async () => {
    const set = !!document.querySelector('#ch_ps #vgs') && !document.getElementById('vgset'); document.getElementById('ch_gr').click(); await new Promise(r => setTimeout(r, 200));
    const label = (document.querySelector('#vgs .vgv') || {}).textContent; document.querySelector('#ch_ps .shx').click();
    return { set, label, status: __calls.some(x => x.plugin === 'StatusBar') };
  });
  ok('N1 app settings in the game Ajustes + "Juego al día (en vivo)" + status bar', nat.set && nat.label === 'Juego al día (en vivo)' && nat.status, nat);
  await s.page.evaluate(() => __calls.length = 0);
  await s.page.tap('#hint');
  await s.page.waitForFunction(() => __calls.some(x => x.plugin === 'Haptics' && x.opts.style === 'HEAVY'), null, { timeout: 15000 }).catch(() => {});
  const hcalls = await s.page.evaluate(() => __calls.filter(x => x.plugin === 'Haptics'));
  ok('N1 game over → HEAVY haptic through the hook', hcalls.some(x => x.opts.style === 'HEAVY'), hcalls);
  ok('N1 no page errors', !s.errs.length, s.errs);
  await s.page.close(); await n.close();

  await b.close(); server.close();
  console.log(JSON.stringify(results, null, 1)); console.log(fail ? fail + ' FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
