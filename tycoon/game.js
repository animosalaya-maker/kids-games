/* «بوبو المشهور 🎬» (Bobo Star) — an idle «tap to film» game for kids (3D place + DOM panels, no build step).
   Tap (or hold) the 3D view or the big 🎬 button: Bobo films a kind little video and 🪙 coins and ❤️ likes pop up.
   Followers bring coins every second. Coins buy cameras, a bigger studio, a home that grows from a tent to a tower, a yard,
   rides, pets (tap them!) and helper friends; every one of them shows up in the 3D place, and big things open new land.
   The long goal is 10 billion coins earned (the last trophy); the shop keeps going after it.
   Trophies for followers (100 … 1B) and for coins earned (1M, 1B, 10B). Bobo keeps filming while the game is closed
   (up to 2 hours), and a free gift box opens once a day. Everything is saved on this phone only.
   Made-up coins only: nothing is ever sold for real money, no ads, no timers. No music (owner rule): short sound effects only.
   `?tab=studio|camera|home|rides|pets|topics|trophies|gift` opens straight to a panel (anything else → studio). */
import { makeAudio } from './audio.js';
import * as E from './econ.js';
import { makeScene } from './scene3d.js';

const { CAMS, GEAR, STUDIOS, HOMES, GARDENS, RIDES, PETS, HELP, TOPICS, MILES, CMILES, GOAL } = E;
const $ = s => document.querySelector(s);
{ const md = document.querySelector('meta[name="description"]'), dl = window.I18N && md && md.getAttribute('data-' + I18N.lang); if(dl) md.setAttribute('content', dl); }
const LANG = (window.I18N && I18N.lang) || 'ar';
const rawGet = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
const rawSet = (k, v) => { try{ localStorage.setItem(k, v); }catch(e){} };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rand = (a, b) => a + Math.random() * (b - a);
const QS = new URLSearchParams(location.search);
const AU = makeAudio(), SFX = AU.SFX;
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const T3 = a => L(a[0], a[1], a[2]);
const fmt = n => E.fmt(n, LANG);   // 1.2K / 1.2 ألف / 1,2 B
const TXT_DIR = LANG === 'ar' ? 'rtl' : 'ltr';   // «+1.2 مليون» reads right in Arabic
const TABS = [
  { id:'studio',   e:'🎬', n:['استوديو', 'Studio', 'Stüdyo'] },
  { id:'camera',   e:'📷', n:['كاميرا', 'Camera', 'Kamera'] },
  { id:'home',     e:'🏠', n:['البيت', 'Home', 'Ev'] },
  { id:'rides',    e:'🚲', n:['مشاوير', 'Rides', 'Araçlar'] },
  { id:'pets',     e:'🐾', n:['حيوانات', 'Pets', 'Hayvanlar'] },
  { id:'topics',   e:'💡', n:['مواضيع', 'Topics', 'Konular'] },
  { id:'trophies', e:'🏆', n:['كؤوس', 'Trophies', 'Kupalar'] },
  { id:'gift',     e:'🎁', n:['هدية', 'Gift', 'Hediye'] }
];
const TAB_IDS = TABS.map(t => t.id);
const OFFLINE_MAX = 2 * 3600;

/* ======================================================================
   Save (this phone). v1 (the 2D game) loads too: new things start at level 0, everything bought stays.
   ====================================================================== */
const SAVE_KEY = 'tycoon_save', SAVE_V = 2, COIN_CAP = 40;
function freshSave(){
  return { v:SAVE_V, coins:0, earned:0, fol:0, likes:0, videos:0, cam:0, home:0, ride:0, studio:0, garden:0, gear:{}, pets:{}, help:{}, topic:'cook',
    ms:0, cms:0, gift:'', t:Date.now(), hint:0, seenTopics:[], cd:{ d:'', n:0 } };
}
const num = (v, a, b) => { v = +v; return Number.isFinite(v) ? clamp(v, a, b) : a; };
export function migrate(v){
  if(!v || typeof v !== 'object' || !(v.v === 1 || v.v === 2)) return null;
  const s = Object.assign(freshSave(), v);
  s.v = SAVE_V;
  s.coins = num(s.coins, 0, 1e18); s.fol = num(s.fol, 0, 1e15); s.likes = num(s.likes, 0, 1e18); s.videos = num(s.videos, 0, 1e12);
  s.earned = Math.max(num(s.earned, 0, 1e18), s.coins);
  for(const [k, list] of Object.entries(E.LEVEL_LISTS)) s[k] = num(s[k], 0, list.length - 1) | 0;
  s.ms = num(s.ms, 0, MILES.length) | 0; s.cms = num(s.cms, 0, CMILES.length) | 0; s.t = num(s.t, 0, 1e15); s.hint = num(s.hint, 0, 99) | 0;
  for(const [k, list] of Object.entries(E.SET_LISTS)){
    const o = {}; if(s[k] && typeof s[k] === 'object') list.forEach(x => { if(s[k][x.id]) o[x.id] = 1; }); s[k] = o;
  }
  if(!TOPICS.some(t => t.id === s.topic)) s.topic = 'cook';
  if(typeof s.gift !== 'string') s.gift = '';
  s.seenTopics = Array.isArray(s.seenTopics) ? s.seenTopics.filter(x => TOPICS.some(t => t.id === x)) : [];
  if(!s.cd || typeof s.cd !== 'object') s.cd = { d:'', n:0 };
  return s;
}
function loadSave(){ try{ return migrate(JSON.parse(rawGet(SAVE_KEY))); }catch(e){ return null; } }
let SAVE = loadSave() || freshSave();
const firstRun = !rawGet(SAVE_KEY);
let saveTO = 0;
function persist(now){
  clearTimeout(saveTO);
  const w = () => { SAVE.t = Date.now(); rawSet(SAVE_KEY, JSON.stringify(SAVE)); };
  if(now) w(); else saveTO = setTimeout(w, 400);
}
/* every coin that comes in (taps, every second, gifts, trophies) also counts towards the 10B goal */
function gain(n){ if(n > 0){ SAVE.coins += n; SAVE.earned += n; } }
/* a few Bobo Land coins too (capped per day, like the other games) */
function worldCoins(n){
  if(SAVE.cd.d !== today()) SAVE.cd = { d:today(), n:0 };
  const k = Math.min(n, COIN_CAP - SAVE.cd.n);
  if(k > 0){ SAVE.cd.n += k; try{ if(window.World) World.addCoins(k, L('لبوبو المشهور', 'for Bobo Star', 'Ünlü Bobo için')); }catch(e){} }
  persist(); return Math.max(0, k);
}

