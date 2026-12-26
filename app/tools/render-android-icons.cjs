// Android launcher icon (adaptive: sky + sea behind, Guayaba in front), splash icon, notification icon and
// the legacy splash.png files, all from the same F2a art as the iOS icon (assets/icon/F2a.svg) and the iOS
// launch image. Needs Playwright (Chromium). Run from app/ after `npx cap add android`:
//   NODE_PATH=$(npm root -g) node tools/render-android-icons.cjs
//
// Adaptive icon rules (developer.android.com/develop/ui/views/launch/icon_design_adaptive):
// both layers are 108 dp; launchers show the middle 72 dp through their mask, and only a 66 dp circle in
// the middle is safe with every mask. Guayaba (feathers, beak, guava) is scaled to fit inside that circle.
// She is drawn straight from the vector art on a transparent layer: no outline, no sticker edge, no disc.
// The background layer is the icon's own sky and sea, extended past the edges, so no mask shape shows a seam.
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const app = path.resolve(__dirname, '..'), res = path.join(app, 'android/app/src/main/res');
if (!fs.existsSync(res)) throw new Error('android/ not found: run npx cap add android first');
const svg = fs.readFileSync(path.join(app, 'assets/icon/F2a.svg'), 'utf8');
const SKY = '<rect width="1024" height="1024" fill="url(#sk141)"/>';
const SEA = '<path d="M0 880 Q512 840 1024 880 L1024 1024 L0 1024 Z" fill="url(#f2s)"/>';
const BIRD = '<g transform="rotate(-12 560 560)">';
for (const k of [SKY, SEA, BIRD]) if (svg.split(k).length !== 2) throw new Error('F2a.svg changed: anchor not found once: ' + k.slice(0, 40));
const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const iB = inner.indexOf(BIRD);
const defsAndBg = inner.slice(0, iB), birdG = inner.slice(iB);
const defsOnly = defsAndBg.replace(SKY, '').replace(SEA, '');
// sky and sea reaching far past the square (the gradients pad with their end colours)
const bgWide = defsAndBg.replace(SKY, '<rect x="-4000" y="-4000" width="9024" height="9024" fill="url(#sk141)"/>')
  .replace(SEA, '<path d="M-4000 880 L0 880 Q512 840 1024 880 L5024 880 L5024 5024 L-4000 5024 Z" fill="url(#f2s)"/>');

const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const doc = (vb, body, px) => `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="${vb}">${body}</svg>`;

