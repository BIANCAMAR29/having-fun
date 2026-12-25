// Renders the iOS launch image (2732x2732) from the game's own drawBird() (no halo, the outfit «Con su guayaba» (a whole guava in her feet, like the app icon), no flower, 34% of the width), on the game's
// Atardecer ciruela sky, with the title in Fredoka. Needs Playwright (Chromium). Run after build.mjs:
//   NODE_PATH=$(npm root -g) node tools/render-splash.cjs www/index.html ios/App/App/Assets.xcassets/Splash.imageset
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const src = path.resolve(process.argv[2]), out = path.resolve(process.argv[3]);
let h = fs.readFileSync(src, 'utf8'); const A = 'function drawBird(){';
if (h.split(A).length !== 2) throw new Error('anchor drawBird not unique');
if (!h.includes('function gqSuguay')) throw new Error('this game has no outfit «Con su guayaba» (gqSuguay): render from a build with the C sprite (patch_C.py)');
const hook = `window.__gSplash=(N)=>{const c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');
const lg=g.createLinearGradient(0,0,0,N);lg.addColorStop(0,'#1d1430');lg.addColorStop(.38,'#5a2a55');lg.addColorStop(.62,'#a8455f');lg.addColorStop(.82,'#ff8a6b');lg.addColorStop(1,'#ffc49a');g.fillStyle=lg;g.fillRect(0,0,N,N);
const sx=x,sa=bird.a,sb=bs,st0=st,t0=t,so=outfit,sg=gwB_draw,sf=flSq;try{x=g;st='menu';t=3;outfit='suguay';gwB_draw=()=>{};flSq=0;const s=N*.34/60;g.save();g.translate(N/2,N*.415);g.scale(s,s);g.translate(2.2,-6);g.translate(-BX,-bird.y);bird.a=0;bs=1;drawBird();g.restore()}finally{x=sx;bird.a=sa;bs=sb;st=st0;t=t0;outfit=so;gwB_draw=sg;flSq=sf}
g.font='700 '+Math.round(N*.042)+'px Fredoka';g.textBaseline='alphabetic';const a='¡Vuela, ',b='Guayaba!',wa=g.measureText(a).width,wb=g.measureText(b).width,l=(N-wa-wb)/2,y=N*.675;
g.shadowColor='rgba(29,20,48,.55)';g.shadowBlur=N*.012;g.shadowOffsetY=N*.004;g.fillStyle='#fff3e6';g.fillText(a,l,y);g.fillStyle='#ffc145';g.fillText(b,l+wa,y);return c.toDataURL('image/png')};\n`;
h = h.replace(A, hook + A); const tmp = path.join(path.dirname(src), '_splash.html'); fs.writeFileSync(tmp, h);
(async () => { const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^(?!file:)/, r => r.abort()); await p.addInitScript(() => { try { localStorage.setItem('cotorraOutfit', 'none'); } catch (e) {} });
  await p.goto('file://' + tmp); await p.waitForTimeout(900);
  // Fredoka 700 from the local file next to this script (the page's Google Fonts request is blocked here), so the title is never a serif fallback
  const fnt = fs.readFileSync(path.join(__dirname, 'fonts', 'fredoka-latin-700-normal.woff2')).toString('base64');
  const fok = await p.evaluate(async (b64) => { const f = new FontFace('Fredoka', 'url(data:font/woff2;base64,' + b64 + ')', { weight: '700' }); await f.load(); document.fonts.add(f); return document.fonts.check('700 100px Fredoka'); }, fnt);
  if (!fok) throw new Error('Fredoka did not load');
  const d = await p.evaluate(() => window.__gSplash(2732)); const buf = Buffer.from(d.split(',')[1], 'base64');
  for (const n of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) fs.writeFileSync(path.join(out, n), buf);
  console.log('splash written, errs', errs); await b.close(); fs.unlinkSync(tmp); })();