/* ======================================================================
   The numbers (econ.js)
   ====================================================================== */
const topic = () => TOPICS.find(t => t.id === SAVE.topic) || TOPICS[0];
let ST = E.stats(SAVE);
const refreshStats = () => { ST = E.stats(SAVE); };

/* ======================================================================
   3D place + a flat layer on top for floating +coins, hearts and sparkles
   ====================================================================== */
const canvas = $('#cv'), fxc = $('#fx'), fx = fxc.getContext('2d');
function boboPal(){ try{ if(window.World && World.palette) return World.palette(); }catch(e){} return { color:'#9b6bff', light:'#d2bcff', belly:'#b993ff' }; }
let scene = null;
try{ scene = makeScene(canvas, { palette:boboPal }); }catch(e){ scene = null; }
if(!scene) document.body.classList.add('nogl');
let W = innerWidth, H = innerHeight, DPR = 1, tab = 'studio';
let VIEW = { x:0, y:0, w:W, h:H };
function layout(){
  const land = matchMedia('(orientation:landscape) and (min-aspect-ratio:6/5)').matches;
  const hud = $('#hud').getBoundingClientRect(), nav = $('#nav').getBoundingClientRect();
  const y = hud.bottom + 4; let w = W, h = (land ? H : nav.top) - y;
  if(tab !== 'studio'){
    const p = $('#panel');
    if(land) w = p.offsetLeft; else h = p.offsetTop - y;
  }
  VIEW = { x:0, y, w:Math.max(100, w), h:Math.max(80, h) };
  // the big film button sits at the bottom of the open part of the view
  const fb = $('#film'), bs = fb.offsetWidth || 84;
  const bottom = land ? Math.min(H - 12, (tab === 'studio' ? nav.top : H) - 12) : y + VIEW.h - 12;
  const left = land && tab === 'studio' ? Math.min(W - nav.width, W) / 2 : VIEW.x + VIEW.w / 2;
  fb.style.left = (left - bs / 2) + 'px'; fb.style.top = (bottom - bs) + 'px';
  // keep Bobo above the button: the 3D view's middle is a bit higher than the open part's middle
  const r = land ? VIEW : { x:VIEW.x, y:VIEW.y, w:VIEW.w, h:Math.max(80, bottom - bs - 6 - VIEW.y) };   // sideways the button sits off to the side
  if(scene) scene.setView(r, W, H);
  posHint();
}
function resize(){
  W = innerWidth; H = innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  fxc.width = Math.round(W * DPR); fxc.height = Math.round(H * DPR);
  layout();
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 120));
const boboAt = () => scene ? scene.boboScreen() : { x:VIEW.x + VIEW.w / 2, y:VIEW.y + VIEW.h * .45 };
let plotsNow = E.plotCount(SAVE);
function syncScene(){
  const before = plotsNow; plotsNow = E.plotCount(SAVE);
  const fresh = scene ? scene.sync(SAVE) : [];
  return { fresh, grew:plotsNow > before };
}

/* ---------- flat drawing helpers (particles + trophy pictures) ---------- */
function rr(c, x, y, w, h, r){ c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function circ(c, x, y, r, fill){ c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
function star(c, x, y, r, fill){ c.fillStyle = fill; c.beginPath(); for(let i = 0; i < 10; i++){ const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } c.closePath(); c.fill(); }
function heart(c, x, y, s, fill){ c.fillStyle = fill; c.beginPath(); c.moveTo(x, y + s * .35); c.bezierCurveTo(x - s * 1.1, y - s * .35, x - s * .45, y - s * 1.05, x, y - s * .45); c.bezierCurveTo(x + s * .45, y - s * 1.05, x + s * 1.1, y - s * .35, x, y + s * .35); c.fill(); }

/* ---------- trophy (our own design: a star plaque with a little film strip, never a «play» logo) ---------- */
function drawTrophy(c, cx, cy, s, m, label){
  const [base, dark, shine] = m.c;
  c.save(); c.translate(cx, cy);
  c.fillStyle = dark; rr(c, -s * .5, -s * .62, s, s * 1.0, s * .16); c.fill();
  c.fillStyle = base; rr(c, -s * .44, -s * .56, s * .88, s * .88, s * .13); c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)'; rr(c, -s * .4, -s * .52, s * .8, s * .2, s * .1); c.fill();
  c.fillStyle = dark; for(let i = 0; i < 5; i++){ const x = -s * .32 + i * s * .16; rr(c, x - s * .04, -s * .5, s * .08, s * .06, s * .02); c.fill(); rr(c, x - s * .04, s * .2, s * .08, s * .06, s * .02); c.fill(); }
  circ(c, 0, -s * .14, s * .25, dark); circ(c, 0, -s * .14, s * .21, shine);
  if(m.coin){ circ(c, 0, -s * .14, s * .15, base); c.strokeStyle = dark; c.lineWidth = s * .03; c.beginPath(); c.arc(0, -s * .14, s * .1, 0, Math.PI * 2); c.stroke(); }
  else star(c, 0, -s * .13, s * .17, dark);
  if(m.final){ c.fillStyle = dark; for(const sx of [-1, 1]){ c.beginPath(); c.moveTo(sx * s * .5, -s * .3); c.lineTo(sx * s * .66, -s * .5); c.lineTo(sx * s * .5, -s * .02); c.closePath(); c.fill(); } }
  c.fillStyle = dark; rr(c, -s * .3, s * .38, s * .6, s * .14, s * .05); c.fill();
  if(label){ c.direction = TXT_DIR; c.fillStyle = '#fff'; let fs = Math.round(s * .17); c.font = '800 ' + fs + 'px "Baloo Bhaijaan 2",system-ui,sans-serif';
    while(fs > 6 && c.measureText(label).width > s * .84){ fs--; c.font = '800 ' + fs + 'px "Baloo Bhaijaan 2",system-ui,sans-serif'; }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, 0, s * .45); }
  c.restore();
}
const MS_LABEL = i => fmt(MILES[i].at), CMS_LABEL = i => fmt(CMILES[i].at);
const CM = CMILES.map(m => Object.assign({ coin:true }, m));

/* ======================================================================
   Particles (screen space)
   ====================================================================== */