(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent('<html><body></body></html>');
  // svg string -> PNG (base64) at px x px; opts.mono: every visible pixel white (notification icon)
  const render = (s, px, opts = {}) => p.evaluate(async ({ s, px, opts }) => {
    const img = new Image(); img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(s)));
    await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d');
    if (opts.circle) { g.beginPath(); g.arc(px / 2, px / 2, px / 2, 0, Math.PI * 2); g.clip(); }
    g.drawImage(img, 0, 0, px, px);
    if (opts.mono) { g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, px, px); }
    return c.toDataURL('image/png').split(',')[1];
  }, { s, px, opts });
  // Guayaba's pixels at 1024: the smallest circle around her (centre search on a grid, then refined)
  const fit = await p.evaluate(async (s) => {
    const img = new Image(); img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(s))); await img.decode();
    const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.drawImage(img, 0, 0, N, N);
    const d = g.getImageData(0, 0, N, N).data, pts = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (d[(y * N + x) * 4 + 3] > 24) pts.push([x, y]);
    // boundary-ish sample is enough: keep every 3rd point
    const P = pts.filter((_, i) => i % 3 === 0);
    const rmax = (cx, cy) => { let m = 0; for (const [x, y] of P) { const r = (x - cx) ** 2 + (y - cy) ** 2; if (r > m) m = r; } return Math.sqrt(m); };
    let best = [N / 2, N / 2], br = rmax(N / 2, N / 2);
    for (let step = 32; step >= 1; step /= 2) {
      let moved = true;
      while (moved) { moved = false;
        for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
          const r = rmax(best[0] + dx, best[1] + dy); if (r < br) { br = r; best = [best[0] + dx, best[1] + dy]; moved = true; } } }
    }
    const k = 1024 / N; return { cx: best[0] * k, cy: best[1] * k, r: br * k, n: pts.length };
  }, doc('0 0 1024 1024', defsOnly + birdG, 1024));
  // into the 108-unit canvas: her enclosing circle = the 66 dp safe circle (a hair inside it)
  const SAFE = 66 / 2 - 0.6, s = SAFE / fit.r, tx = 54 - fit.cx * s, ty = 54 - fit.cy * s;
  const T = (body) => `<g transform="translate(${tx.toFixed(3)} ${ty.toFixed(3)}) scale(${s.toFixed(5)})">${body}</g>`;
  console.log('Guayaba circle', fit, 'scale', s.toFixed(4));
  const fg = doc('0 0 108 108', T(defsOnly + birdG), 108), bg = doc('0 0 108 108', T(bgWide), 108);
  const full = doc('18 18 72 72', T(bgWide + birdG), 72); // what a launcher shows (middle 72 dp)
  const write = (rel, b64) => { const f = path.join(res, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(b64, 'base64')); };
  for (const [d, k] of Object.entries(DENS)) {
    write(`mipmap-${d}/ic_launcher_foreground.png`, await render(fg, Math.round(108 * k)));
    write(`mipmap-${d}/ic_launcher_background.png`, await render(bg, Math.round(108 * k)));
    write(`mipmap-${d}/ic_launcher.png`, await render(full, Math.round(48 * k)));
    write(`mipmap-${d}/ic_launcher_round.png`, await render(full, Math.round(48 * k), { circle: true }));
    // Android 12+ splash icon with no icon background: 288 dp, Guayaba inside the middle 192 dp circle (176 dp here)
    write(`drawable-${d}/splash_icon.png`, await render(fg, Math.round(288 * k)));
    // notification icon: white silhouette, 24 dp
    write(`drawable-${d}/ic_stat_guayaba.png`, await render(fg.replace('viewBox="0 0 108 108"', 'viewBox="20 20 68 68"'), Math.round(24 * k), { mono: true }));
  }
  // Play Store listing icon (512, full square: Play applies its own mask)
  const store = path.join(app, 'android-store'); fs.mkdirSync(store, { recursive: true });
  fs.writeFileSync(path.join(store, 'icon-512.png'), Buffer.from(await render(svg, 512), 'base64'));
  // Play Store feature graphic (1024 x 500): the icon's sky and sea, Guayaba on the left, the title in Fredoka
  const fnt = fs.readFileSync(path.join(__dirname, 'fonts', 'fredoka-latin-700-normal.woff2')).toString('base64');
  const fsc = 430 / (2 * fit.r), fx = 270 - fit.cx * fsc, fy = 250 - fit.cy * fsc;
  const feat = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500" viewBox="0 0 1024 500">` +
    `<g transform="translate(0 -440)">${bgWide}</g>` +   // the sea's top edge (y 880 in the icon) at y 440 here
    `<g transform="translate(${fx.toFixed(2)} ${fy.toFixed(2)}) scale(${fsc.toFixed(4)})">${defsOnly + birdG}</g></svg>`;
  const fb64 = await p.evaluate(async ({ feat, fnt }) => {
    const f = new FontFace('Fredoka', 'url(data:font/woff2;base64,' + fnt + ')', { weight: '700' }); await f.load(); document.fonts.add(f);
    const img = new Image(); img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(feat))); await img.decode();
    const c = document.createElement('canvas'); c.width = 1024; c.height = 500; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    g.font = '700 84px Fredoka'; g.textBaseline = 'alphabetic'; g.shadowColor = 'rgba(29,20,48,.45)'; g.shadowBlur = 14; g.shadowOffsetY = 4;
    g.fillStyle = '#fff3e6'; g.fillText('¡Vuela,', 520, 220); g.fillStyle = '#ffc145'; g.fillText('Guayaba!', 520, 310);
    return c.toDataURL('image/png').split(',')[1];
  }, { feat, fnt });
  fs.writeFileSync(path.join(store, 'feature-1024x500.png'), Buffer.from(fb64, 'base64'));

  // legacy splash.png files (shown only if the Android 12 splash API fails): crops of the iOS launch image
  const iosSplash = path.join(app, 'ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732.png');
  const src = 'data:image/png;base64,' + fs.readFileSync(iosSplash).toString('base64');
  const crop = (w, h) => p.evaluate(async ({ src, w, h }) => {
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    const S = Math.max(w, h) / img.width; // cover: the square image fills the longest side
    const sw = img.width, dw = sw * S; g.fillStyle = '#1d1430'; g.fillRect(0, 0, w, h);
    g.drawImage(img, (w - dw) / 2, (h - dw) / 2, dw, dw);
    return c.toDataURL('image/png').split(',')[1];
  }, { src, w, h });
  const sizes = { 'drawable/splash.png': [480, 320] };
  const PORT = { mdpi: [320, 480], hdpi: [480, 800], xhdpi: [720, 1280], xxhdpi: [960, 1600], xxxhdpi: [1280, 1920] };
  for (const [d, [w, h]] of Object.entries(PORT)) { sizes[`drawable-port-${d}/splash.png`] = [w, h]; sizes[`drawable-land-${d}/splash.png`] = [h, w]; }
  for (const [rel, [w, h]] of Object.entries(sizes)) write(rel, await crop(w, h));
  await b.close(); console.log('android icons, splash icon, notification icon and splash.png written');
})().catch(e => { console.error(e); process.exit(1); });
