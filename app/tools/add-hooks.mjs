// Puts the five app hooks into the game itself, once. Safe to run again (skips what is there).
//   node tools/add-hooks.mjs [path/to/cotorra/index.html]
// Each hook is one guarded line, a no-op on the web. See LIVE_UPDATES.md.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOOK, HOOKS, marker, API_META } from '../src/hooks.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = resolve(process.argv[2] || join(root, '..', 'cotorra', 'index.html'));
let h = readFileSync(file, 'utf8');
const before = h;
let added = [];
for (const k of HOOKS) {
  const have = h.split(marker(k.ev)).length - 1;
  if (have === 1) continue;
  if (have > 1) throw new Error(`hook "${k.ev}" is in the game ${have} times (expected 1). Remove the extra one.`);
  const n = h.split(k.find).length - 1;
  if (n !== 1) throw new Error(`hook "${k.ev}": spot "${k.find}" found ${n} times (expected 1). Add the line by hand: ${HOOK(k.ev, k.data)}`);
  const i = h.indexOf(k.find) + k.find.length + k.at;
  h = h.slice(0, i) + (k.pre || '') + HOOK(k.ev, k.data) + h.slice(i);
  added.push(k.ev);
}
if (!/<meta name="vg-app-api" content="\d+">/.test(h)) {
  const a = '<meta charset="utf-8">\n';
  if (h.split(a).length !== 2) throw new Error('could not place the vg-app-api meta (no single <meta charset="utf-8">)');
  h = h.replace(a, a + '<!-- iOS app: keep this meta and the window.__vgN lines (app/LIVE_UPDATES.md) -->\n' + API_META + '\n');
  added.push('api meta');
}
if (h !== before) { writeFileSync(file, h); console.log('added: ' + added.join(', ') + ' in ' + file); }
else console.log('all hooks already in ' + file);
