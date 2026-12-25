// Builds www/ for the app from the live game.
//
//   node build.mjs [path/to/cotorra/index.html]
//
// Default source: ../cotorra/index.html (this folder sits next to cotorra/ in the repo),
// or the GAME_HTML environment variable. The game file itself is never modified.
//
// What the app copy gets:
//  1. Google Fonts link swapped for the bundled Fredoka in fonts/ (works offline).
//  2. Five one-line hooks (window.__vgN) at known spots in the game. Each anchor must
//     appear exactly once, or the build stops and says which one moved.
//     Without the native bridge the hooks do nothing.
//  3. <script src="app-native.js"> before </body>: haptics, share sheet, reminders,
//     status bar, settings sheet and Game Center. It only runs inside the app.
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const src = resolve(process.argv[2] || process.env.GAME_HTML || join(root, '..', 'cotorra', 'index.html'));
if (!existsSync(src)) {
  console.error('Game file not found: ' + src + '\nPass the path: node build.mjs /path/to/cotorra/index.html');
  process.exit(1);
}
let h = readFileSync(src, 'utf8');
const srcHash = createHash('sha256').update(h).digest('hex').slice(0, 12);

function once(label, find, replace) {
  const n = h.split(find).length - 1;
  if (n !== 1) throw new Error(`app patch: anchor "${label}" found ${n} times (expected 1). The game changed there; update build.mjs.`);
  h = h.replace(find, () => replace);
}
const HOOK = (ev, data) => `try{window.__vgN&&window.__vgN('${ev}',${data})}catch(e){}`;

// 1. fonts
const fontLink = h.match(/<link href="https:\/\/fonts\.googleapis\.com\/css2\?[^"]*" rel="stylesheet">/g) || [];
if (fontLink.length !== 1) throw new Error('app patch: Google Fonts stylesheet link found ' + fontLink.length + ' times (expected 1)');
if (!fontLink[0].includes('family=Fredoka:wght@500;700')) throw new Error('app patch: the game now asks for different fonts: ' + fontLink[0] + '\nUpdate tools/fetch-fonts.mjs and run it.');
once('font preconnect', '<link rel="preconnect" href="https://fonts.googleapis.com">\n', '');
once('font stylesheet', fontLink[0], '<link rel="stylesheet" href="fonts/fredoka.css">');

// 2. hooks
once('die end', 'try{evtOver(nb)}catch(e){}try{window.gJu&&gJu.over(nb,score)}catch(e){}}', 'try{evtOver(nb)}catch(e){}try{window.gJu&&gJu.over(nb,score)}catch(e){}' + HOOK('over', '{score:score,best:best,nb:nb,mode:mode,place:place}') + '}');
once('pipe pass', 'score+=pw.pit?2:1;pop=1;plink();', 'score+=pw.pit?2:1;pop=1;plink();' + HOOK('pass', '{score:score}'));
once('banner', 'function banner(s){banners.push({s:sfT(s),l:170});', 'function banner(s){banners.push({s:sfT(s),l:170});' + HOOK('banner', '{s:s}'));
once('medal', "' ¡Medalla! '+n)}}}", "' ¡Medalla! '+n);" + HOOK('medal', '{id:id}') + '}}}');
once('flap', 'function flap(){', 'function flap(){' + HOOK('flap', '{st:st}'));

// 3. bridge
once('</body>', '</body>', '<script src="app-native.js"></script>\n</body>');

const www = join(root, 'www');
rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
writeFileSync(join(www, 'index.html'), h);
cpSync(join(root, 'src', 'app-native.js'), join(www, 'app-native.js'));
cpSync(join(root, 'assets', 'fonts'), join(www, 'fonts'), { recursive: true });
writeFileSync(join(www, 'build-info.json'), JSON.stringify({ source: relative(root, src), sourceSha256: srcHash, builtAt: new Date().toISOString() }, null, 2) + '\n');
console.log(`www/ built from ${src} (sha ${srcHash}). Next: npx cap sync ios`);
