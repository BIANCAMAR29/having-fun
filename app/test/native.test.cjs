// Linux checks for the app build (Playwright + Chromium, iPhone 13 profile).
//   NODE_PATH=$(npm root -g) node test/native.test.cjs <live index.html> <www/index.html> <outdir>
// A. No Capacitor: www behaves like the live game (same DOM ids, no extra globals, no errors,
//    navigator.share untouched, no settings button).
// B. Offline from file:// with every network request blocked: Fredoka loads from fonts/.
// C. Fake window.Capacitor that records plugin calls: haptics, share, reminders, status bar,
//    Game Center fire on the right game events.
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const [live, wwwArg, out] = process.argv.slice(2).map(p => path.resolve(p));
fs.mkdirSync(out, { recursive: true });
// www/index.html is the loader (test/loader.test.cjs covers it). Here we test the game as the loader
// boots it: www/game.html + the loader's fixup (local fonts, app-native.js), saved next to it.
let www = wwwArg;
if (fs.readFileSync(wwwArg, 'utf8').includes('loader.js')) {
  const vm = require('vm'), c = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(path.dirname(wwwArg), 'loader.js'), 'utf8'), c);
  www = path.join(path.dirname(wwwArg), '_app_index.html');
  fs.writeFileSync(www, c.VGL.fixup(fs.readFileSync(path.join(path.dirname(wwwArg), 'game.html'), 'utf8')));
}

// test-only copy of www with a direct-eval hook inside the game's scope, to drive game state
const wwwT = path.join(path.dirname(www), '_test_index.html');
{ let h = fs.readFileSync(www, 'utf8'); const A = 'function die(){';
  if (h.split(A).length !== 2) throw new Error('die anchor');
  fs.writeFileSync(wwwT, h.replace(A, 'window.__tEval=function(c){return eval(c)};' + A)); }

const STUB = (withGC) => `(() => {
  const calls = window.__calls = [];
  const rec = (plugin, method, impl) => (opts) => { calls.push({ plugin, method, opts: JSON.parse(JSON.stringify(opts || {})) }); return Promise.resolve(impl ? impl(opts) : undefined); };
  window.__shareMode = 'ok'; window.__perm = 'granted';
  const Plugins = {
    Haptics: { impact: rec('Haptics', 'impact'), notification: rec('Haptics', 'notification'), vibrate: rec('Haptics', 'vibrate') },
    Share: { share: (o) => { calls.push({ plugin: 'Share', method: 'share', opts: o }); return window.__shareMode === 'cancel' ? Promise.reject(new Error('Share canceled')) : Promise.resolve({ activityType: 'x' }); } },
    Filesystem: { writeFile: rec('Filesystem', 'writeFile', (o) => ({ uri: 'file:///var/mobile/Caches/' + o.path })) },
    LocalNotifications: { checkPermissions: rec('LocalNotifications', 'checkPermissions', () => ({ display: window.__perm })),
      requestPermissions: rec('LocalNotifications', 'requestPermissions', () => ({ display: window.__perm })),
      schedule: rec('LocalNotifications', 'schedule', (o) => ({ notifications: o.notifications.map(n => ({ id: n.id })) })),
      cancel: rec('LocalNotifications', 'cancel') },
    StatusBar: { setStyle: rec('StatusBar', 'setStyle') },
    App: { addListener: rec('App', 'addListener', () => ({ remove() {} })) },
  };
  if (${withGC}) Plugins.GameCenter = { signIn: rec('GameCenter', 'signIn', () => ({ authenticated: true })), submitScore: rec('GameCenter', 'submitScore'),
    reportAchievement: rec('GameCenter', 'reportAchievement'), showLeaderboard: rec('GameCenter', 'showLeaderboard') };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins };
})();`;

const results = {}; let fail = 0;
const ok = (name, cond, info) => { results[name] = cond ? 'ok' : ('FAIL ' + JSON.stringify(info ?? '')); if (!cond) fail++; };

