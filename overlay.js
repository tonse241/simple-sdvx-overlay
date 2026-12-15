(async () => {
/* ===== Configuração =====
   No app, os valores vêm do config.txt (ao lado do .exe). Aqui ficam só os padrões,
   usados também ao abrir este arquivo direto no navegador. */
const DEFAULTS = {
  keys: { bt: ['d', 'f', 'j', 'k'], fx: ['c', 'm'] },
  trailSpeed: 0.62, trailHeight: 340, fxTrailWidth: 178,
  showKps: true, panel: true,
  btColor: '#2fdcff', fxColor: '#ffa23a', laserLeftColor: '#2fdcff', laserRightColor: '#ff2fa3',
  warnings: []
};
let user = {};
try { if (window.sdvx) user = await window.sdvx.getConfig(); } catch (_) {}
const C = Object.assign({}, DEFAULTS, user);
const CFG = { bt: C.keys.bt, fx: C.keys.fx, speed: C.trailSpeed, panel: C.panel,
              fxTrailW: C.fxTrailWidth, laneW: 84, gap: 10 };

/* ----- cores ----- */

const root = document.documentElement.style;
let opacity,alpha;
function applyStyle(){
opacity = C.fillOpacity ?? 30;
const pressedOpacity = Math.min(100, opacity + Math.min(20,opacity));
alpha = Math.round(opacity * 255 / 100).toString(16).padStart(2,'0');
root.setProperty('--fill',opacity+'%');
root.setProperty('--pressed-fill',pressedOpacity+'%');
root.setProperty('--bt-glow', C.btColor);
root.setProperty('--fx-glow', C.fxColor);
root.setProperty('--line', C.laserRightColor);
root.setProperty('--left', C.laserLeftColor);
root.setProperty('--th', C.trailHeight + 'px');

document.body.classList[C.showKps?'remove':'add']('nokps');
document.body.style.background = C.chroma || location.search.includes('chroma') ? '#00ff00' : 'transparent';
document.getElementById('cab').classList[C.panel?'remove':'add']('nopanel');
}
applyStyle();
const knobs=[];
if (C.warnings && C.warnings.length) {
  const w = document.getElementById('warn');
  w.textContent = 'config.txt:\n' + C.warnings.join('\n');
  w.style.display = 'block';
  setTimeout(() => { w.style.display = 'none'; }, 12000);
}

if ((C.mouseLasers || C.profiles?.digital || (C.profiles && C.profiles.mode!=='mouse')) && window.sdvx?.onLaser) {
  document.querySelector('.dirs').classList.add('knobs');
  const channels = ['l','r'].map((side,i) => {
    const vol = document.createElement('div');
    vol.className = 'vol ' + side;
    const rotor = document.createElement('div');
    rotor.className = 'rotor';
    if (C.profiles?.digital) rotor.style.transition = 'none';
    vol.append(rotor);
    let angle = 0;
    knobs.push({vol,rotor});
    const color = i ? C.laserRightColor : C.laserLeftColor;
    vol.style.setProperty('--accent', color);
    document.querySelector('.dirs').append(vol);
    let timer;
    return delta => {
      const dir = Math.sign(delta);
      if (!dir) return; // The other axis has its own decay timer.
      // Keep the angle continuous across 360 degrees so the marker never jumps back.
      angle += C.profiles ? delta : delta * (C.knobSpeed ?? 1.5);
      rotor.style.transform = 'rotate(' + angle + 'deg)';
      vol.dataset.dir = dir;
      clearTimeout(timer);
      timer = setTimeout(() => {
        delete vol.dataset.dir;
      }, C.mouseHold);
    };
  });
  window.sdvx.onLaser(d => {
    if (d) { channels[0](d[0]); channels[1](d[1]); }
    else {
      const warning = document.getElementById('warn');
      warning.textContent = 'Input stopped. Press F1 and save to retry.';
      warning.style.display = 'block';
    }
  });
}

/* ----- teclas ----- */
const LABELS = { space: 'SPC', arrowleft: '←', arrowright: '→', arrowup: '↑', arrowdown: '↓', escape: 'ESC',
  backspace: 'BKSP', enter: 'ENT', shift: 'SHIFT', shiftright: 'SHIFT', ctrl: 'CTRL', ctrlright: 'CTRL',
  alt: 'ALT', altright: 'ALT', semicolon: ';', comma: ',', period: '.', slash: '/', minus: '-',
  equal: '=', quote: "'", backquote: '`', bracketleft: '[', bracketright: ']', backslash: '\\' };
const label = n => C.profiles && C.profiles.mode!=='mouse' ? n.toUpperCase() : LABELS[n] || n.replace('numpad', 'N').toUpperCase();

const pad = document.getElementById('pad');

const keys = Object.create(null);      // tecla -> estado
const bars = [];      // barras em movimento
const presses = [];   // timestamps para KPS

function laneX(i){ return i * (CFG.laneW + CFG.gap); }
const totalW = 4 * CFG.laneW + 3 * CFG.gap;

function makeKey(k, type, x, w){
  const el = document.createElement('div');
  el.className = 'key ' + type;
  el.style.left = x + 'px';
  styleKey(el,k,type);
  pad.appendChild(el);
  keys[k] = { el, type, x, w, bar: null, down: false };
}
function styleKey(el,k,type){
  el.classList.remove('filled-key');
  const t = label(k), size = t.length >= 5 ? 'xs' : t.length >= 3 ? 's' : '';
  if (C.coloredFill) {
    el.classList.add('filled-key');
    const hex = type === 'bt' ? C.btColor : C.fxColor;
    const [r,g,b] = hex.slice(1).match(/../g).map(v => parseInt(v,16));
    const light = (.299*r + .587*g + .114*b) * opacity / 100 >= 105;
    el.style.setProperty('--ink', light ? '#05070b' : '#fff');
    el.style.setProperty('--halo', light ? '#ffffff55' : '#000b');
  }
  if (C.showLabels !== false) {
    const face=document.createElement('div'),caption=document.createElement('span');
    face.className='face';
    caption.className='k '+size;
    caption.textContent=t;
    face.append(caption);
    el.replaceChildren(face);
  }else el.textContent='';
}
CFG.bt.forEach((k, i) => makeKey(k, 'bt', laneX(i), CFG.laneW));
// FX centralizados entre BT1/BT2 e BT3/BT4
const fxW = 96;
const fxCenters = [laneX(1) - CFG.gap / 2, laneX(3) - CFG.gap / 2];
CFG.fx.forEach((k, i) => makeKey(k, 'fx', fxCenters[i] - fxW / 2, fxW));

function press(k){
  const s = keys[k]; if (!s || s.down) return;
  s.down = true;
  s.el.classList.add('on');
  const t = performance.now();
  presses.push(t);
  s.bar = { s, t0: t, t1: null };
  bars.push(s.bar);
  scheduleDraw();
}
function release(k){
  const s = keys[k]; if (!s || !s.down) return;
  s.down = false; s.el.classList.remove('on');
  if (s.bar) s.bar.t1 = performance.now();
  s.bar = null;
}
if (!window.sdvx) {
addEventListener('keydown', e => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (keys[k]) { e.preventDefault(); press(k); }
});
addEventListener('keyup', e => release(e.key.toLowerCase()));
addEventListener('blur', () => { for (const k in keys) release(k); });
}
if (window.sdvx) {
  document.documentElement.classList.add('electron');
  window.sdvx.onKey(m => (m.t === 'down' ? press(m.k) : release(m.k)));
}

/* ===== Barras que sobem ===== */
const cv = document.getElementById('trail');
const ctx = cv.getContext('2d');
let H = C.trailHeight;
function resizeTrail(){
const dpr = window.devicePixelRatio || 1;
cv.width = totalW * dpr; cv.height = H * dpr;
ctx.scale(dpr, dpr);
}
resizeTrail();
addEventListener('resize',resizeTrail);
const barColors = {bt:C.btColor,fx:C.fxColor};
const kpsValue = document.getElementById('kps');
window.sdvx?.onConfig?.(next=>{
  const remap=JSON.stringify(next.keys)!==JSON.stringify(C.keys)||next.profiles.mode!==C.profiles?.mode;
  Object.assign(C,next);
  Object.assign(CFG,{bt:C.keys.bt,fx:C.keys.fx,speed:C.trailSpeed,fxTrailW:C.fxTrailWidth});
  applyStyle();
  knobs.forEach(({vol,rotor},i)=>{
    rotor.style.transition=C.profiles.digital?'none':'';
    vol.style.setProperty('--accent',i?C.laserRightColor:C.laserLeftColor);
  });
  if(remap){
    for(const k of Object.keys(keys)){release(k);delete keys[k]}
    pad.replaceChildren();
    CFG.bt.forEach((k,i)=>makeKey(k,'bt',laneX(i),CFG.laneW));
    CFG.fx.forEach((k,i)=>makeKey(k,'fx',fxCenters[i]-fxW/2,fxW));
  }else for(const [k,s] of Object.entries(keys))styleKey(s.el,k,s.type);
  barColors.bt=C.btColor;barColors.fx=C.fxColor;
  if(H!==C.trailHeight){H=C.trailHeight;resizeTrail()}
});
let lastKps = 0, pendingFrame=false;
function scheduleDraw(){
  if(pendingFrame)return;
  pendingFrame=true;
  requestAnimationFrame(draw);
}
function draw(now){
  pendingFrame=false;
  ctx.clearRect(0, 0, totalW, H);
  // FX primeiro (atrás), depois BT
  for (const pass of ['fx', 'bt']) {
    const col = barColors[pass];
    for (const b of bars) {
      if (b.s.type !== pass) continue;
      const top = H - (now - b.t0) * CFG.speed;
      const bottom = b.t1 ? H - (now - b.t1) * CFG.speed : H;
      if (bottom <= 0) continue;
      const isFx = pass === 'fx';
      const w = isFx ? CFG.fxTrailW : CFG.laneW - 14;
      const cx = isFx ? b.s.x + b.s.w / 2 : b.s.x + CFG.laneW / 2;
      // Keep the original top beyond the canvas to avoid a pinned outline.
      const height = Math.max(3, bottom - top);
      const edge = Math.min(1.5,height / 2);
      ctx.beginPath();
      ctx.roundRect(cx-w/2+edge/2,bottom-height+edge/2,w-edge,height-edge,4);
      ctx.shadowBlur = 0;
      ctx.fillStyle = C.coloredFill ? col + alpha : isFx ? 'rgba(0,0,0,.78)' : 'rgba(0,0,0,.86)';
      ctx.fill();
      ctx.lineWidth = edge;
      ctx.strokeStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 4;
      ctx.stroke();
    }
  }
  ctx.shadowBlur = 0;
  for (let i = bars.length - 1; i >= 0; i--) {
    const b = bars[i];
    if (b.t1 && H - (now - b.t1) * CFG.speed <= 0) bars.splice(i, 1);
  }
  while (presses.length && now - presses[0] > 1000) presses.shift();
  if (lastKps !== presses.length) {
    lastKps = presses.length;
    kpsValue.textContent = String(lastKps);
  }
  if(bars.length||presses.length)scheduleDraw();
}
})();
