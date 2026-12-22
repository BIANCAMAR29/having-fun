// Downloads the Fredoka web font the game uses (Google Fonts, SIL Open Font License)
// into assets/fonts so the app works with no internet. Run once, or when the game
// changes its font link:  node tools/fetch-fonts.mjs
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'assets', 'fonts');
const CSS_URL = 'https://fonts.googleapis.com/css2?family=Fredoka:wght@500;700&display=swap';
// a Safari user agent makes Google answer with woff2
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

await mkdir(out, { recursive: true });
let css = await (await fetch(CSS_URL, { headers: { 'User-Agent': UA } })).text();
const urls = [...new Set([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.woff2)\)/g)].map(m => m[1]))];
if (!urls.length) throw new Error('no woff2 urls found in Google Fonts css');
for (const u of urls) {
  const name = 'fredoka-' + u.split('/').pop();
  const buf = Buffer.from(await (await fetch(u)).arrayBuffer());
  await writeFile(join(out, name), buf);
  css = css.split(u).join(name);
  console.log('saved', name, buf.length, 'bytes');
}
await writeFile(join(out, 'fredoka.css'), '/* Fredoka by Milena Brandão, SIL Open Font License 1.1, from Google Fonts. Bundled for offline play. */\n' + css);
console.log('wrote assets/fonts/fredoka.css');
