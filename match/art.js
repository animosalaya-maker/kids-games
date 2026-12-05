/* «حلويات بوبو» — every picture is drawn here with canvas paths (no image files). Our own designs:
   six sweets with little faces, each ONE colour (in light and dark shades of it) and each a different SHAPE,
   so kids who mix up colours can still tell them apart:
     0 strawberry (red, rounded heart-drop)   1 lemon drop (yellow, pointed oval)   2 blueberry (blue, round with a crown)
     3 mint leaf (green, leaf)                 4 orange slice (orange, half moon)    5 grape (purple, a little bunch)
   Specials: arrow blaster (white arrow tips stick out of the sweet), bomb (a sweet on a white-edged burst),
   star (ONE gold star — never many colours). Acorn = the ingredient, cookie crate = the blocker, ice = a pale blue tile. */

/* older Android WebViews have no roundRect */
if(typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect){
  CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r){ r = Math.min(+r || 0, w / 2, h / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); return this; };
}

export const PAL = [
  { b:'#ff4d6a', l:'#ffa3b3', d:'#c01f42' },
  { b:'#ffd23a', l:'#fff3a6', d:'#c99200' },
  { b:'#4a86ff', l:'#a8c6ff', d:'#2149bd' },
  { b:'#2fc97a', l:'#97f2c2', d:'#138a4f' },
  { b:'#ff8a1f', l:'#ffc788', d:'#c45600' },
  { b:'#a35ef0', l:'#d6b2ff', d:'#6629b5' }
];
export const GOLD = { b:'#ffc61a', l:'#fff4a3', d:'#b87800' };
export const NAMES = [
  ['فراولة', 'Strawberry', 'Çilek'], ['ليمونة', 'Lemon drop', 'Limon şekeri'], ['توتة', 'Blueberry', 'Yaban mersini'],
  ['ورقة نعنع', 'Mint leaf', 'Nane yaprağı'], ['شريحة برتقال', 'Orange slice', 'Portakal dilimi'], ['عنب', 'Grape', 'Üzüm']
];

