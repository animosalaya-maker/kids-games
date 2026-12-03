/* «ثعابين بوبو»: the snake looks. Each look has at most TWO colours (owner rule): one plain colour, or a main colour with a
   second colour for dots, spots or scales; some have an animal head. Shading on a body ball is only lighter / darker of
   the same main colour. Looks are bought with coins earned in the game (no real money). */
export const SKINS = [
  { id:'mint',   n:['نعناع', 'Mint', 'Nane'],            c1:'#45d49a', c2:null,      pat:'solid',  head:'eyes',   price:0 },
  { id:'sky',    n:['سما', 'Sky', 'Gökyüzü'],             c1:'#4fb3f6', c2:null,      pat:'solid',  head:'eyes',   price:0 },
  { id:'sun',    n:['شمسة', 'Sunny', 'Güneşli'],          c1:'#ffc93d', c2:null,      pat:'solid',  head:'eyes',   price:30 },
  { id:'berry',  n:['توتة', 'Berry', 'Böğürtlen'],        c1:'#ff6f9f', c2:'#ffffff', pat:'dots',   head:'eyes',   price:50 },
  { id:'ocean',  n:['بحر', 'Ocean', 'Okyanus'],           c1:'#2f6fd6', c2:'#a8e6ff', pat:'dots',   head:'eyes',   price:60 },
  { id:'tiger',  n:['نمّور', 'Spotty', 'Benekli'],         c1:'#ff9a3c', c2:'#7a3f12', pat:'spots',  head:'eyes',   price:80 },
  { id:'grape',  n:['عنب', 'Grape', 'Üzüm'],              c1:'#8e5bf0', c2:'#d2c0ff', pat:'scales', head:'eyes',   price:100 },
  { id:'cat',    n:['قطقوط', 'Kitty', 'Kedicik'],          c1:'#ffa24a', c2:'#fff1dc', pat:'dots',   head:'cat',    price:150 },
  { id:'frog',   n:['ضفدوع', 'Froggy', 'Kurbağa'],         c1:'#5cc85a', c2:'#d3f7a6', pat:'spots',  head:'frog',   price:200 },
  { id:'cow',    n:['بقّورة', 'Moo', 'İnekçik'],           c1:'#f4f4f4', c2:'#2b2b2b', pat:'spots',  head:'cow',    price:250 },
  { id:'bunny',  n:['أرنوب', 'Bunny', 'Tavşancık'],        c1:'#ffc4dc', c2:'#ffffff', pat:'dots',   head:'bunny',  price:300 },
  { id:'dragon', n:['تنّين', 'Dragon', 'Ejderha'],         c1:'#e8493c', c2:'#ffcf3f', pat:'scales', head:'dragon', price:400 }
];
export const SKIN_IDS = SKINS.map(s => s.id);

