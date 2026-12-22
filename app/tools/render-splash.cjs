// Renders the iOS launch image (2732x2732) from the game's own drawBird(), on the game's
// dark green, with the title in Fredoka. Needs Playwright (Chromium). Run after build.mjs:
//   NODE_PATH=$(npm root -g) node tools/render-splash.cjs www/index.html ios/App/App/Assets.xcassets/Splash.imageset
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const src = path.resolve(process.argv[2]), out = path.resolve(process.argv[3]);
let h = fs.readFileSync(src, 'utf8'); const A = 'function drawBird(){';
if (h.split(A).length !== 2) throw new Error('anchor drawBird not unique');
const hook = `window.__gSplash=(N)=>{const c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');
g.fillStyle='#0c3b2c';g.fillRect(0,0,N,N);const rg=g.createRadialGradient(N/2,N*.44,0,N/2,N*.44,N*.36);rg.addColorStop(0,'#1d6a4a');rg.addColorStop(1,'#0c3b2c');g.fillStyle=rg;g.fillRect(0,0,N,N);
const sx=x,sa=bird.a,sb=bs,st0=st,t0=t;try{x=g;st='menu';t=Math.PI/2/.3;const s=N*.27/60;g.save();g.translate(N/2,N*.44);g.scale(s,s);g.translate(-BX+1,-bird.y+2);bird.a=0;bs=1;drawBird();g.restore()}finally{x=sx;bird.a=sa;bs=sb;st=st0;t=t0}
g.font='700 '+Math.round(N*.042)+'px Fredoka';g.textBaseline='alphabetic';const a='¡Vuela, ',b='Guayaba!',wa=g.measureText(a).width,wb=g.measureText(b).width,l=(N-wa-wb)/2,y=N*.66;
g.fillStyle='#ffc23d';g.fillText(a,l,y);g.fillStyle='#e8343a';g.fillText(b,l+wa,y);return c.toDataURL('image/png')};\n`;
h = h.replace(A, hook + A); const tmp = path.join(path.dirname(src), '_splash.html'); fs.writeFileSync(tmp, h);
(async () => { const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^(?!file:)/, r => r.abort()); await p.addInitScript(() => { try { localStorage.setItem('cotorraOutfit', 'none'); } catch (e) {} });
  await p.goto('file://' + tmp); await p.waitForTimeout(900); await p.evaluate(() => document.fonts.load('700 100px Fredoka'));
  const d = await p.evaluate(() => window.__gSplash(2732)); const buf = Buffer.from(d.split(',')[1], 'base64');
  for (const n of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) fs.writeFileSync(path.join(out, n), buf);
  console.log('splash written, errs', errs); await b.close(); fs.unlinkSync(tmp); })();