function shapePath(x, t){
  x.beginPath();
  switch(t){
    case 0:
      x.moveTo(0, 42); x.bezierCurveTo(-28, 32, -44, 4, -40, -12); x.bezierCurveTo(-36, -32, -14, -36, 0, -28);
      x.bezierCurveTo(14, -36, 36, -32, 40, -12); x.bezierCurveTo(44, 4, 28, 32, 0, 42); break;
    case 1:
      x.moveTo(-47, 0); x.bezierCurveTo(-40, -36, 40, -36, 47, 0); x.bezierCurveTo(40, 36, -40, 36, -47, 0); break;
    case 2:
      x.arc(0, 3, 38, 0, Math.PI * 2); break;
    case 3:
      x.moveTo(0, -47); x.bezierCurveTo(38, -26, 38, 26, 0, 47); x.bezierCurveTo(-38, 26, -38, -26, 0, -47); break;
    case 4:
      x.moveTo(-44, 16); x.arc(0, 16, 44, Math.PI, 0); x.closePath(); break;
    case 5:
      for(const [cx, cy] of GRAPES){ x.moveTo(cx + 17, cy); x.arc(cx, cy, 17, 0, Math.PI * 2); } break;
  }
}
const GRAPES = [[-23, -18], [0, -22], [23, -18], [-12, 5], [12, 5], [0, 27]];
function face(x, fx, fy, k, pal){
  k = k || 1;
  x.fillStyle = '#2b1830';
  x.beginPath(); x.ellipse(fx - 12 * k, fy, 5.2 * k, 6.4 * k, 0, 0, Math.PI * 2); x.ellipse(fx + 12 * k, fy, 5.2 * k, 6.4 * k, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#fff';
  x.beginPath(); x.arc(fx - 10.4 * k, fy - 2.4 * k, 2 * k, 0, Math.PI * 2); x.arc(fx + 13.6 * k, fy - 2.4 * k, 2 * k, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#2b1830'; x.lineWidth = 3.2 * k; x.lineCap = 'round';
  x.beginPath(); x.arc(fx, fy + 5 * k, 7 * k, .2 * Math.PI, .8 * Math.PI); x.stroke();
  if(pal){ x.fillStyle = pal.l; x.globalAlpha = .75; x.beginPath(); x.arc(fx - 21 * k, fy + 7 * k, 4.5 * k, 0, Math.PI * 2); x.arc(fx + 21 * k, fy + 7 * k, 4.5 * k, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1; }
}
function body(x, t, pal){
  const g = x.createRadialGradient(-16, -20, 4, 0, 0, 52);
  g.addColorStop(0, pal.l); g.addColorStop(.45, pal.b); g.addColorStop(1, pal.d);
  x.save();
  if(t === 1) x.rotate(-.2);
  if(t === 3) x.rotate(.62);
  shapePath(x, t);
  x.fillStyle = g; x.fill();
  x.lineWidth = 4.5; x.strokeStyle = pal.d; x.lineJoin = 'round'; x.stroke();
  /* details in the same colour family */
  x.save(); shapePath(x, t); x.clip();
  if(t === 0){ x.fillStyle = pal.l; for(const [sx, sy] of [[-20, -6], [0, 2], [20, -6], [-12, 16], [12, 16], [0, 28], [-26, -18], [26, -18]]){ x.beginPath(); x.ellipse(sx, sy, 2.4, 3.6, 0, 0, Math.PI * 2); x.fill(); } }
  if(t === 3){ x.strokeStyle = pal.d; x.globalAlpha = .55; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -40); x.lineTo(0, 40); for(const y of [-20, 0, 20]){ x.moveTo(0, y + 6); x.lineTo(-16, y - 8); x.moveTo(0, y + 6); x.lineTo(16, y - 8); } x.stroke(); x.globalAlpha = 1; }
  if(t === 4){ x.strokeStyle = pal.l; x.lineWidth = 3; x.globalAlpha = .9; x.beginPath(); for(let k = 1; k < 6; k++){ const a = Math.PI + k * Math.PI / 6; x.moveTo(0, 14); x.lineTo(Math.cos(a) * 34, 16 + Math.sin(a) * 34); } x.stroke();
    x.lineWidth = 6; x.strokeStyle = pal.d; x.globalAlpha = .45; x.beginPath(); x.arc(0, 16, 40, Math.PI, 0); x.stroke(); x.globalAlpha = 1; }
  /* gloss */
  x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.ellipse(-16, -22, 11, 6, -.6, 0, Math.PI * 2); x.fill();
  x.restore();
  if(t === 0){ x.fillStyle = pal.d; x.beginPath(); for(let k = 0; k < 4; k++){ const a = -Math.PI / 2 + (k - 1.5) * .55; x.moveTo(0, -30); x.quadraticCurveTo(Math.cos(a) * 12 - 6, -30 + Math.sin(a) * 12, Math.cos(a) * 20, -30 + Math.sin(a) * 9); x.quadraticCurveTo(Math.cos(a) * 8 + 6, -28, 0, -30); } x.fill(); }
  if(t === 2){ x.fillStyle = pal.d; star(x, 0, -30, 10, 4.5, 5); x.fill(); }
  if(t === 5){ x.strokeStyle = pal.d; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, -38); x.quadraticCurveTo(4, -46, 10, -47); x.stroke(); }
  x.restore();
  const fy = t === 4 ? -2 : t === 5 ? -4 : t === 0 ? 2 : 0;
  face(x, 0, fy, t === 5 ? .9 : 1, pal);
}
export function star(x, cx, cy, ro, ri, n){
  x.beginPath();
  for(let k = 0; k < n * 2; k++){ const r = k & 1 ? ri : ro, a = -Math.PI / 2 + k * Math.PI / n; const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r; k ? x.lineTo(px, py) : x.moveTo(px, py); }
  x.closePath();
}
function arrowTips(x, dir, col){
  x.save(); if(dir === 'v') x.rotate(Math.PI / 2);
  x.fillStyle = '#fff'; x.strokeStyle = col; x.lineWidth = 4; x.lineJoin = 'round';
  x.beginPath();
  x.moveTo(-50, 0); x.lineTo(-30, -17); x.lineTo(-30, -7); x.lineTo(30, -7); x.lineTo(30, -17); x.lineTo(50, 0); x.lineTo(30, 17); x.lineTo(30, 7); x.lineTo(-30, 7); x.lineTo(-30, 17); x.closePath();
  x.fill(); x.stroke(); x.restore();
}
function goldStar(x){
  const g = x.createRadialGradient(-10, -16, 3, 0, 0, 50); g.addColorStop(0, GOLD.l); g.addColorStop(.5, GOLD.b); g.addColorStop(1, '#e09a00');
  x.save(); x.shadowColor = 'rgba(255,198,26,.9)'; x.shadowBlur = 12;
  star(x, 0, 3, 49, 22, 5); x.lineJoin = 'round'; x.fillStyle = g; x.fill(); x.restore();
  star(x, 0, 3, 49, 22, 5); x.lineJoin = 'round'; x.lineWidth = 4.5; x.strokeStyle = GOLD.d; x.stroke();
  x.fillStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.ellipse(-9, -14, 8, 4, -.7, 0, Math.PI * 2); x.fill();
  face(x, 0, 6, .85, null);
}
function acorn(x){
  const g = x.createRadialGradient(-12, 0, 3, 0, 10, 46); g.addColorStop(0, '#f2c28a'); g.addColorStop(.5, '#cf8a45'); g.addColorStop(1, '#94541f');
  x.beginPath(); x.moveTo(-34, -8); x.bezierCurveTo(-36, 24, -14, 44, 0, 46); x.bezierCurveTo(14, 44, 36, 24, 34, -8); x.closePath();
  x.fillStyle = g; x.fill(); x.lineWidth = 4; x.strokeStyle = '#7a4318'; x.stroke();
  x.beginPath(); x.moveTo(-40, -6); x.bezierCurveTo(-40, -34, 40, -34, 40, -6); x.quadraticCurveTo(0, 2, -40, -6); x.closePath();
  x.fillStyle = '#8a4f22'; x.fill(); x.stroke();
  x.save(); x.clip(); x.strokeStyle = 'rgba(255,220,170,.35)'; x.lineWidth = 2.5; x.beginPath(); for(let k = -48; k < 48; k += 11){ x.moveTo(k, -34); x.lineTo(k + 24, 0); x.moveTo(k + 24, -34); x.lineTo(k, 0); } x.stroke(); x.restore();
  x.strokeStyle = '#7a4318'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, -28); x.quadraticCurveTo(2, -40, 10, -43); x.stroke();
  face(x, 0, 16, .85, { l:'#ffb98a' });
}
function cookie(x, hp){
  const one = (ox, oy, s) => {
    x.save(); x.translate(ox, oy); x.scale(s, s);
    x.beginPath(); x.roundRect(-44, -44, 88, 88, 16);
    const g = x.createLinearGradient(0, -44, 0, 44); g.addColorStop(0, '#f6cf8c'); g.addColorStop(1, '#d99a4c');
    x.fillStyle = g; x.fill(); x.lineWidth = 5; x.strokeStyle = '#a8662a'; x.stroke();
    x.beginPath(); x.roundRect(-34, -34, 68, 68, 10); x.lineWidth = 3; x.strokeStyle = 'rgba(168,102,42,.45)'; x.stroke();
    x.fillStyle = '#a8662a'; for(const a of [-18, 0, 18]) for(const b of [-18, 0, 18]){ x.beginPath(); x.arc(a, b, 3.6, 0, Math.PI * 2); x.fill(); }
    x.restore();
  };
  if(hp >= 2){ one(5, 6, .9); one(-3, -3, .9); x.fillStyle = '#fff'; x.strokeStyle = '#a8662a'; x.lineWidth = 3; x.beginPath(); x.arc(28, 28, 12, 0, Math.PI * 2); x.fill(); x.stroke(); x.fillStyle = '#a8662a'; x.font = '900 17px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('2', 28, 29); }
  else one(0, 0, 1);
}
function iceTile(x, n){
  x.beginPath(); x.roundRect(-48, -48, 96, 96, 14);
  x.fillStyle = n >= 2 ? 'rgba(96,178,240,.82)' : 'rgba(160,218,255,.7)'; x.fill();
  x.lineWidth = 4; x.strokeStyle = 'rgba(255,255,255,.9)'; x.stroke();
  x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 5; x.lineCap = 'round';
  x.beginPath(); x.moveTo(-34, -14); x.lineTo(-14, -34); x.moveTo(-34, 4); x.lineTo(4, -34); if(n >= 2){ x.moveTo(14, 34); x.lineTo(34, 14); } x.stroke();
}
/* draw one sprite (100×100 design units) into a canvas of px×px */
export function sprite(kind, t, px, hp){
  const cv = document.createElement('canvas'); cv.width = cv.height = Math.max(8, Math.round(px));
  const x = cv.getContext('2d'); x.translate(cv.width / 2, cv.height / 2); x.scale(cv.width / 112, cv.width / 112);
  const pal = PAL[t] || PAL[0];
  if(kind === 'n') body(x, t, pal);
  else if(kind === 'h' || kind === 'v'){
    x.save(); x.shadowColor = 'rgba(255,255,255,.95)'; x.shadowBlur = 10; arrowTips(x, kind, pal.d); x.restore();
    x.save(); x.scale(.8, .8); body(x, t, pal); x.restore();
  }else if(kind === 'b'){
    x.save(); x.shadowColor = pal.l; x.shadowBlur = 10; star(x, 0, 0, 52, 36, 8); x.fillStyle = pal.l; x.fill(); x.restore();
    star(x, 0, 0, 52, 36, 8); x.lineJoin = 'round'; x.lineWidth = 5; x.strokeStyle = '#fff'; x.stroke();
    x.save(); x.scale(.74, .74); body(x, t, pal); x.restore();
  }else if(kind === 's') goldStar(x);
  else if(kind === 'i') acorn(x);
  else if(kind === 'c') cookie(x, hp || 1);
  else if(kind === 'ice') iceTile(x, t);
  return cv;
}
/* the four helpers (boosters), each one colour */
export function boosterIcon(k, px){
  const cv = document.createElement('canvas'); cv.width = cv.height = px;
  const x = cv.getContext('2d'); x.translate(px / 2, px / 2); x.scale(px / 100, px / 100);
  x.lineJoin = 'round'; x.lineCap = 'round';
  if(k === 'hammer'){
    x.rotate(-.65);
    x.fillStyle = '#c98a4a'; x.strokeStyle = '#7a4318'; x.lineWidth = 4;
    x.beginPath(); x.roundRect(-6, -10, 12, 52, 6); x.fill(); x.stroke();
    x.beginPath(); x.roundRect(-30, -36, 60, 30, 10); x.fillStyle = '#e0a463'; x.fill(); x.stroke();
    x.fillStyle = 'rgba(255,255,255,.45)'; x.beginPath(); x.roundRect(-24, -32, 30, 8, 4); x.fill();
  }else if(k === 'shuffle'){
    x.strokeStyle = '#2e7cf0'; x.lineWidth = 11; x.fillStyle = '#2e7cf0';
    x.beginPath(); x.arc(0, 0, 28, -2.6, .1); x.stroke(); x.beginPath(); x.arc(0, 0, 28, .55, 3.25); x.stroke();
    const head = a => { const cx = Math.cos(a) * 28, cy = Math.sin(a) * 28; x.save(); x.translate(cx, cy); x.rotate(a + Math.PI / 2); x.beginPath(); x.moveTo(12, 0); x.lineTo(-6, -11); x.lineTo(-6, 11); x.closePath(); x.fill(); x.restore(); };
    head(.1); head(3.25);
  }else if(k === 'moves'){
    x.beginPath(); x.arc(0, 0, 40, 0, Math.PI * 2); x.fillStyle = '#25b866'; x.fill(); x.lineWidth = 5; x.strokeStyle = '#137a3f'; x.stroke();
    x.fillStyle = '#fff'; x.font = '900 40px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('+5', 0, 3);
  }else if(k === 'row'){
    x.fillStyle = '#ff8a1f'; x.strokeStyle = '#b85400'; x.lineWidth = 4;
    for(const cx of [-26, 0, 26]){ x.beginPath(); x.roundRect(cx - 10, -10, 20, 20, 5); x.fill(); x.stroke(); }
    x.strokeStyle = '#b85400'; x.lineWidth = 6; x.beginPath(); x.moveTo(-44, -26); x.lineTo(44, -26); x.stroke();
    x.fillStyle = '#b85400'; x.beginPath(); x.moveTo(48, -26); x.lineTo(36, -35); x.lineTo(36, -17); x.closePath(); x.fill(); x.beginPath(); x.moveTo(-48, -26); x.lineTo(-36, -35); x.lineTo(-36, -17); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(-44, 26); x.lineTo(44, 26); x.stroke();
    x.beginPath(); x.moveTo(48, 26); x.lineTo(36, 17); x.lineTo(36, 35); x.closePath(); x.fill(); x.beginPath(); x.moveTo(-48, 26); x.lineTo(-36, 17); x.lineTo(-36, 35); x.closePath(); x.fill();
  }
  return cv;
}