let now = 0, filmT = 0, boboSq = 0, recT = 0, propStep = 0, topicAnim = 0;
const parts = [];
function addPart(p){ if(parts.length > 90) parts.shift(); parts.push(p); }
let partsDrawn = false;
function drawParts(dt){
  if(!parts.length && !partsDrawn) return;
  const c = fx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, fxc.width, fxc.height); c.setTransform(DPR, 0, 0, DPR, 0, 0);
  partsDrawn = parts.length > 0;
  for(let i = parts.length - 1; i >= 0; i--){
    const p = parts[i]; p.t += dt; if(p.t >= p.life){ parts.splice(i, 1); continue; }
    const f = p.t / p.life; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt;
    c.globalAlpha = f > .7 ? (1 - f) / .3 : 1;
    if(p.kind === 'txt'){
      const s = p.size * (f < .15 ? .6 + f / .15 * .5 : 1.1 - Math.min(.1, (f - .15)));
      c.direction = TXT_DIR; c.font = '800 ' + s.toFixed(1) + 'px "Baloo Bhaijaan 2",system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = s * .22; c.strokeStyle = '#7a4a00'; c.strokeText(p.text, p.x, p.y); c.fillStyle = p.col || '#ffd23f'; c.fillText(p.text, p.x, p.y);
    } else if(p.kind === 'heart') heart(c, p.x, p.y, p.size * (1 + Math.sin(f * 9) * .08), p.col || '#ff5c86');
    else if(p.kind === 'star') star(c, p.x, p.y, p.size * (1 - f * .5), p.col || '#ffe066');
  }
  c.globalAlpha = 1;
}
function sparkle(p, n, col){ for(let i = 0; i < n; i++){ const a = Math.random() * Math.PI * 2, v = rand(60, 160); addPart({ kind:'star', x:p.x, y:p.y, vx:Math.cos(a) * v, vy:Math.sin(a) * v - 40, g:160, life:rand(.6, 1), t:0, size:rand(5, 9), col:col || (i % 2 ? '#ffe066' : '#fff') }); } }

/* ======================================================================
   Frame
   ====================================================================== */
let last = performance.now(), hudT = 0, saveT = 0, statT = 0, autoT = 0, hintT = 0, fpsT = 0, fpsN = 0, slowN = 0;
function frame(ts){
  const dt = Math.min(.1, Math.max(0, (ts - last) / 1000)); last = ts; now += dt;
  // income
  gain(ST.cps * dt); SAVE.fol += ST.fps * dt;
  if(ST.fps > 0 || ST.cps > 0){ statT += dt; if(statT > .5){ statT = 0; refreshStats(); } }
  if(ST.auto){ autoT += dt; if(autoT > ST.autoEvery){ autoT = 0; film(null, true); } }
  filmT = Math.max(0, filmT - dt); recT = Math.max(0, recT - dt); boboSq = Math.max(0, boboSq - dt * 5);
  topicAnim = Math.max(0, topicAnim - dt * 1.6);
  checkMiles(); holdStep();
  if(scene) scene.tick(dt, { film:filmT > 0, rec:recT > 0, boboSq, topicAnim, propStep });
  drawParts(dt);
  hudT += dt; if(hudT > .1){ hudT = 0; hud(); }
  hintT += dt; if(hintT > .3){ hintT = 0; posHint(); }
  saveT += dt; if(saveT > 5){ saveT = 0; persist(true); }
  // weak phone: fewer pixels if it gets slow
  fpsT += dt; fpsN++; if(fpsT > 2){ const fps = fpsN / fpsT; fpsT = 0; fpsN = 0; if(scene && fps < 40 && scene.dpr > 1){ if(++slowN >= 2){ slowN = 0; scene.setQuality(scene.dpr - .25); } } else slowN = 0; }
  requestAnimationFrame(frame);
}

/* ======================================================================
   Tapping: tap or hold the 3D view (or the 🎬 button). Drag with one finger to turn around, pinch to zoom.
   ====================================================================== */
let tapTimes = [];
function film(ev, auto, atBobo){
  const s = ST, mult = auto ? .5 : 1;
  const coins = s.tap * mult, fol = s.tapFol * mult, likes = Math.max(1, Math.round(fol * rand(2, 5)));
  gain(coins); SAVE.fol += fol; SAVE.likes += likes; SAVE.videos += auto ? 0 : 1;
  filmT = .35; recT = 1.4; boboSq = 1; propStep += auto ? 0 : 1;
  const bp = boboAt();
  let px = bp.x, py = bp.y;
  if(ev && !atBobo){ px = ev.clientX; py = ev.clientY; }
  addPart({ kind:'txt', text:'+' + fmt(coins), x:px + rand(-14, 14), y:py - 10, vx:0, vy:-70, life:1, t:0, size:auto ? 18 : 26 });
  const hn = auto ? 1 : 2;
  for(let i = 0; i < hn; i++) addPart({ kind:'heart', x:bp.x + rand(-40, 40), y:bp.y + rand(-10, 20), vx:rand(-20, 20), vy:rand(-110, -70), life:1.1, t:0, size:rand(8, 12) });
  if(!auto) flyCoin(ev ? ev.clientX : px, ev ? ev.clientY : py);
  if(!auto && SAVE.videos % 50 === 0) worldCoins(2);
  SFX.film(); if(!auto) SAVE.hint = Math.min(99, SAVE.hint + 1);
  if(!auto && SAVE.hint >= 5) $('#hint').hidden = true;
  if(propStep && propStep % 12 === 0 && !auto) sparkle({ x:bp.x + 40, y:bp.y + 40 }, 6);
  refreshStats(); persist();
}
function tooFast(){ const t = performance.now(); tapTimes = tapTimes.filter(x => t - x < 1000); if(tapTimes.length >= 15) return true; tapTimes.push(t); return false; }

/* hold a finger down: Bobo keeps filming by himself; let go and he goes on ~2.5 s more, then stops */
const hold = { on:false, id:null, x:0, y:0, since:0, until:0, next:0, bobo:false };
const HOLD_RATE = 160;   // ms between taps while holding (~6 a second)
function holdStart(id, x, y, bobo){ const t = performance.now(); hold.on = true; hold.id = id; hold.x = x; hold.y = y; hold.since = t; hold.until = 0; hold.next = t + 400; hold.bobo = !!bobo; }
function holdUp(e){ if(!hold.on || (e && e.pointerId !== hold.id)) return; hold.on = false; hold.until = performance.now() + 2500; }
function holdStop(){ hold.on = false; hold.until = 0; }
addEventListener('blur', holdStop);
function holdStep(){
  const t = performance.now();
  if(!hold.on && t > hold.until) return;
  if(!$('#overlay').hidden){ holdStop(); return; }
  if(t < hold.next) return;
  hold.next = t + HOLD_RATE;
  film({ clientX:hold.x + rand(-6, 6), clientY:hold.y + rand(-6, 6) }, false, hold.bobo);
}

