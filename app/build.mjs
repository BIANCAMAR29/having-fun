// Builds www/ for the app.
//
//   node build.mjs [path/to/cotorra/index.html]
//
// Default source: ../cotorra/index.html (this folder sits next to cotorra/ in the repo),
// or the GAME_HTML environment variable. The game file is never modified here
// (tools/add-hooks.mjs is what puts the hooks in the game, once).
//
// www/ gets:
//   index.html     tiny loader page (src/index.html) with the splash colour
//   loader.js      boots the newest game: live from GitHub Pages, else the last good saved copy,
//                  else game.html. It swaps Google Fonts for fonts/ and adds app-native.js at
//                  run time, the same way for every copy. See LIVE_UPDATES.md.
//   game.html      the game exactly as it is in cotorra/index.html (offline fallback)
//   app-native.js  haptics, share sheet, reminders, status bar, settings sheet, Game Center
//   fonts/         bundled Fredoka
//
// The build stops if the game would be rejected by the loader (missing hooks, cut off, a script
// that does not compile ...), so the bundled copy always passes the same check as a live one.
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { HOOKS, HOOK, marker } from './src/hooks.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const src = resolve(process.argv[2] || process.env.GAME_HTML || join(root, '..', 'cotorra', 'index.html'));
if (!existsSync(src)) {
  console.error('Game file not found: ' + src + '\nPass the path: node build.mjs /path/to/cotorra/index.html');
  process.exit(1);
}
const h = readFileSync(src, 'utf8');
const srcHash = createHash('sha256').update(h).digest('hex').slice(0, 12);

// 1. hooks: each one exactly once, inside the game
const missing = HOOKS.filter(k => h.split(marker(k.ev)).length - 1 !== 1);
if (missing.length) {
  throw new Error('The game is missing app hooks (or has them twice): ' + missing.map(k => k.ev).join(', ') +
    '\nRun: node tools/add-hooks.mjs   (it adds them back). Each one is one line, for example:\n  ' +
    HOOK(missing[0].ev, missing[0].data));
}

// 2. the same check the app runs on a live copy
const loaderSrc = readFileSync(join(root, 'src', 'loader.js'), 'utf8');
const ctx = vm.createContext({});
vm.runInContext(loaderSrc, ctx, { filename: 'loader.js' });
const why = ctx.VGL.check(h);
if (why) throw new Error('The app loader would reject this game: ' + why + '\nFix the game (or src/loader.js) before building.');
if (!/<link href="https:\/\/fonts\.googleapis\.com\/css2\?[^"]*family=Fredoka:wght@500;700[^"]*" rel="stylesheet">/.test(h))
  throw new Error('app build: the game no longer loads Fredoka 500;700 from Google Fonts. Update tools/fetch-fonts.mjs and the fixup in src/loader.js.');
const fixed = ctx.VGL.fixup(h);
if (/fonts\.googleapis\.com/.test(fixed) || !fixed.includes('<script src="app-native.js"></script>')) throw new Error('app build: loader fixup did not apply (fonts or app-native.js)');

// 3. write www/
const www = join(root, 'www');
rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
cpSync(join(root, 'src', 'index.html'), join(www, 'index.html'));
if (loaderSrc.split("'__VG_BUILD__'").length !== 2) throw new Error('src/loader.js: BUILD placeholder not found');
writeFileSync(join(www, 'loader.js'), loaderSrc.replace("'__VG_BUILD__'", JSON.stringify(srcHash)));
writeFileSync(join(www, 'game.html'), h);
cpSync(join(root, 'src', 'app-native.js'), join(www, 'app-native.js'));
cpSync(join(root, 'assets', 'fonts'), join(www, 'fonts'), { recursive: true });
writeFileSync(join(www, 'build-info.json'), JSON.stringify({ source: relative(root, src), sourceSha256: srcHash, builtAt: new Date().toISOString() }, null, 2) + '\n');
console.log(`www/ built from ${src} (sha ${srcHash}, ${(h.length / 1e6).toFixed(1)} MB, hooks ok, loader check ok). Next: npx cap sync ios`);