/* lighter / darker of one colour (no hue change) */
export function shade(hex, k){
  const n = parseInt(hex.slice(1), 16); let r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
  if(k >= 0){ r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
  return '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
}
export function rgba(hex, a){ const n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }

/* pre-drawn body balls (drawImage is much faster than arcs + gradients for hundreds of segments) */
const SP = 64;
function ball(c1){
  const cv = document.createElement('canvas'); cv.width = cv.height = SP; const c = cv.getContext('2d'), m = SP / 2, r = SP / 2 - 2;
  const g = c.createRadialGradient(m - r * .3, m - r * .35, r * .1, m, m, r);
  g.addColorStop(0, shade(c1, .35)); g.addColorStop(.6, c1); g.addColorStop(1, shade(c1, -.28));
  c.fillStyle = g; c.beginPath(); c.arc(m, m, r, 0, 7); c.fill();
  return { cv, c, m, r };
}
function pattern(s){
  const b = ball(s.c1), c = b.c, m = b.m, r = b.r;
  c.fillStyle = s.c2;
  if(s.pat === 'dots'){ c.beginPath(); c.arc(m, m, r * .32, 0, 7); c.fill(); }
  else if(s.pat === 'spots'){
    c.beginPath(); c.ellipse(m - r * .15, m + r * .05, r * .5, r * .36, .6, 0, 7); c.fill();
    c.beginPath(); c.arc(m + r * .45, m - r * .42, r * .16, 0, 7); c.fill();
  }else if(s.pat === 'scales'){
    c.strokeStyle = s.c2; c.lineWidth = r * .16; c.lineCap = 'round';
    c.beginPath(); c.arc(m, m - r * .55, r * .78, Math.PI * .2, Math.PI * .8); c.stroke();
    c.beginPath(); c.arc(m, m + r * .1, r * .55, Math.PI * .25, Math.PI * .75); c.stroke();
  }
  return b.cv;
}
const cache = new Map();
/* sprites(i) → { a: plain ball, b: pattern ball (or null), glow } */
export function sprites(i){
  if(cache.has(i)) return cache.get(i);
  const s = SKINS[i] || SKINS[0];
  const glow = document.createElement('canvas'); glow.width = glow.height = SP; const gc = glow.getContext('2d');
  const gg = gc.createRadialGradient(SP / 2, SP / 2, 0, SP / 2, SP / 2, SP / 2);
  gg.addColorStop(0, rgba(s.c1, .55)); gg.addColorStop(1, rgba(s.c1, 0)); gc.fillStyle = gg; gc.fillRect(0, 0, SP, SP);
  const o = { a:ball(s.c1).cv, b:s.pat === 'solid' ? null : pattern(s), glow };
  cache.set(i, o);
  return o;
}
/* which segments wear the pattern */
export function patOn(pat, i){ return pat === 'scales' ? true : pat === 'dots' ? (i & 1) === 0 : pat === 'spots' ? (i * 7) % 5 < 2 : false; }

/* a dot of food: a soft glow + a bright core, cached per colour */
const dotCache = new Map();
export function dotSprite(col){
  let cv = dotCache.get(col); if(cv) return cv;
  cv = document.createElement('canvas'); cv.width = cv.height = 48; const c = cv.getContext('2d');
  const g = c.createRadialGradient(24, 24, 0, 24, 24, 24);
  g.addColorStop(0, '#ffffff'); g.addColorStop(.22, shade(col, .4)); g.addColorStop(.45, rgba(col, .55)); g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g; c.fillRect(0, 0, 48, 48);
  dotCache.set(col, cv); return cv;
}

/* the head, drawn at (0,0) facing +x, radius r. lx/ly: where the eyes look (unit, in head space) */
function eyes(c, r, lx, ly, ex = .42, ey = .42, er = .34){
  for(const s of [-1, 1]){
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(r * ex, s * r * ey, r * er, 0, 7); c.fill();
    c.fillStyle = '#1b2236'; c.beginPath(); c.arc(r * ex + lx * r * er * .45, s * r * ey + ly * r * er * .45, r * er * .55, 0, 7); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(r * ex + lx * r * er * .45 + r * er * .18, s * r * ey + ly * r * er * .45 - r * er * .18, r * er * .18, 0, 7); c.fill();
  }
}
export function drawHead(c, s, r, lx, ly){
  const k = s.head, c1 = s.c1, c2 = s.c2 || shade(c1, .5);
  // ears / horns behind the head ball
  if(k === 'cat'){
    c.fillStyle = shade(c1, -.12);
    for(const sd of [-1, 1]){ c.beginPath(); c.moveTo(-r * .3, sd * r * .45); c.lineTo(-r * .05, sd * r * 1.25); c.lineTo(r * .35, sd * r * .6); c.closePath(); c.fill(); }
  }else if(k === 'bunny'){
    for(const sd of [-1, 1]){ c.fillStyle = c1; c.beginPath(); c.ellipse(-r * .55, sd * r * .9, r * .75, r * .28, sd * .35, 0, 7); c.fill(); c.fillStyle = c2; c.beginPath(); c.ellipse(-r * .55, sd * r * .9, r * .5, r * .13, sd * .35, 0, 7); c.fill(); }
  }else if(k === 'cow'){
    c.fillStyle = '#f4f4f4';
    for(const sd of [-1, 1]){ c.beginPath(); c.moveTo(-r * .1, sd * r * .55); c.quadraticCurveTo(-r * .1, sd * r * 1.3, -r * .55, sd * r * 1.25); c.quadraticCurveTo(-r * .3, sd * r * .95, -r * .45, sd * r * .5); c.closePath(); c.fill(); }
  }else if(k === 'dragon'){
    c.fillStyle = c2;
    for(const sd of [-1, 1]){ c.beginPath(); c.moveTo(-r * .2, sd * r * .5); c.lineTo(-r * 1.1, sd * r * .95); c.lineTo(-r * .55, sd * r * .35); c.closePath(); c.fill(); }
  }
  // head ball
  const g = c.createRadialGradient(-r * .2, -r * .3, r * .1, 0, 0, r * 1.08);
  g.addColorStop(0, shade(c1, .35)); g.addColorStop(.6, c1); g.addColorStop(1, shade(c1, -.25));
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 1.08, 0, 7); c.fill();
  if(k === 'frog'){
    for(const sd of [-1, 1]){ c.fillStyle = c1; c.beginPath(); c.arc(r * .25, sd * r * .55, r * .5, 0, 7); c.fill(); }
    eyes(c, r, lx, ly, .3, .55, .36);
    c.strokeStyle = shade(c1, -.45); c.lineWidth = r * .1; c.lineCap = 'round'; c.beginPath(); c.arc(r * .35, 0, r * .45, -.7, .7); c.stroke();
    return;
  }
  if(k === 'cow'){
    c.fillStyle = c2; c.beginPath(); c.ellipse(-r * .35, -r * .35, r * .32, r * .24, .4, 0, 7); c.fill();
    c.fillStyle = '#ffc4d0'; c.beginPath(); c.ellipse(r * .78, 0, r * .36, r * .5, 0, 0, 7); c.fill();
    c.fillStyle = '#b05a6e'; for(const sd of [-1, 1]){ c.beginPath(); c.arc(r * .85, sd * r * .2, r * .07, 0, 7); c.fill(); }
    eyes(c, r, lx, ly, .3, .45, .28);
    return;
  }
  if(k === 'cat'){
    eyes(c, r, lx, ly, .4, .4, .3);
    c.fillStyle = '#ff8fa8'; c.beginPath(); c.moveTo(r * .9, 0); c.lineTo(r * .78, -r * .1); c.lineTo(r * .78, r * .1); c.closePath(); c.fill();
    c.strokeStyle = shade(c1, -.5); c.lineWidth = r * .05;
    for(const sd of [-1, 1]) for(const t of [-.15, .15]){ c.beginPath(); c.moveTo(r * .7, sd * r * .2); c.lineTo(r * 1.25, sd * r * (.35 + t)); c.stroke(); }
    return;
  }
  if(k === 'bunny'){
    eyes(c, r, lx, ly, .4, .4, .3);
    c.fillStyle = '#ff7fa6'; c.beginPath(); c.arc(r * .9, 0, r * .12, 0, 7); c.fill();
    c.fillStyle = '#ffffff'; c.fillRect(r * .72, -r * .12, r * .14, r * .24);
    return;
  }
  if(k === 'dragon'){
    c.fillStyle = c2; for(const sd of [-1, 1]){ c.beginPath(); c.arc(r * .85, sd * r * .2, r * .07, 0, 7); c.fill(); }
    eyes(c, r, lx, ly, .35, .42, .3);
    return;
  }
  eyes(c, r, lx, ly);
}
/* a small gold crown for the number-one snake (one colour + its shading) */
export function drawCrown(c, x, y, s){
  c.save(); c.translate(x, y);
  c.fillStyle = '#ffcf3f'; c.strokeStyle = '#b8860f'; c.lineWidth = Math.max(1, s * .08); c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-s * .7, s * .35); c.lineTo(-s * .8, -s * .35); c.lineTo(-s * .38, 0); c.lineTo(0, -s * .5); c.lineTo(s * .38, 0); c.lineTo(s * .8, -s * .35); c.lineTo(s * .7, s * .35); c.closePath();
  c.fill(); c.stroke();
  c.fillStyle = '#fff3c4'; for(const px of [-.8, 0, .8]){ c.beginPath(); c.arc(px * s, px === 0 ? -s * .5 : -s * .35, s * .11, 0, 7); c.fill(); }
  c.restore();
}
