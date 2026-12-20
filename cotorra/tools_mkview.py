# builds explorar.html: the same game, but as a map viewer (no obstacles, no dying)
import re,sys,os
d=os.path.dirname(os.path.abspath(__file__))
s=open(os.path.join(d,'index.html')).read()
def R(a,b):
    global s
    assert s.count(a)==1,a[:60];s=s.replace(a,b)
R("cv.addEventListener('pointerdown',e=>{e.preventDefault();unlock();flap()});",
  "let vwDrag=null;cv.addEventListener('pointerdown',e=>{e.preventDefault();unlock();vwDrag=e.clientX;cv.setPointerCapture(e.pointerId)});cv.addEventListener('pointermove',e=>{if(vwDrag===null)return;const k=W/cv.getBoundingClientRect().width;VW.o-=(e.clientX-vwDrag)*k/6.3;vwDrag=e.clientX});cv.addEventListener('pointerup',()=>vwDrag=null);cv.addEventListener('pointercancel',()=>vwDrag=null);")
R("addEventListener('keydown',e=>{if(e.target.closest&&e.target.closest('input,button'))return;if(e.code==='Space'||e.code==='ArrowUp'){e.preventDefault();unlock();flap()}});",
  "addEventListener('keydown',e=>{if(e.code==='ArrowRight')VW.o+=12;if(e.code==='ArrowLeft')VW.o-=12});")
s,n=re.subn(r"dayC\+=\(\(place==='distrito'.*?\)\*\.02;","dayC=VW.d;",s);assert n==1
s,n=re.subn(r"dayC\+=\(score/DAY.*?\)\*\.02;","dayC=VW.d;",s);assert n<=1
s=s.replace("<title>","<title>Explorar · ",1)
css="""<style>#ov,#pl,#hud,.hud{display:none!important}
#vw{position:fixed;left:0;right:0;bottom:0;z-index:50;background:rgba(18,24,40,.92);color:#fff;font:600 13px Fredoka,system-ui,sans-serif;padding:8px 10px calc(8px + env(safe-area-inset-bottom));display:grid;gap:6px}
body{padding-bottom:178px!important;box-sizing:border-box}#vw button{flex-shrink:0}
#vw .maps{display:flex;gap:5px;overflow-x:auto;padding-bottom:2px}#vw button{font:inherit;border:0;border-radius:999px;padding:6px 11px;background:#2c3654;color:#fff;white-space:nowrap;cursor:pointer}
#vw button.on{background:#3fbf4a;color:#0b2410}#vw .row{display:flex;align-items:center;gap:8px}#vw input[type=range]{flex:1;accent-color:#3fbf4a}#vw .lbl{min-width:76px}
#vw .tip{opacity:.7;font-weight:400;font-size:11.5px}</style>
<div id="vw"><div class="maps" id="vwm"></div>
<div class="row"><span class="lbl" id="vwdl">☀️ Día</span><input type="range" id="vwd" min="0" max="1" step="0.005" value="0.3" aria-label="Hora del día"></div>
<div class="row"><span class="lbl">🎬 Velocidad</span><input type="range" id="vwv" min="0" max="5" step="0.1" value="1.2" aria-label="Velocidad"></div>
<div class="row"><button id="vwh">💚 Ocultar a Guayaba</button><button id="vwr">🎲 Otra variación</button><button id="vw0">⏮ Al principio</button></div>
<div class="tip">Arrastra el dibujo con el dedo pa' moverte, o pon la velocidad en 0 pa' pausar.</div></div>
<!--VWJS-->
const VW={d:.3,o:0,v:1.2,hide:false};
(()=>{const _step=step;step=function(){_step();if(st!=='ready'){st='ready'}VW.o+=VW.v*.35;oX=VW.o;sX=VW.o*6.3;cgSignX=230-sX;bird.y=VW.hide?-400:H*.3;bird.v=0;talk=null}
const M=document.getElementById('vwm'),go=p=>{place=p;reset();VW.o=0;for(const b of M.children)b.classList.toggle('on',b.dataset.p===p)};
const PS=[...document.querySelectorAll('#pl [data-p]')].map(b=>[b.dataset.p,b.dataset.n||b.textContent]);for(const[p,nm]of PS){const b=document.createElement('button');b.textContent=nm;b.dataset.p=p;b.onclick=()=>go(p);M.appendChild(b)}
const D=document.getElementById('vwd'),DL=document.getElementById('vwdl'),lab=v=>v<.12?'🌅 Amanecer':v<.48?'☀️ Día':v<.62?'🌇 Atardecer':v<.97?'🌙 Noche':'🌅 Amanecer';
D.oninput=()=>{VW.d=+D.value;DL.textContent=lab(VW.d)};document.getElementById('vwv').oninput=e=>VW.v=+e.target.value;
document.getElementById('vwh').onclick=e=>{VW.hide=!VW.hide;e.target.textContent=VW.hide?'💚 Mostrar a Guayaba':'💚 Ocultar a Guayaba'};
document.getElementById('vwh').textContent='💚 Ocultar a Guayaba';
document.getElementById('vwr').onclick=()=>{const o=VW.o;reset();VW.o=o};document.getElementById('vw0').onclick=()=>VW.o=0;
go(PS.some(q=>q[0]===place)?place:'yunque')})();
<!--/VWJS-->
"""
html,js=css.split('<!--VWJS-->');js=js.split('<!--/VWJS-->')[0]
a='reset();fit();S.textContent=fact();M.textContent=msg();requestAnimationFrame(loop);'
assert s.count(a)==1;s=s.replace(a,a+'\n'+js.replace('const M=document','const VM=document').replace('M.children','VM.children').replace('M.appendChild','VM.appendChild'))
i=s.find('<script>\n{');assert i>0
s=s[:i]+html+s[i:]
open(os.path.join(d,'explorar.html'),'w').write(s)
s=s.replace('<link rel="manifest"','<link rel="x-manifest"')
open(os.path.join(d,'explorar.html'),'w').write(s)
print('ok')