const ptrs = new Map(); let pinchD = 0;
canvas.addEventListener('pointerdown', e => {
  if(!$('#overlay').hidden) return;
  AU.ac();
  try{ canvas.setPointerCapture(e.pointerId); }catch(err){}
  ptrs.set(e.pointerId, { x:e.clientX, y:e.clientY, sx:e.clientX, sy:e.clientY, moved:false });
  if(ptrs.size === 2){ holdStop(); const [a, b] = [...ptrs.values()]; pinchD = Math.hypot(a.x - b.x, a.y - b.y); return; }
  if(ptrs.size > 2) return;
  if(tooFast()) return;
  const hit = scene && scene.pick(e.clientX, e.clientY);
  if(hit){ ptrs.get(e.pointerId).moved = true; if(hit.kind === 'pet') tapPet(hit.id, hit, e); else tapFriend(hit.id, hit); return; }
  film(e);
  holdStart(e.pointerId, e.clientX, e.clientY);
});
canvas.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if(!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if(ptrs.size === 2){ const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if(pinchD > 0 && d > 0 && scene) scene.zoomBy(pinchD / d); pinchD = d; return; }
  if(!p.moved && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 12){ p.moved = true; if(hold.id === e.pointerId) holdStop(); }
  if(p.moved && scene) scene.orbit(dx, dy);
  else if(hold.on && e.pointerId === hold.id){ hold.x = e.clientX; hold.y = e.clientY; }
});
const ptrEnd = e => { ptrs.delete(e.pointerId); if(ptrs.size < 2) pinchD = 0; holdUp(e); };
['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, ptrEnd));
canvas.addEventListener('wheel', e => { e.preventDefault(); if(scene) scene.zoomBy(Math.exp(e.deltaY * .0012)); }, { passive:false });

/* the big 🎬 button: the same tap and hold */
const filmBtn = $('#film');
filmBtn.addEventListener('pointerdown', e => {
  if(!$('#overlay').hidden) return;
  e.preventDefault(); AU.ac();
  try{ filmBtn.setPointerCapture(e.pointerId); }catch(err){}
  filmBtn.classList.add('down');
  if(tooFast()) return;
  film(e, false, true);
  holdStart(e.pointerId, e.clientX, e.clientY, true);
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => filmBtn.addEventListener(t, e => { filmBtn.classList.remove('down'); holdUp(e); }));
filmBtn.addEventListener('click', e => { if(e.detail === 0){ AU.ac(); film(null, false, true); } });   // keyboard

function tapPet(id, hit, e){
  if(!scene || !scene.poke('pet', id)) return;
  (SFX[id] || SFX.friend)(); SAVE.likes += 3;
  for(let i = 0; i < 3; i++) addPart({ kind:'heart', x:hit.x + rand(-12, 12), y:hit.y - 20, vx:rand(-30, 30), vy:rand(-120, -80), life:1, t:0, size:rand(8, 12) });
  const p = petCd; if(!(p[id] > now)){ p[id] = now + 4; const bonus = ST.tap * 3; gain(bonus); addPart({ kind:'txt', text:'+' + fmt(bonus), x:hit.x, y:hit.y - 36, vx:0, vy:-60, life:1, t:0, size:22 }); flyCoin(e.clientX, e.clientY); persist(); }
}
const petCd = {};
function tapFriend(id, hit){ if(!scene || !scene.poke('friend', id)) return; SFX.friend(); sparkle({ x:hit.x, y:hit.y - 24 }, 5); }

/* coins fly into the counter */
const flyBox = $('#fly'), coinPool = [];
for(let i = 0; i < 14; i++){ const d = document.createElement('div'); d.className = 'fc'; flyBox.appendChild(d); coinPool.push({ el:d, busy:false }); }
function flyCoin(x, y, delay = 0){
  const slot = coinPool.find(s => !s.busy); if(!slot) return;
  const r = $('#pCoins').getBoundingClientRect(), tx = r.left + 24, ty = r.top + r.height / 2;
  slot.busy = true; const el = slot.el; el.style.display = 'block';
  const mx = (x + tx) / 2 + rand(-60, 60), my = Math.min(y, ty) - rand(20, 80);
  const a = el.animate([
    { transform:`translate(${x}px,${y}px) scale(.6)` },
    { transform:`translate(${mx}px,${my}px) scale(1.15)`, offset:.45 },
    { transform:`translate(${tx}px,${ty}px) scale(.7)` }
  ], { duration:620, delay, easing:'cubic-bezier(.4,.1,.6,1)', fill:'both' });
  a.onfinish = () => { el.style.display = 'none'; a.cancel(); slot.busy = false; bump('#pCoins'); SFX.coin(); };
}
function bump(sel){ const el = $(sel); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
function coinBurst(x, y, n){ for(let i = 0; i < n; i++) flyCoin(x + rand(-30, 30), y + rand(-20, 20), i * 60); }

/* ======================================================================
   HUD + tabs
   ====================================================================== */
const hCoins = $('#hCoins'), hCps = $('#hCps'), hFol = $('#hFol'), hBar = $('#hBar'), hNext = $('#hNext');
let lastHud = '';
function hud(){
  const nx = MILES[SAVE.ms];
  const s = fmt(SAVE.coins) + '|' + fmt(SAVE.fol) + '|' + fmt(ST.cps) + '|' + SAVE.ms;
  if(s !== lastHud){
    lastHud = s;
    hCoins.textContent = fmt(SAVE.coins);
    hCps.textContent = ST.cps >= .1 ? '+' + fmt(ST.cps) + ' ' + L('بالثانية', '/ sec', '/ sn') : L('اكبس لتصوّر!', 'Tap to film!', 'Çekmek için dokun!');
    hFol.textContent = fmt(SAVE.fol);
    if(nx){ const prev = SAVE.ms ? MILES[SAVE.ms - 1].at : 0; hBar.style.width = clamp((SAVE.fol - prev) / (nx.at - prev), 0, 1) * 100 + '%'; hNext.textContent = '🏆 ' + MS_LABEL(SAVE.ms); }
    else { hBar.style.width = '100%'; hNext.textContent = '🏆 ✓'; }
  }
  navDots();
  if(tab !== 'studio' && tab !== 'gift') refreshBuyButtons();
}
const nav = $('#nav');
TABS.forEach(t => {
  const b = document.createElement('button'); b.type = 'button'; b.dataset.tab = t.id;
  b.innerHTML = `<i>${t.e}</i><span></span><b class="dot" hidden></b>`; b.querySelector('span').textContent = T3(t.n);
  b.setAttribute('aria-label', T3(t.n));
  b.addEventListener('click', () => { AU.ac(); SFX.tap(); open(tab === t.id && t.id !== 'studio' ? 'studio' : t.id); });
  nav.appendChild(b);
});
let dotKey = '';
function navDots(){
  const can = {};
  for(const t of TAB_IDS) can[t] = itemsOf(t).some(it => it.state === 'buy' && SAVE.coins >= it.cost);
  can.gift = SAVE.gift !== today();
  can.topics = TOPICS.some(t => SAVE.fol >= t.need && !(SAVE.seenTopics || []).includes(t.id) && t.id !== 'cook');
  const k = JSON.stringify(can); if(k === dotKey) return; dotKey = k;
  nav.querySelectorAll('button').forEach(b => { b.querySelector('.dot').hidden = !can[b.dataset.tab]; });
}
function open(id){
  if(!TAB_IDS.includes(id)) id = 'studio';
  tab = id;
  nav.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tab === id));
  const panel = $('#panel');
  if(id === 'studio'){ panel.hidden = true; }
  else { panel.hidden = false; panel.style.animation = 'none'; void panel.offsetWidth; panel.style.animation = ''; $('#plist').scrollTop = 0; renderPanel(); scrollToNext(); }
  if(id === 'topics'){ SAVE.seenTopics = TOPICS.filter(t => SAVE.fol >= t.need).map(t => t.id); dotKey = ''; persist(); }
  layout();
  try{ if(window.BoboBack) BoboBack.refresh(); }catch(e){}
}
$('#pClose').addEventListener('click', () => { SFX.tap(); open('studio'); });

/* ---------- panel lists ---------- */
const FX = {
  tap:v => L('🪙 ×' + v + ' لكل كبسة', '🪙 ×' + v + ' per tap', 'Dokunuş başına 🪙 ×' + v),
  fol:v => L('👥 ×' + v + ' لكل فيديو', '👥 ×' + v + ' per video', 'Video başına 👥 ×' + v),
  fps:v => (v = v < 10 ? String(v) : fmt(v), L('+' + v + ' 👥 بالثانية', '+' + v + ' 👥 every second', 'Saniyede +' + v + ' 👥')),
  cps:v => L('🪙 ×' + v + ' بالثانية', '🪙 ×' + v + ' every second', 'Saniyede 🪙 ×' + v),
  home:v => L('🪙 و👥 ×' + v + ' بالثانية', '🪙 and 👥 ×' + v + ' every second', 'Saniyede 🪙 ve 👥 ×' + v),
  studio:v => L('🪙 و👥 ×' + v + ' لكل كبسة', '🪙 and 👥 ×' + v + ' per tap', 'Dokunuş başına 🪙 ve 👥 ×' + v),
  all:v => L('كل شي ×' + v, 'Everything ×' + v, 'Her şey ×' + v),
  pet:v => L('+' + Math.round(v * 100) + '% 🪙 · اكبس عليه!', '+' + Math.round(v * 100) + '% 🪙 · tap it!', '+%' + Math.round(v * 100) + ' 🪙 · dokun!'),
  auto:() => L('بيصوّر مع بوبو لحالو 🎬', 'films with Bobo by itself 🎬', 'Bobo ile kendi kendine çeker 🎬'),
  faster:() => L('صاحب الكاميرا بيصير أسرع', 'the camera friend films faster', 'kameraman daha hızlı çeker')
};
function descOf(x){
  const d = [];
  if(x.tap) d.push(FX.tap(x.tap)); if(x.fol) d.push(FX.fol(x.fol)); if(x.fps) d.push(FX.fps(x.fps)); if(x.cps) d.push(FX.cps(x.cps));
  if(x.all) d.push(FX.all(x.all)); if(x.auto) d.push(FX.auto()); if(x.id === 'crew') d.push(FX.faster());
  return d.join(' · ');
}
const START = () => L('بتبلّش فيه', 'where it all starts', 'her şey burada başlar');
/* one list per tab: { key, e, name, desc, cost, state: own|past|buy|lock|sel|pick, act } */
function chain(list, lv, key, desc){
  return list.map((x, i) => ({ key:key + ':' + x.id, e:x.e, name:T3(x.n), desc:x.c ? desc(x, i) : START(), cost:x.c,
    state:i < lv ? 'past' : i === lv ? 'own' : i === lv + 1 ? 'buy' : 'lock', act:() => { SAVE[key] = i; } }));
}
function setItems(list, key, desc){
  return list.map(x => ({ key:key + ':' + x.id, e:x.e, name:T3(x.n), desc:desc(x), cost:x.c,
    state:SAVE[key][x.id] ? 'own' : x.need && !SAVE[key][x.need] ? 'lock' : 'buy', act:() => { SAVE[key][x.id] = 1; } }));
}
const sec = s => ({ sec:s });
function itemsOf(t){
  if(t === 'camera') return [...chain(CAMS, SAVE.cam, 'cam', x => FX.tap(x.tap) + ' · ' + FX.fol(x.fol)),
    sec(L('مكان التصوير 🎬', 'Where Bobo films 🎬', 'Bobo\'nun çektiği yer 🎬')), ...chain(STUDIOS, SAVE.studio, 'studio', x => FX.studio(x.m)),
    sec(L('الطاولة والأغراض 🪑', 'Desk and things 🪑', 'Masa ve eşyalar 🪑')), ...setItems(GEAR, 'gear', descOf)];
  if(t === 'home') return [...chain(HOMES, SAVE.home, 'home', x => FX.home(x.m)),
    sec(L('الجنينة 🌳', 'The yard 🌳', 'Bahçe 🌳')), ...chain(GARDENS, SAVE.garden, 'garden', x => FX.cps(x.m))];
  if(t === 'rides') return chain(RIDES, SAVE.ride, 'ride', x => FX.fps(x.fps));
  if(t === 'pets') return [...setItems(PETS, 'pets', x => FX.pet(x.b)), sec(L('أصحاب بيساعدوا 🤝', 'Helper friends 🤝', 'Yardımcı arkadaşlar 🤝')), ...setItems(HELP, 'help', descOf)];
  if(t === 'topics') return TOPICS.map(x => ({ key:'topic:' + x.id, e:x.e, name:T3(x.n), desc:T3(x.d), cost:0, need:x.need,
    state:SAVE.topic === x.id ? 'sel' : SAVE.fol >= x.need ? 'pick' : 'lock', act:() => pickTopic(x.id) }));
  return [];
}
function btnHtml(it){
  if(it.state === 'own' || it.state === 'past') return `<button class="buy got" disabled>✓</button>`;
  if(it.state === 'sel') return `<button class="buy sel" disabled>🎬 ✓</button>`;
  if(it.state === 'pick') return `<button class="buy" data-k="${it.key}">${L('صوّر', 'Film', 'Çek')}</button>`;
  if(it.state === 'lock') return `<button class="buy lk" disabled>🔒 ${it.need != null ? '👥 ' + fmt(it.need) : fmt(it.cost)}</button>`;
  return `<button class="buy ${SAVE.coins >= it.cost ? '' : 'cant'}" data-k="${it.key}" data-c="${it.cost}">🪙 ${fmt(it.cost)}</button>`;
}
function renderPanel(){
  const t = TABS.find(x => x.id === tab); $('#pTitle').textContent = t.e + ' ' + T3(t.n);
  const box = $('#plist'), sc = box.scrollTop; box.innerHTML = '';
  if(tab === 'trophies') renderTrophies(box);
  else if(tab === 'gift') renderGift(box);
  else for(const it of itemsOf(tab)){
    if(it.sec){ const s = document.createElement('div'); s.className = 'sec'; s.textContent = it.sec; box.appendChild(s); continue; }
    const d = document.createElement('div');
    d.className = 'it' + (it.state === 'own' || it.state === 'sel' ? ' own' : it.state === 'lock' ? ' lock' : '');
    d.dataset.k = it.key;
    d.innerHTML = `<div class="ic">${it.e}</div><div class="tx"><b></b><small></small></div>${btnHtml(it)}`;
    d.querySelector('b').textContent = it.name; d.querySelector('small').textContent = it.desc;
    const btn = d.querySelector('button[data-k]'); if(btn) btn.addEventListener('click', () => buy(it, d, btn));
    box.appendChild(d);
  }
  box.scrollTop = sc;
}
/* a long list opens at the thing you can get next (not at the tent you got long ago) */
function scrollToNext(){
  const box = $('#plist'), row = box.querySelector('.it:not(.own):not(.lock) button[data-k]');
  if(!row) return;
  const it = row.closest('.it'); let el = it.previousElementSibling;
  while(el && !el.classList.contains('it')) el = el.previousElementSibling;   // show the one you have too, if any
  const target = (el && el.classList.contains('own') ? el : it);
  box.scrollTop = Math.max(0, target.offsetTop - box.offsetTop - 8);
}
function refreshBuyButtons(){
  $('#plist').querySelectorAll('button[data-c]').forEach(b => b.classList.toggle('cant', SAVE.coins < +b.dataset.c));
  if(tab === 'trophies'){ const g = $('#goalBar'); if(g) g.style.width = clamp(SAVE.earned / GOAL, 0, 1) * 100 + '%'; const gt = $('#goalTxt'); if(gt) gt.textContent = fmt(Math.min(SAVE.earned, GOAL)) + ' / ' + fmt(GOAL) + ' 🪙'; }
}
function buy(it, row, btn){
  AU.ac();
  if(it.state === 'pick'){ it.act(); renderPanel(); return; }
  if(SAVE.coins < it.cost){ SFX.nope(); toast(L('بدّك كمان', 'You need', 'Daha lazım:') + ' ' + fmt(it.cost - SAVE.coins) + ' 🪙', 1800); row.classList.remove('pop'); void row.offsetWidth; row.classList.add('pop'); return; }
  SAVE.coins -= it.cost; it.act(); refreshStats(); persist(true);
  SFX.buy();
  const r = btn.getBoundingClientRect(); sparkle({ x:r.left + r.width / 2, y:r.top + r.height / 2 }, 8);
  const { fresh, grew } = syncScene();
  fresh.slice(0, 6).forEach(p => { if(p.z < 1) sparkle(p, 10); });
  if(!fresh.length) sparkle(boboAt(), 10);
  boboSq = 1; topicAnim = 1;
  toast('✨ ' + it.name + ' ✨', 1600);
  if(grew) setTimeout(() => { SFX.whoosh(); toast(L('🌳 الأرض كبرت! صار عندك ' + plotsNow + ' قطع', '🌳 Your land got bigger: ' + plotsNow + ' plots!', '🌳 Arazin büyüdü: ' + plotsNow + ' parsel!'), 1800); }, 1500);
  renderPanel(); lastHud = ''; dotKey = '';
}
function pickTopic(id){
  if(SAVE.topic === id) return;
  SAVE.topic = id; refreshStats(); persist(true); syncScene();
  propStep = 0; topicAnim = 1; boboSq = 1; SFX.topic();
  sparkle(boboAt(), 12);
  const t = topic(); toast(t.e + ' ' + L('فيديو ', '', '') + T3(t.n) + L('!', ' video!', ' videosu!'), 1800);
}

/* ---------- trophies ---------- */
function trophyGrid(list, got, label){
  const g = document.createElement('div'); g.className = 'trophies';
  list.forEach((m, i) => {
    const d = document.createElement('div'); d.className = 'tro' + (i < got ? '' : ' lock') + (m.final ? ' final' : ''); d.dataset.i = i;
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 144; const c = cv.getContext('2d'); c.scale(2, 2); drawTrophy(c, 32, 40, 58, m, label(i));
    d.appendChild(cv);
    const b = document.createElement('b'); b.textContent = T3(m.n); d.appendChild(b);
    const s = document.createElement('small'); s.textContent = (i < got ? '✓ ' : '🔒 ') + (m.coin ? '🪙 ' : '👥 ') + label(i); d.appendChild(s);
    g.appendChild(d);
  });
  return g;
}
function renderTrophies(box){
  const st = document.createElement('div'); st.className = 'stats';
  st.innerHTML = `<span class="tag" style="--rc:#ffe9b0">👥 ${fmt(SAVE.fol)}</span><span class="tag" style="--rc:#ffd6e2">❤️ ${fmt(SAVE.likes)}</span><span class="tag" style="--rc:#cfe9ff">🎬 ${fmt(SAVE.videos)}</span>`;
  box.appendChild(st);
  // the big goal: 10 billion coins earned
  const goal = document.createElement('div'); goal.className = 'goal' + (SAVE.cms >= CMILES.length ? ' done' : '');
  goal.innerHTML = `<b></b><div class="gbar"><i id="goalBar"></i></div><small id="goalTxt"></small>`;
  goal.querySelector('b').textContent = SAVE.cms >= CMILES.length ? L('⭐ وصلت للهدف الكبير! 10 مليار 🪙', '⭐ You reached the big goal: 10B 🪙!', '⭐ Büyük hedefe ulaştın: 10 Mr 🪙!') : L('⭐ الهدف الكبير: تجمع ', '⭐ The big goal: earn ', '⭐ Büyük hedef: ') + fmt(GOAL) + L(' 🪙', ' 🪙', ' 🪙 kazan');
  goal.querySelector('#goalBar').style.width = clamp(SAVE.earned / GOAL, 0, 1) * 100 + '%';
  goal.querySelector('#goalTxt').textContent = fmt(Math.min(SAVE.earned, GOAL)) + ' / ' + fmt(GOAL) + ' 🪙';
  box.appendChild(goal);
  const h1 = document.createElement('div'); h1.className = 'sec'; h1.textContent = L('كؤوس العملات 🪙', 'Coin trophies 🪙', 'Jeton kupaları 🪙'); box.appendChild(h1);
  box.appendChild(trophyGrid(CM, SAVE.cms, CMS_LABEL));
  const h2 = document.createElement('div'); h2.className = 'sec'; h2.textContent = L('كؤوس المتابعين 👥', 'Follower trophies 👥', 'Takipçi kupaları 👥'); box.appendChild(h2);
  box.appendChild(trophyGrid(MILES, SAVE.ms, MS_LABEL));
}

/* ---------- daily gift ---------- */
function giftAmount(){ return Math.max(50, Math.round(ST.cps * 180 + ST.tap * 30)); }
function renderGift(box){
  const ready = SAVE.gift !== today();
  const d = document.createElement('div'); d.className = 'giftbox';
  d.innerHTML = `<button class="bx ${ready ? 'ready' : ''}" id="gBox" aria-label="هدية" data-en-aria="Gift">${ready ? '🎁' : '📦'}</button><p id="gTxt"></p>${ready ? `<button class="big-btn pink" id="gOpen"></button>` : ''}`;
  box.appendChild(d);
  d.querySelector('#gTxt').textContent = ready ? L('هدية اليوم ببلاش! افتحها ✨', "Today's free gift! Open it", 'Bugünün bedava hediyesi! Aç') : L('فتحت هدية اليوم. ارجع بكرا لهدية جديدة 🌙', 'You opened today\'s gift. Come back tomorrow for a new one 🌙', 'Bugünün hediyesini açtın. Yarın yenisi için gel 🌙');
  if(ready){
    const go = () => openGift(d.querySelector('#gBox'));
    d.querySelector('#gOpen').textContent = L('افتح الهدية', 'Open the gift', 'Hediyeyi aç');
    d.querySelector('#gOpen').addEventListener('click', go); d.querySelector('#gBox').addEventListener('click', go);
  }
}
function openGift(bx){
  if(SAVE.gift === today()) return;
  AU.ac(); SFX.gift();
  const amt = giftAmount(); SAVE.gift = today(); gain(amt); persist(true); worldCoins(5);
  bx.classList.remove('ready'); bx.classList.add('open'); bx.textContent = '✨';
  const r = bx.getBoundingClientRect(); sparkle({ x:r.left + r.width / 2, y:r.top + r.height / 2 }, 14); coinBurst(r.left + r.width / 2, r.top + r.height / 2, 8);
  const p = bx.parentNode.querySelector('#gTxt'); p.textContent = '+' + fmt(amt) + ' 🪙  ' + L('ارجع بكرا لهدية جديدة 🌙', 'Come back tomorrow for a new one 🌙', 'Yarın yenisi için gel 🌙');
  const ob = bx.parentNode.querySelector('#gOpen'); if(ob) ob.remove();
  dotKey = ''; lastHud = '';
}

/* ======================================================================
   Cards: trophy celebration, offline earnings, settings
   ====================================================================== */
const overlay = $('#overlay'), card = $('#card');
const queue = [];
function showCard(fn){ queue.push(fn); if(overlay.hidden) nextCard(); }
function nextCard(){ const fn = queue.shift(); if(!fn){ overlay.hidden = true; return; } overlay.hidden = false; card.innerHTML = ''; fn(); }
function closeCard(){ SFX.tap(); nextCard(); }
let celebrating = false;
function trophyCard(m, label, title, text, onOk){
  showCard(() => {
    SFX.star();
    card.innerHTML = `<canvas class="tr" width="240" height="270"></canvas><h2></h2><p></p>${m.r ? `<div class="row"><span class="tag" style="--rc:#ffe27a">+${fmt(m.r)} 🪙</span></div>` : ''}<button class="big-btn" id="cOk"></button>`;
    if(m.final) card.classList.add('final'); else card.classList.remove('final');
    const c = card.querySelector('canvas').getContext('2d'); c.scale(2, 2); drawTrophy(c, 60, 72, 108, m, label);
    card.querySelector('h2').textContent = title; card.querySelector('p').textContent = text;
    const ok = card.querySelector('#cOk'); ok.textContent = L('يا سلام! ✨', 'Yay! ✨', 'Yaşasın! ✨');
    const r = card.getBoundingClientRect(); sparkle({ x:r.left + r.width / 2, y:r.top + 80 }, m.final ? 30 : 18);
    ok.addEventListener('click', () => { onOk(); const b = ok.getBoundingClientRect(); coinBurst(b.left + b.width / 2, b.top, 10); celebrating = false; card.classList.remove('final'); closeCard(); if(tab === 'trophies') renderPanel(); });
  });
}
function checkMiles(){
  if(celebrating) return;
  if(SAVE.ms < MILES.length && SAVE.fol >= MILES[SAVE.ms].at){
    celebrating = true; const i = SAVE.ms, m = MILES[i];
    trophyCard(m, MS_LABEL(i), '👥 ' + MS_LABEL(i) + ' ' + L('متابع!', 'followers!', 'takipçi!'), L('برافو بوبو! ربحت ', 'Well done, Bobo! You won the ', 'Bravo Bobo! Kazandın: ') + T3(m.n) + ' 🏆',
      () => { SAVE.ms = i + 1; gain(m.r); worldCoins(8); persist(true); syncScene(); lastHud = ''; });
    return;
  }
  if(SAVE.cms < CMILES.length && SAVE.earned >= CMILES[SAVE.cms].at){
    celebrating = true; const i = SAVE.cms, m = CM[i];
    const text = m.final ? L('عملتها! جمعت 10 مليار عملة. بوبو صار أشهر نجم! والمحل لسّا فيه أشيا أكبر 🌆', 'You did it! You earned 10 billion coins. Bobo is the biggest star! The shop still has bigger things 🌆', 'Başardın! 10 milyar jeton kazandın. Bobo en büyük yıldız! Dükkânda daha büyük şeyler var 🌆')
      : L('جمعت ', 'You earned ', 'Kazandın: ') + CMS_LABEL(i) + L(' عملة! ربحت ', ' coins! You won the ', ' jeton! Ödül: ') + T3(m.n) + ' 🏆';
    trophyCard(m, CMS_LABEL(i), '🪙 ' + CMS_LABEL(i) + '!', text, () => { SAVE.cms = i + 1; worldCoins(m.final ? 20 : 8); persist(true); syncScene(); lastHud = ''; });
  }
}
function offlineCheck(){
  const away = (Date.now() - SAVE.t) / 1000;
  SAVE.t = Date.now();
  if(!(away > 60)) return;
  const sec2 = Math.min(OFFLINE_MAX, away), s = E.stats(SAVE);
  const coins = s.cps * sec2, fol = s.fps * sec2;
  if(coins < 1 && fol < 1) return;
  showCard(() => {
    SFX.whoosh();
    const h = Math.floor(sec2 / 3600), mnt = Math.floor(sec2 % 3600 / 60);
    const dur = (h ? h + L(' ساعة ', 'h ', ' sa ') : '') + mnt + L(' دقيقة', ' min', ' dk');
    card.innerHTML = `<div class="big">🌙</div><h2></h2><p></p><div class="row"><span class="tag" style="--rc:#ffe27a">+${fmt(coins)} 🪙</span>${fol >= 1 ? `<span class="tag" style="--rc:#ffe9b0">+${fmt(fol)} 👥</span>` : ''}</div><button class="big-btn mint" id="cOk"></button>`;
    card.querySelector('h2').textContent = L('أهلا رجعت!', 'Welcome back!', 'Tekrar hoş geldin!');
    card.querySelector('p').textContent = L('بوبو ضلّ يصوّر وإنت مش هون (' + dur + ')', 'Bobo kept filming while you were away (' + dur + ')', 'Sen yokken Bobo çekmeye devam etti (' + dur + ')') + (away > OFFLINE_MAX ? L(' · أكتر شي ساعتين', ' · 2 hours at most', ' · en fazla 2 saat') : '');
    const ok = card.querySelector('#cOk'); ok.textContent = L('اجمع 🪙', 'Collect 🪙', 'Topla 🪙');
    ok.addEventListener('click', () => {
      gain(coins); SAVE.fol += fol; refreshStats(); persist(true); lastHud = '';
      const b = ok.getBoundingClientRect(); coinBurst(b.left + b.width / 2, b.top, 10);
      closeCard();
    });
  });
}
function settings(){
  showCard(() => {
    card.innerHTML = `<div class="big">⚙️</div><h2></h2><div class="row"><button class="ghost-btn" id="sSnd"></button></div><div class="row"><button class="ghost-btn" id="sReset"></button></div><button class="big-btn" id="sOk"></button>`;
    card.querySelector('h2').textContent = L('الإعدادات', 'Settings', 'Ayarlar');
    const snd = card.querySelector('#sSnd'), upd = () => { snd.textContent = AU.muted ? L('🔇 الصوت مسكّر', '🔇 Sound off', '🔇 Ses kapalı') : L('🔊 الصوت شغّال', '🔊 Sound on', '🔊 Ses açık'); };
    upd(); snd.addEventListener('click', () => { AU.setMuted(!AU.muted); upd(); SFX.tap(); });
    card.querySelector('#sReset').textContent = L('🗑️ ابدأ من جديد', '🗑️ Start over', '🗑️ Baştan başla');
    card.querySelector('#sReset').addEventListener('click', () => { SFX.tap(); confirmReset(); });
    card.querySelector('#sOk').textContent = L('تمام', 'OK', 'Tamam'); card.querySelector('#sOk').addEventListener('click', closeCard);
  });
}
function confirmReset(){
  card.innerHTML = `<div class="big">🤔</div><h2></h2><p></p><div class="row"><button class="ghost-btn" id="rNo"></button><button class="big-btn pink" id="rYes"></button></div>`;
  card.querySelector('h2').textContent = L('متأكد؟', 'Are you sure?', 'Emin misin?');
  card.querySelector('p').textContent = L('رح تروح كل العملات والمتابعين والأغراض والكؤوس، وبوبو بيرجع لزاوية الغرفة والخيمة.', 'All coins, followers, things and trophies will be gone, and Bobo goes back to the room corner and the tent.', 'Tüm jetonlar, takipçiler, eşyalar ve kupalar silinecek, Bobo oda köşesine ve çadıra döner.');
  card.querySelector('#rNo').textContent = L('لا، خلّيها', 'No, keep it', 'Hayır, kalsın');
  card.querySelector('#rYes').textContent = L('إيه، امسح', 'Yes, start over', 'Evet, sil');
  card.querySelector('#rNo').addEventListener('click', closeCard);
  card.querySelector('#rYes').addEventListener('click', () => {
    const cd = SAVE.cd; SAVE = freshSave(); SAVE.cd = cd; SAVE.hint = 5; persist(true);
    refreshStats(); syncScene(); lastHud = ''; dotKey = ''; propStep = 0; celebrating = false; queue.length = 0; parts.length = 0;
    SFX.whoosh(); nextCard(); open('studio');
  });
}
$('#btnSet').addEventListener('click', () => { AU.ac(); SFX.tap(); settings(); });

let toastTO = 0;
function toast(t, ms = 1600){ const el = $('#toast'); el.textContent = t; el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; clearTimeout(toastTO); toastTO = setTimeout(() => { el.hidden = true; }, ms); }

/* save when leaving; count the time away when coming back */
addEventListener('pagehide', () => persist(true));
document.addEventListener('visibilitychange', () => {
  if(document.hidden) persist(true);
  else { last = performance.now(); offlineCheck(); }
});

/* ======================================================================
   Start
   ====================================================================== */
function posHint(){ const h = $('#hint'); if(h.hidden) return; const p = boboAt(); h.style.top = (p.y - 70) + 'px'; h.style.left = p.x + 'px'; }
syncScene();
resize();
if(firstRun) SAVE.t = Date.now();
else offlineCheck();
persist(true);
const startTab = QS.get('tab');
open(TAB_IDS.includes(startTab) ? startTab : 'studio');
if(SAVE.hint < 5){ const h = $('#hint'); h.textContent = L('👆 اكبس، أو خلّي إصبعك عالشاشة!', '👆 Tap, or keep your finger down!', '👆 Dokun ya da parmağını basılı tut!'); h.hidden = false; }
requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });

/* for tests */
window.__tycoon = {
  get tab(){ return tab; }, open, get save(){ return SAVE; }, stats:() => ST, fmt,
  addFollowers(n){ SAVE.fol += n; refreshStats(); }, addCoins(n){ gain(n); lastHud = ''; },
  film:() => film(null, false), boboAt, scene:() => scene && scene.info(),
  plots:() => E.plotCount(SAVE)
};