(async () => {
  const b = await chromium.launch();
  const ctx = async (opts = {}) => { const c = await b.newContext({ ...devices['iPhone 13'], acceptDownloads: true });
    if (opts.offline) await c.route(/^(?!file:)/, r => r.abort()); else await c.route(/supabase/, r => r.abort());
    if (opts.init) await c.addInitScript(opts.init);
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); return { c, p, errs }; };

  // ── A. no Capacitor: same behaviour as the live game ──
  const snap = async (file) => { const { c, p, errs } = await ctx({ init: () => { localStorage.setItem('cotorraPlace', 'yunque'); localStorage.setItem('cotorraMode', 'easy'); } });
    await p.goto('file://' + file); await p.waitForTimeout(1200);
    const s = await p.evaluate(() => ({ ids: [...document.querySelectorAll('[id]')].map(e => e.id).filter(i => i !== '').sort(),
      globals: Object.keys(window).sort(), share: String(navigator.share), canShare: String(navigator.canShare), vgN: typeof window.__vgN,
      ofButtons: [...document.querySelectorAll('#of > *')].map(e => e.id), title: document.title }));
    await p.tap('#hint'); await p.waitForTimeout(300); await p.touchscreen.tap(195, 420); await p.waitForTimeout(3500);
    s.overTitle = await p.evaluate(() => document.getElementById('ov').className + '|' + !!document.getElementById('t').textContent);
    await p.screenshot({ path: path.join(out, path.basename(path.dirname(file)) + '_noCap.png') });
    s.errs = errs; await c.close(); return s; };
  const A1 = await snap(live), A2 = await snap(www);
  ok('A ids same as live', JSON.stringify(A1.ids) === JSON.stringify(A2.ids), { onlyLive: A1.ids.filter(i => !A2.ids.includes(i)), onlyApp: A2.ids.filter(i => !A1.ids.includes(i)) });
  ok('A no extra globals', JSON.stringify(A1.globals) === JSON.stringify(A2.globals), { onlyApp: A2.globals.filter(g => !A1.globals.includes(g)), onlyLive: A1.globals.filter(g => !A2.globals.includes(g)) });
  ok('A navigator.share untouched', A1.share === A2.share && A1.canShare === A2.canShare);
  ok('A no bridge', A2.vgN === 'undefined' && JSON.stringify(A1.ofButtons) === JSON.stringify(A2.ofButtons), A2);
  ok('A game over reached in both', A1.overTitle === A2.overTitle, [A1.overTitle, A2.overTitle]);
  ok('A no page errors', !A1.errs.length && !A2.errs.length, [A1.errs, A2.errs]);

  // ── B. offline fonts ──
  { const { c, p, errs } = await ctx({ offline: true }); const reqs = []; p.on('request', r => reqs.push(r.url().slice(0, 60)));
    await p.goto('file://' + www); await p.waitForTimeout(1500);
    const f = await p.evaluate(async () => { await document.fonts.ready; return { loaded: [...document.fonts].filter(x => x.family.replace(/"/g, '') === 'Fredoka' && x.status === 'loaded').length,
      check: document.fonts.check('700 20px Fredoka'), h1: getComputedStyle(document.querySelector('h1')).fontFamily }; });
    await p.screenshot({ path: path.join(out, 'offline_www.png') });
    ok('B Fredoka loads offline', f.loaded >= 1 && f.check, f);
    ok('B no network needed for page', !reqs.some(u => /fonts\.g/.test(u)), reqs.filter(u => !u.startsWith('file:')));
    ok('B offline no page errors', !errs.length, errs); await c.close(); }

  // ── C. native stub ──
  for (const withGC of [false, true]) {
    const tag = withGC ? 'C+GC' : 'C';
    const { c, p, errs } = await ctx({ init: STUB(withGC) });
    const downloads = []; p.on('download', d => downloads.push(d.suggestedFilename()));
    await p.goto('file://' + wwwT); await p.waitForTimeout(1200);
    const calls = () => p.evaluate(() => window.__calls.splice(0));
    let k = await calls();
    ok(tag + ' startup: status bar style', k.some(x => x.plugin === 'StatusBar' && x.opts.style === 'DARK'), k);
    ok(tag + ' startup: reminders off, only cancel', k.some(x => x.method === 'cancel') && !k.some(x => x.method === 'schedule' || x.method === 'requestPermissions'), k);
    ok(tag + ' startup: game center ' + (withGC ? 'signIn' : 'absent'), withGC ? k.some(x => x.method === 'signIn') : !k.some(x => x.plugin === 'GameCenter'), k);
    ok(tag + ' app settings inside the game Ajustes sheet, no extra card tile', await p.evaluate(() => !!document.querySelector('#ch_ps #vgs') && !document.querySelector('#of #vgset')));

    // settings: reminder toggle asks permission only now, then schedules
    await p.tap('#ch_gr'); await p.waitForTimeout(300);
    ok(tag + ' app group is last in the sheet', await p.evaluate(() => { const b = document.querySelector('#ch_ps .shc').lastElementChild; return b.lastElementChild && b.lastElementChild.id === 'vgs'; }));
    await p.screenshot({ path: path.join(out, (withGC ? 'gc_' : '') + 'settings.png') });
    const remT = p.locator('#vgs .vgt').nth(2);
    await remT.tap(); await p.waitForTimeout(300);
    k = await calls();
    const sch = k.find(x => x.method === 'schedule');
    ok(tag + ' reminder: requestPermissions on toggle', k.some(x => x.method === 'requestPermissions'), k);
    ok(tag + ' reminder: schedules up to 7 days at 6 pm', !!sch && sch.opts.notifications.length >= 6 && sch.opts.notifications.every(n => n.schedule.on.hour === 18 && n.id >= 7100 && n.id < 7107), sch);
    await p.locator('#vgs .vgh button', { hasText: '8 pm' }).tap(); await p.waitForTimeout(300);
    k = await calls(); const sch2 = k.find(x => x.method === 'schedule');
    ok(tag + ' reminder: hour change reschedules', !!sch2 && sch2.opts.notifications.every(n => n.schedule.on.hour === 20), k);
    // permission denied path
    await remT.tap(); await p.waitForTimeout(200); await calls(); await p.evaluate(() => { window.__perm = 'denied'; });
    await remT.tap(); await p.waitForTimeout(300); k = await calls();
    const st = await p.evaluate(() => ({ pressed: document.querySelectorAll('#vgs .vgt')[2].getAttribute('aria-pressed'), note: document.querySelector('#vgs .vgn').textContent, saved: JSON.parse(localStorage.guayabaApp).rem }));
    ok(tag + ' reminder: denied keeps it off with a note', st.pressed === 'false' && !st.saved && st.note.length > 10 && !k.some(x => x.method === 'schedule'), st);
    await p.evaluate(() => { window.__perm = 'granted'; });
    if (withGC) { await p.locator('#vgs .vgb').tap(); await p.waitForTimeout(200); k = await calls(); ok(tag + ' Game Center button shows leaderboard', k.some(x => x.method === 'showLeaderboard' && x.opts.leaderboardId === 'vg_best'), k); }
    await p.tap('#ch_ps .shx'); await p.waitForTimeout(150);
    ok(tag + ' settings closes', await p.evaluate(() => document.getElementById('ch_ps').hidden));
    // hour pills: 5 equal 44 px targets in one row, palette A, readable
    const pills = await p.evaluate(() => { const h = document.querySelector('#vgs .vgh'); h.hidden = false; const r = [...h.children].map(b => { const q = b.getBoundingClientRect(), c = getComputedStyle(b); return { w: Math.round(q.width), h: Math.round(q.height), y: Math.round(q.y), bg: c.backgroundColor, fg: c.color, on: b.getAttribute('aria-pressed') }; }); return r; });
    ok(tag + ' hour pills: 44 px, one row, palette A', pills.length === 5 && pills.every(x => x.h >= 44 && x.y === pills[0].y && Math.abs(x.w - pills[0].w) <= 1) &&
      pills.every(x => x.on === 'true' ? x.bg === 'rgb(63, 207, 196)' && x.fg === 'rgb(11, 43, 51)' : x.bg === 'rgb(58, 41, 82)' && x.fg === 'rgb(255, 243, 230)'), pills);
    // language: the game's translator leaves the group alone; EN gets English, ES and Spanglish get Spanish
    const lang = await p.evaluate(async () => { const out = {}; const t = () => [...document.querySelectorAll('#vgs b, #vgs small, #vgs h4')].map(e => e.textContent).join(' | ');
      for (const l of ['sp', 'en', 'es']) { window.gSetLang(l); await new Promise(r => setTimeout(r, 80)); out[l] = t(); } return out; });
    ok(tag + ' app strings: Spanish in ES and Spanglish, English in EN', lang.sp === lang.es && /Vibración/.test(lang.es) && /cada 10 puntos y con medallas/.test(lang.sp) && !/every|medals|yet|reminder/i.test(lang.sp) &&
      /Vibration/.test(lang.en) && /Daily challenge reminder/.test(lang.en) && /On this iPhone/.test(lang.en), lang);

    // play: start, invulnerable (café power), score from 8 so the 10 milestone is crossed by real pipe passes
    await calls();
    await p.tap('#hint'); await p.waitForTimeout(100);   // the start card covers the canvas now
    await p.evaluate(() => window.__tEval('pw.caf=1e9;score=8'));
    const t0 = Date.now(); let passEv = null;
    while (Date.now() - t0 < 20000) { await p.touchscreen.tap(195, 420); await p.waitForTimeout(260); const s = await p.evaluate(() => window.__tEval('score')); if (s >= 11) { passEv = s; break; } }
    k = await calls();
    ok(tag + ' flap haptic off by default', !k.some(x => x.plugin === 'Haptics' && x.opts.style === 'LIGHT'), k.filter(x => x.plugin === 'Haptics'));
    ok(tag + ' pipe pass milestone 10 → MEDIUM impact', passEv && k.filter(x => x.plugin === 'Haptics' && x.opts.style === 'MEDIUM').length >= 1, { passEv, k });
    // medal: Centenaria via the real medCheck
    await p.evaluate(() => window.__tEval('delete PG.med.cien;score=100;medCheck()')); await p.waitForTimeout(100);
    k = await calls();
    ok(tag + ' medal → SUCCESS haptic', k.some(x => x.plugin === 'Haptics' && x.method === 'notification' && x.opts.type === 'SUCCESS'), k);
    if (withGC) ok(tag + ' medal → Game Center achievement', k.some(x => x.method === 'reportAchievement' && x.opts.achievementId === 'vg_medal_cien'), k);
    // crash with a new record
    await p.waitForTimeout(150);
    await p.evaluate(() => window.__tEval('best=1;pw.caf=0;score=123'));
    await p.waitForFunction(() => window.__tEval('st') === 'over', null, { timeout: 8000 }); await p.waitForTimeout(600);
    k = await calls();
    ok(tag + ' crash → HEAVY impact', k.some(x => x.plugin === 'Haptics' && x.opts.style === 'HEAVY'), k);
    ok(tag + ' new record → SUCCESS after crash', k.some(x => x.plugin === 'Haptics' && x.method === 'notification'), k);
    if (withGC) ok(tag + ' crash → Game Center score', k.some(x => x.method === 'submitScore' && x.opts.score >= 100 && x.opts.leaderboardId === 'vg_best'), k);
    else ok(tag + ' no Game Center calls', !k.some(x => x.plugin === 'GameCenter'), k);
    await p.screenshot({ path: path.join(out, (withGC ? 'gc_' : '') + 'over.png') });

    // share card → native share sheet with a PNG file
    await p.waitForTimeout(800);
    const shrVisible = await p.evaluate(() => !document.getElementById('shr').hidden);
    await p.evaluate(() => document.getElementById('shr').click()); await p.waitForFunction(() => window.__calls.some(x => x.plugin === 'Share'), null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(200);
    k = await calls();
    const sh = k.find(x => x.plugin === 'Share'), wf = k.find(x => x.plugin === 'Filesystem');
    ok(tag + ' share → Filesystem.writeFile png + Share.share(files)', shrVisible && wf && /\.png$/.test(wf.opts.path) && wf.opts.directory === 'CACHE' && wf.opts.data.length > 1000 && sh && sh.opts.files && sh.opts.files[0] === 'file:///var/mobile/Caches/' + wf.opts.path && /Guayaba/.test(sh.opts.text), { shrVisible, wf: wf && { ...wf, opts: { ...wf.opts, data: wf.opts.data.length } }, sh });
    // cancel → no download fallback, no error
    await p.evaluate(() => { window.__shareMode = 'cancel'; document.getElementById('shr').click(); }); await p.waitForFunction(() => window.__calls.some(x => x.plugin === 'Share'), null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(1500);
    k = await calls();
    ok(tag + ' share cancel: no download fallback', k.some(x => x.plugin === 'Share') && downloads.length === 0, { downloads, k: k.map(x => x.plugin + '.' + x.method) });
    // haptics setting off → no haptics
    await p.evaluate(() => { const s = JSON.parse(localStorage.guayabaApp); return s; });
    // the Vibración switch in the sheet's «En el iPhone» group: click it directly
    await p.evaluate(() => { document.querySelectorAll('#vgs .vgt')[0].click(); }); await calls();
    await p.evaluate(() => window.__tEval("banner('🏅 ¡Medalla! prueba')")); await p.waitForTimeout(100);
    k = await calls();
    ok(tag + ' vibración off → no haptics', !k.some(x => x.plugin === 'Haptics'), k);
    ok(tag + ' no page errors', !errs.length, errs);
    // links: Síguenos (window.open) goes to the Browser plugin when there is one; «Pide tu pueblo» opens the bundled pedidos.html
    await p.evaluate(() => { const P = window.Capacitor.Plugins; P.Browser = { open: (o) => { window.__calls.push({ plugin: 'Browser', method: 'open', opts: o }); return Promise.resolve(); } };
      const a = document.querySelector('#fol a[data-f="tt"]'); if (a) a.click(); }); await p.waitForTimeout(150);
    k = await calls();
    ok(tag + ' Síguenos TikTok → opens outside the webview', k.some(x => x.plugin === 'Browser' && /tiktok\.com/.test(x.opts.url)) && /_test_index\.html$/.test(p.url()), { k, url: p.url() });
    await Promise.all([p.waitForURL(/pedidos\.html$/, { timeout: 5000 }).catch(() => {}), p.evaluate(() => document.getElementById('h5_pp').click())]);
    const ped = await p.evaluate(() => ({ url: location.href, h1: (document.querySelector('h1') || {}).textContent || '', back: [...document.querySelectorAll('a[href="index.html"]')].length }));
    ok(tag + ' Pide tu pueblo → bundled pedidos.html with a way back', /\/pedidos\.html$/.test(ped.url) && /Pide tu/.test(ped.h1) && ped.back >= 2, ped);
    await c.close();
  }
  await b.close(); fs.unlinkSync(wwwT); if (www !== wwwArg) fs.unlinkSync(www);
  console.log(JSON.stringify(results, null, 1)); console.log(fail ? fail + ' FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); try { fs.unlinkSync(wwwT); } catch (er) {} process.exit(2); });
