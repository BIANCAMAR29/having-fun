// The five app hooks that live inside the game (cotorra/index.html).
// Each one is a single guarded line: on the web window.__vgN does not exist, so it does nothing.
// In the iOS app, app-native.js defines window.__vgN and reacts (haptics, Game Center ...).
// Data shapes are what app-native.js reads; do not change them without changing it too.
export const HOOK = (ev, data) => `try{window.__vgN&&window.__vgN('${ev}',${data})}catch(e){}`;
export const marker = (ev) => `window.__vgN&&window.__vgN('${ev}',`;

// API version of the hook contract. The game declares it in <meta name="vg-app-api" content="1">,
// the app loader only boots a game whose number it understands (src/loader.js, API).
export const API = 1;
export const API_META = `<meta name="vg-app-api" content="${API}">`;

// where add-hooks puts each one (only used when a hook is missing)
export const HOOKS = [
  { ev: 'over', data: '{score:score,best:best,nb:nb,mode:mode,place:place}',
    find: 'try{evtOver(nb)}catch(e){}try{window.gJu&&gJu.over(nb,score)}catch(e){}}', at: -1 },   // end of die(), before its closing }
  { ev: 'pass', data: '{score:score}', find: 'score+=pw.pit?2:1;pop=1;plink();', at: 0 },
  { ev: 'banner', data: '{s:s}', find: 'function banner(s){banners.push({s:sfT(s),l:170});', at: 0 },
  { ev: 'medal', data: '{id:id}', find: "' ¡Medalla! '+n)}}}", at: -3, pre: ';' },                            // right after banner(...)
  { ev: 'flap', data: '{st:st}', find: 'function flap(){', at: 0 },
];
