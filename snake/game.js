/* «ثعابين بوبو» (Bobo Snakes) — a top-down snake arena for kids (2D canvas, no build step).
   Steer with the joystick (drag anywhere), hold ⚡ to go fast (it costs a little length), eat the glowing dots to grow.
   If your head bumps into another snake's body you turn into sparkly dots and come back a moment later («طِرت! جرّب كمان»).
   A round lasts 3 minutes: stars and the best length are saved on this phone; coins earned in the game unlock new looks
   (../snake/skins.js — never more than two colours, no real money).
   Bots keep the arena at about 12 snakes, so it is fun offline too.
   Online, by default: public shards `bobo-snake-pub-<n>` (up to 10 kids each, BoboRT). Every phone sends only its own head
   (position, angle, length, boost) ~10×/s; the others rebuild the body from the head's path and interpolate. The kid with the
   lowest id runs the bots and sends them the same way. All values that arrive are checked and clamped.
   Names come only from the server (BoboRT.who → Friends.names); nothing a kid types travels. No chat.
   «👫 العب مع أصحابك» (?host / ?join / ?room / ?invite): a private room for up to 10 friends (`bobo-snake-<room>`).
   No music (owner rule): short sound effects only. */
import { makeAudio } from './audio.js';
import { SKINS, sprites, patOn, dotSprite, drawHead, drawCrown, shade } from './skins.js';

const $ = s => document.querySelector(s);
{ const md = document.querySelector('meta[name="description"]'), dl = window.I18N && md && md.getAttribute('data-' + I18N.lang); if(dl) md.setAttribute('content', dl); }
const N = n => String(n);
const rawGet = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
const rawSet = (k, v) => { try{ localStorage.setItem(k, v); }catch(e){} };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = a - b; while(d > Math.PI) d -= Math.PI * 2; while(d < -Math.PI) d += Math.PI * 2; return d; };
const numIn = (v, a, b, d = 0) => { v = +v; return Number.isFinite(v) ? clamp(v, a, b) : d; };
const QS = new URLSearchParams(location.search);
const MP_LOCAL = QS.get('mp') === 'local';
const CAP = clamp(parseInt(QS.get('cap'), 10) || 10, 1, 10), SHARDS = 20;
const AU = makeAudio(), SFX = AU.SFX;
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const fmtT = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const skinName = i => { const s = SKINS[i] || SKINS[0]; return L(s.n[0], s.n[1], s.n[2]); };
const GAME_NAME = L('ثعابين بوبو', 'Bobo Snakes', 'Bobo Yılanları');

/* ======================================================================
   Rules of the arena
   ====================================================================== */
const R = 2000;                      // arena radius
const ROUND = QS.get('round') ? clamp(+QS.get('round') || 180, 5, 600) : 180;
const SNAKES = 12;                   // bots fill the arena up to this
const START_M = 10, MAX_M = 1500;    // mass = length shown to the kid
const SPEED = 165, BOOST = 320, BOOST_COST = 5, BOOST_MIN = 12;
const PS = 4, PCAP = 4096, PMASK = PCAP - 1;    // head path: one point every PS units (ring buffer)
const FOOD_AMB = 800, FCAP = 1700, PCAP_FX = 160;
const GHOST_T = 2;                   // seconds of «sparkle shield» after coming back
const radiusOf = m => 11 + Math.sqrt(clamp(m, 0, 2000)) * .55;
const ptsOf = m => clamp(Math.round(8 + m * .55), 8, 600);
const levelOf = m => Math.max(1, Math.floor(Math.sqrt(Math.max(0, m)) / 2));
const turnOf = r => 3.7 - Math.min(1.7, (r - 12) * .07);
const GOLD = '#ffd166';
const BOT_NAMES = [['ليمونة', 'Lemony', 'Limoncuk'], ['فستقة', 'Pistachio', 'Fıstık'], ['كعكة', 'Cookie', 'Kurabiye'], ['بندقة', 'Hazel', 'Fındık'],
  ['سمسمة', 'Sesame', 'Susam'], ['قمورة', 'Moony', 'Aycık'], ['زيتونة', 'Olive', 'Zeytin'], ['سكّرة', 'Sugar', 'Şeker'], ['بسكوتة', 'Biscuit', 'Bisküvi'],
  ['كاكاو', 'Cocoa', 'Kakao'], ['فلفلة', 'Pepper', 'Biber'], ['جوزة', 'Walnut', 'Ceviz'], ['مشمشة', 'Apricot', 'Kayısı'], ['تمرة', 'Date', 'Hurma']];

/* ======================================================================
   Save (this phone)
   ====================================================================== */
const SAVE_KEY = 'snake_save' + (MP_LOCAL && /^[a-z]$/.test(QS.get('slot') || '') ? '_' + QS.get('slot') : ''), SAVE_V = 1, COIN_CAP = 40;
function freshSave(){ return { v:SAVE_V, skin:0, owned:[0, 1], coins:0, best:0, stars:0, rounds:0, cd:{ d:'', n:0 } }; }
function loadSave(){
  try{
    const v = JSON.parse(rawGet(SAVE_KEY));
    if(v && typeof v === 'object' && v.v === SAVE_V){
      const s = Object.assign(freshSave(), v);
      s.owned = Array.isArray(s.owned) ? [...new Set(s.owned.map(x => x | 0).filter(x => x >= 0 && x < SKINS.length))] : [0, 1];
      [0, 1].forEach(x => { if(!s.owned.includes(x)) s.owned.push(x); });
      s.skin = s.owned.includes(s.skin | 0) ? s.skin | 0 : 0;
      s.coins = clamp(s.coins | 0, 0, 1e7); s.best = clamp(s.best | 0, 0, MAX_M); s.stars = clamp(s.stars | 0, 0, 3); s.rounds = clamp(s.rounds | 0, 0, 1e7);
      if(!s.cd || typeof s.cd !== 'object') s.cd = { d:'', n:0 };
      return s;
    }
  }catch(e){}
  return null;
}
let SAVE = loadSave() || freshSave();
let saveTO = 0;
function persist(now){ clearTimeout(saveTO); if(now) rawSet(SAVE_KEY, JSON.stringify(SAVE)); else saveTO = setTimeout(() => rawSet(SAVE_KEY, JSON.stringify(SAVE)), 400); }
addEventListener('pagehide', () => persist(true));
/* a few Bobo Land coins too (capped per day, like the other games) */
function worldCoins(n){
  if(SAVE.cd.d !== today()) SAVE.cd = { d:today(), n:0 };
  const k = Math.min(n, COIN_CAP - SAVE.cd.n);
  if(k > 0){ SAVE.cd.n += k; try{ if(window.World) World.addCoins(k, L('لثعابين بوبو', 'for Bobo Snakes', 'Bobo Yılanları için')); }catch(e){} }
  persist();
}

/* ======================================================================
   Canvas
   ====================================================================== */
const canvas = $('#cv'), ctx = canvas.getContext('2d', { alpha:false });
let W = innerWidth, H = innerHeight, DPR = 1, quality = 2, lastFps = 60;
function resize(){
  W = innerWidth; H = innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, quality === 2 ? 2 : quality === 1 ? 1.4 : 1);
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 120));
resize();

/* ======================================================================
   Snakes. Each keeps the path of its head (ring buffer); the body is drawn along that path, so a far-away snake only
   needs its head to arrive over the network.
   kind: 'me' | 'bot' (simulated here, I run the bots) | 'rb' (a bot run by another phone) | 'rp' (another kid)
   ====================================================================== */
class Snake{
  constructor(id, kind){
    this.id = id; this.kind = kind;
    this.px = new Float32Array(PCAP); this.py = new Float32Array(PCAP); this.ph = 0; this.pn = 0;
    this.x = 0; this.y = 0; this.a = 0; this.ta = 0; this.m = START_M; this.sk = 0; this.bo = false; this.ghost = 0;
    this.alive = true; this.vis = true; this.buf = []; this.seen = 0; this.idx = -1; this.dropT = 0; this.think = Math.random() * .2;
    this.skill = .5; this.fx = 0; this.fy = 0; this.fv = 0; this.nm = 0; this.n = 0; this.r = 0; this.blink = 0;
  }
  get rad(){ return radiusOf(this.m); }
  get pts(){ return ptsOf(this.m); }
  get sp(){ return this.rad * .6; }
}
function pathReset(s, x, y, a){
  s.x = x; s.y = y; s.a = s.ta = a;
  const need = Math.min(PCAP - 1, Math.ceil(ptsOf(MAX_M) * radiusOf(MAX_M) * .6 / PS) + 2), n = Math.min(need, Math.ceil(s.pts * s.sp / PS) + 4);
  const ca = Math.cos(a), sa = Math.sin(a);
  s.ph = n - 1; s.pn = n;
  for(let i = 0; i < n; i++){ const k = n - 1 - i; s.px[i] = x - ca * PS * k; s.py[i] = y - sa * PS * k; }
}
function pathPush(s){
  const lx = s.px[s.ph], ly = s.py[s.ph], dx = s.x - lx, dy = s.y - ly, d = Math.hypot(dx, dy);
  if(d < PS) return;
  const n = Math.min(64, Math.floor(d / PS)), ux = dx / d * PS, uy = dy / d * PS;
  for(let k = 1; k <= n; k++){ s.ph = (s.ph + 1) & PMASK; s.px[s.ph] = lx + ux * k; s.py[s.ph] = ly + uy * k; }
  s.pn = Math.min(PCAP - 1, s.pn + n);
}
/* body point i (0 = head) */
const _pt = { x:0, y:0 };
function bodyPt(s, i, sp){
  if(i === 0){ _pt.x = s.x; _pt.y = s.y; return _pt; }
  const k = Math.min(s.pn - 1, Math.round(i * sp / PS)), j = (s.ph - k) & PMASK;
  _pt.x = s.px[j]; _pt.y = s.py[j]; return _pt;
}

const SN = [];          // every snake in the arena
let me = null;
const meShown = () => me && me.alive && (state === 'play');

/* ======================================================================
   Food: pooled arrays + a grid rebuilt every frame
   ====================================================================== */
const FX = new Float32Array(FCAP), FY = new Float32Array(FCAP), FV = new Float32Array(FCAP), FS = new Float32Array(FCAP), FP = new Float32Array(FCAP);
const FA = new Uint8Array(FCAP), FAMB = new Uint8Array(FCAP), FCOL = new Array(FCAP).fill(GOLD);
let fFree = [], fAlive = 0, fAmb = 0;
for(let i = FCAP - 1; i >= 0; i--) fFree.push(i);
function addFood(x, y, v, col, amb){
  if(!fFree.length) return -1;
  const i = fFree.pop(); FX[i] = x; FY[i] = y; FV[i] = v; FS[i] = clamp(3.5 + v * 1.6, 3.5, 13); FP[i] = Math.random() * 6.3; FA[i] = 1; FAMB[i] = amb ? 1 : 0; FCOL[i] = col;
  fAlive++; if(amb) fAmb++;
  return i;
}
function delFood(i){ if(!FA[i]) return; FA[i] = 0; fAlive--; if(FAMB[i]) fAmb--; fFree.push(i); }
function randIn(rad){ const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * rad; return [Math.cos(a) * d, Math.sin(a) * d]; }
function fillFood(n){ for(let k = 0; k < n && fAmb < FOOD_AMB && fFree.length > 120; k++){ const [x, y] = randIn(R - 30); addFood(x, y, Math.random() < .12 ? 2 : 1, GOLD, true); } }

const CELL = 80, GW = Math.ceil(R * 2 / CELL) + 1, NCELL = GW * GW;
const cellOf = (x, y) => clamp(Math.floor((x + R) / CELL), 0, GW - 1) + clamp(Math.floor((y + R) / CELL), 0, GW - 1) * GW;
const FGH = new Int32Array(NCELL), FGN = new Int32Array(FCAP);
function buildFoodGrid(){ FGH.fill(-1); for(let i = 0; i < FCAP; i++) if(FA[i]){ const c = cellOf(FX[i], FY[i]); FGN[i] = FGH[c]; FGH[c] = i; } }
/* body segments of every snake */
const GCAP = 16000, GX = new Float32Array(GCAP), GY = new Float32Array(GCAP), GR = new Float32Array(GCAP), GS = new Int16Array(GCAP), GN = new Int32Array(GCAP), GH = new Int32Array(NCELL);
let gCount = 0;
function buildBodyGrid(){
  GH.fill(-1); gCount = 0;
  for(let si = 0; si < SN.length; si++){
    const s = SN[si]; s.idx = si;
    if(!s.alive || !s.vis || s.ghost > 0 || (s === me && !meShown())) continue;
    const r = s.rad, sp = s.sp, n = s.pts;
    for(let i = 0; i < n && gCount < GCAP; i++){
      const p = bodyPt(s, i, sp), c = cellOf(p.x, p.y), e = gCount++;
      GX[e] = p.x; GY[e] = p.y; GR[e] = r; GS[e] = si; GN[e] = GH[c]; GH[c] = e;
    }
  }
}
/* the first other snake whose body is within `rad` of (x,y) (−1 = none) */
function bodyHit(x, y, rad, self){
  const c0 = clamp(Math.floor((x - rad - 40 + R) / CELL), 0, GW - 1), c1 = clamp(Math.floor((x + rad + 40 + R) / CELL), 0, GW - 1);
  const r0 = clamp(Math.floor((y - rad - 40 + R) / CELL), 0, GW - 1), r1 = clamp(Math.floor((y + rad + 40 + R) / CELL), 0, GW - 1);
  for(let cy = r0; cy <= r1; cy++) for(let cx = c0; cx <= c1; cx++){
    for(let e = GH[cx + cy * GW]; e >= 0; e = GN[e]){
      if(GS[e] === self) continue;
      const dx = GX[e] - x, dy = GY[e] - y, rr = rad + GR[e] * .8;
      if(dx * dx + dy * dy < rr * rr) return GS[e];
    }
  }
  return -1;
}

/* ======================================================================
   Sparkles (pooled)
   ====================================================================== */
const QX = new Float32Array(PCAP_FX), QY = new Float32Array(PCAP_FX), QVX = new Float32Array(PCAP_FX), QVY = new Float32Array(PCAP_FX), QL = new Float32Array(PCAP_FX), QS0 = new Float32Array(PCAP_FX);
const QC = new Array(PCAP_FX).fill(GOLD);
let qNext = 0;
function sparkle(x, y, n, col, spd = 120, size = 6){
  for(let k = 0; k < n; k++){
    const i = qNext; qNext = (qNext + 1) % PCAP_FX;
    const a = Math.random() * 6.283, v = spd * (.3 + Math.random() * .7);
    QX[i] = x; QY[i] = y; QVX[i] = Math.cos(a) * v; QVY[i] = Math.sin(a) * v; QL[i] = .5 + Math.random() * .5; QS0[i] = size * (.6 + Math.random() * .6); QC[i] = col;
  }
}

/* ======================================================================
   Input: floating joystick (touch), mouse aim, keyboard; ⚡ boost
   ====================================================================== */
const touchEl = $('#touch'), joyEl = $('#joy'), knobEl = $('#knob'), boostBtn = $('#btnBoost');
const inp = { ang:null, boost:false, joyId:null, jx:0, jy:0, mouse:false, mx:0, my:0, keys:new Set(), btnB:false, mouseB:false };
let testInput = null;
touchEl.addEventListener('pointerdown', e => {
  if(state !== 'play') return;
  AU.ac();
  if(e.pointerType === 'mouse'){ inp.mouse = true; inp.mx = e.clientX; inp.my = e.clientY; inp.mouseB = true; return; }
  if(inp.joyId !== null) return;
  inp.joyId = e.pointerId; inp.jx = e.clientX; inp.jy = e.clientY;
  joyEl.style.left = inp.jx + 'px'; joyEl.style.top = inp.jy + 'px'; joyEl.hidden = false; knobEl.style.transform = '';
  try{ touchEl.setPointerCapture(e.pointerId); }catch(err){}
});
touchEl.addEventListener('pointermove', e => {
  if(e.pointerType === 'mouse'){ inp.mouse = true; inp.mx = e.clientX; inp.my = e.clientY; return; }
  if(e.pointerId !== inp.joyId) return;
  let dx = e.clientX - inp.jx, dy = e.clientY - inp.jy; const d = Math.hypot(dx, dy);
  if(d > 10) inp.ang = Math.atan2(dy, dx);
  if(d > 48){ dx *= 48 / d; dy *= 48 / d; }
  knobEl.style.transform = `translate(${dx}px,${dy}px)`;
});
const joyEnd = e => {
  if(e.pointerType === 'mouse'){ inp.mouseB = false; return; }
  if(e.pointerId !== inp.joyId) return;
  inp.joyId = null; joyEl.hidden = true;
};
touchEl.addEventListener('pointerup', joyEnd); touchEl.addEventListener('pointercancel', joyEnd);
const boostOn = e => { e.preventDefault(); e.stopPropagation(); AU.ac(); inp.btnB = true; boostBtn.classList.add('on'); };
const boostOff = e => { if(e) e.stopPropagation(); inp.btnB = false; boostBtn.classList.remove('on'); };
boostBtn.addEventListener('pointerdown', boostOn); boostBtn.addEventListener('pointerup', boostOff); boostBtn.addEventListener('pointercancel', boostOff); boostBtn.addEventListener('pointerleave', boostOff);
boostBtn.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if(state === 'mp') return;
  const k = e.key; inp.keys.add(k);
  if(k === ' ' || k === 'Shift') { if(state === 'play') e.preventDefault(); }
  if(k === 'Escape' && state === 'play') showPause();
});
addEventListener('keyup', e => inp.keys.delete(e.key));
addEventListener('blur', () => { inp.keys.clear(); boostOff(); inp.mouseB = false; });
function clearInput(){ inp.joyId = null; joyEl.hidden = true; inp.keys.clear(); boostOff(); inp.mouseB = false; inp.ang = null; }
function readInput(dt){
  if(testInput){ if(testInput.a != null) inp.ang = testInput.a; inp.boost = !!testInput.b; return; }
  const ks = inp.keys;
  const kx = (ks.has('ArrowRight') || ks.has('d') || ks.has('D') ? 1 : 0) - (ks.has('ArrowLeft') || ks.has('a') || ks.has('A') ? 1 : 0);
  const ky = (ks.has('ArrowDown') || ks.has('s') || ks.has('S') ? 1 : 0) - (ks.has('ArrowUp') || ks.has('w') || ks.has('W') ? 1 : 0);
  if(kx || ky) inp.ang = Math.atan2(ky, kx);
  else if(inp.mouse && inp.joyId === null && me){ const sx = (me.x - cam.x) * cam.z + W / 2, sy = (me.y - cam.y) * cam.z + H / 2, dx = inp.mx - sx, dy = inp.my - sy; if(dx * dx + dy * dy > 100) inp.ang = Math.atan2(dy, dx); }
  inp.boost = inp.btnB || inp.mouseB || ks.has(' ') || ks.has('Shift');
}

/* ======================================================================
   Moving snakes (the ones simulated on this phone)
   ====================================================================== */
function steer(s, dt){
  const tr = turnOf(s.rad), d = angDiff(s.ta, s.a), mx = tr * dt;
  s.a += Math.abs(d) < mx ? d : Math.sign(d) * mx;
  if(s.a > Math.PI) s.a -= Math.PI * 2; else if(s.a < -Math.PI) s.a += Math.PI * 2;
}
function moveSim(s, dt){
  s.bo = s.bo && s.m > BOOST_MIN;
  const v = s.bo ? BOOST : SPEED;
  steer(s, dt);
  s.x += Math.cos(s.a) * v * dt; s.y += Math.sin(s.a) * v * dt;
  // the arena edge is soft: slide along it and turn back in (no harm)
  const d = Math.hypot(s.x, s.y), lim = R - s.rad;
  if(d > lim){ s.x *= lim / d; s.y *= lim / d; const inward = Math.atan2(-s.y, -s.x); s.ta = inward + angDiff(s.a, inward) * .3; s.a += angDiff(s.ta, s.a) * Math.min(1, dt * 6); }
  if(s.bo){
    s.m = Math.max(BOOST_MIN, s.m - BOOST_COST * dt);
    s.dropT -= dt;
    if(s.dropT <= 0){ s.dropT = .22; const p = bodyPt(s, s.pts - 1, s.sp); addFood(p.x + (Math.random() - .5) * 8, p.y + (Math.random() - .5) * 8, .6, SKINS[s.sk].c1, false); }
  }
  if(s.ghost > 0) s.ghost = Math.max(0, s.ghost - dt);
  pathPush(s);
}
/* eat: every snake removes the dots under its head (so the picture is the same for everybody); only the snakes simulated
   here grow from them (the others send their own length) */
function eat(s, dt){
  const sim = s.kind === 'me' || s.kind === 'bot', r = s.rad, mag = sim ? r * 2.6 + 30 : 0, reach = Math.max(mag, r + 14);
  const c0 = clamp(Math.floor((s.x - reach + R) / CELL), 0, GW - 1), c1 = clamp(Math.floor((s.x + reach + R) / CELL), 0, GW - 1);
  const r0 = clamp(Math.floor((s.y - reach + R) / CELL), 0, GW - 1), r1 = clamp(Math.floor((s.y + reach + R) / CELL), 0, GW - 1);
  for(let cy = r0; cy <= r1; cy++) for(let cx = c0; cx <= c1; cx++){
    for(let i = FGH[cx + cy * GW]; i >= 0; i = FGN[i]){
      if(!FA[i]) continue;
      const dx = s.x - FX[i], dy = s.y - FY[i], d2 = dx * dx + dy * dy, er = r + FS[i];
      if(d2 < er * er){
        if(sim) s.m = Math.min(MAX_M, s.m + FV[i]);
        if(s === me){ SFX.eat(); stats.eaten++; }
        if(onScreen(FX[i], FY[i], 20) && Math.random() < .5) sparkle(FX[i], FY[i], 2, FCOL[i], 60, 4);
        delFood(i);
      }else if(sim && d2 < mag * mag){
        const d = Math.sqrt(d2), k = Math.min(1, dt * 7);
        FX[i] += dx / d * Math.min(d, 260 * dt * 2) * k; FY[i] += dy / d * Math.min(d, 260 * dt * 2) * k;
      }
    }
  }
}
/* a snake flies into sparkly dots: its length is spread along its body */
function burst(s){
  const n = s.pts, sp = s.sp, cnt = clamp(Math.round(n / 2), 6, 90), step = n / cnt, val = clamp(s.m * .75 / cnt, .8, 8), col = SKINS[s.sk].c1;
  for(let k = 0; k < cnt; k++){
    const p = bodyPt(s, Math.floor(k * step), sp);
    addFood(p.x + (Math.random() - .5) * s.rad, p.y + (Math.random() - .5) * s.rad, val, col, false);
  }
  if(onScreen(s.x, s.y, 200)){ sparkle(s.x, s.y, 26, '#ffffff', 220, 7); sparkle(s.x, s.y, 14, col, 160, 8); }
}

/* ======================================================================
   Bots (only the phone that runs them: offline always me; online the kid with the lowest id)
   ====================================================================== */
let botSeq = 1, amHost = true, botSpawnT = 0;
function freeSpot(minD){
  for(let t = 0; t < 30; t++){
    const [x, y] = randIn(R * .85);
    if(SN.every(s => !s.alive || !s.vis || Math.hypot(s.x - x, s.y - y) > minD)) return [x, y];
  }
  return randIn(R * .85);
}
function spawnBot(){
  const b = new Snake('b' + botSeq, 'bot'); b.n = botSeq++;
  const used = new Set(SN.filter(s => s.kind === 'bot' || s.kind === 'rb').map(s => s.nm));
  let nm = Math.floor(Math.random() * BOT_NAMES.length); for(let k = 0; k < BOT_NAMES.length && used.has(nm); k++) nm = (nm + 1) % BOT_NAMES.length;
  b.nm = nm; b.sk = Math.floor(Math.random() * SKINS.length);
  const big = Math.random();
  b.m = big < .12 ? 160 + Math.random() * 140 : 10 + Math.pow(Math.random(), 2) * 90;
  b.skill = .25 + Math.random() * .75;
  const [x, y] = freeSpot(500); pathReset(b, x, y, Math.random() * 6.283);
  b.ghost = 1; b.seen = performance.now();
  SN.push(b);
  return b;
}
function removeSnake(s){ const i = SN.indexOf(s); if(i >= 0) SN.splice(i, 1); }
function wantBots(){ const kids = (meShown() || state === 'pause' ? 1 : 0) + [...SN].filter(s => s.kind === 'rp' && s.vis).length; return Math.max(2, SNAKES - Math.max(1, kids)); }
function botThink(b){
  const r = b.rad, look = r * 3 + 50 + b.skill * 70;
  // a dot to go for: the best value / distance nearby (death dots are worth a lot)
  if(b.fv <= 0 || Math.random() < .25){
    b.fv = 0; let best = 0;
    const rad = 320, c0 = clamp(Math.floor((b.x - rad + R) / CELL), 0, GW - 1), c1 = clamp(Math.floor((b.x + rad + R) / CELL), 0, GW - 1);
    const r0 = clamp(Math.floor((b.y - rad + R) / CELL), 0, GW - 1), r1 = clamp(Math.floor((b.y + rad + R) / CELL), 0, GW - 1);
    for(let cy = r0; cy <= r1; cy += 1) for(let cx = c0; cx <= c1; cx += 1) for(let i = FGH[cx + cy * GW]; i >= 0; i = FGN[i]){
      const dx = FX[i] - b.x, dy = FY[i] - b.y, d = Math.hypot(dx, dy) + 30;
      const front = Math.cos(angDiff(Math.atan2(dy, dx), b.a)) * .5 + 1;
      const sc = FV[i] * front / d; if(sc > best){ best = sc; b.fx = FX[i]; b.fy = FY[i]; b.fv = FV[i]; }
    }
  }
  // clever bots sometimes try to curl in front of a smaller snake's head
  let hx = 0, hy = 0, hunt = false;
  if(b.skill > .7 && b.m > 40){
    for(const s of SN){ if(s === b || !s.alive || !s.vis || s.ghost > 0 || s.m > b.m * .8) continue; const d = Math.hypot(s.x - b.x, s.y - b.y); if(d < 260){ hx = s.x + Math.cos(s.a) * (90 + s.rad * 2); hy = s.y + Math.sin(s.a) * (90 + s.rad * 2); hunt = true; break; } }
  }
  let bestA = b.a, bestS = -1e9, danger0 = 0;
  for(const off of [0, -.35, .35, -.8, .8, -1.4, 1.4, -2.2, 2.2]){
    const a = b.a + off, ca = Math.cos(a), sa = Math.sin(a);
    let sc = -Math.abs(off) * .25, dg = 0;
    for(const f of [.35, .65, 1]){
      const px = b.x + ca * look * f, py = b.y + sa * look * f;
      if(px * px + py * py > (R - 40) * (R - 40)){ dg = Math.max(dg, 1.2 - f * .5); break; }
      if(bodyHit(px, py, r + 10 + b.skill * 10, b.idx) >= 0){ dg = Math.max(dg, 1.4 - f * .6); break; }
    }
    if(off === 0) danger0 = dg;
    sc -= dg * 10;
    if(hunt) sc += Math.cos(angDiff(Math.atan2(hy - b.y, hx - b.x), a)) * 1.6;
    else if(b.fv > 0) sc += Math.cos(angDiff(Math.atan2(b.fy - b.y, b.fx - b.x), a)) * 1.2;
    if(sc > bestS){ bestS = sc; bestA = a; }
  }
  b.ta = bestA;
  const fd = Math.hypot(b.fx - b.x, b.fy - b.y);
  b.bo = b.m > 25 && danger0 === 0 && ((hunt && Math.random() < .5) || (b.fv >= 2 && fd < 220 && Math.random() < .6)) && Math.random() < .3 + b.skill * .5;
}
function stepBots(dt){
  for(const b of SN){
    if(b.kind !== 'bot') continue;
    b.think -= dt;
    if(b.think <= 0){ b.think = .1 + (1 - b.skill) * .15 + Math.random() * .05; botThink(b); }
    moveSim(b, dt);
    // a lazy bot wanders a bit
    if(b.skill < .5 && Math.random() < dt * .4) b.ta += (Math.random() - .5) * 1.2;
  }
  // keep about 12 snakes in the arena
  const bots = SN.filter(s => s.kind === 'bot'), want = wantBots();
  botSpawnT -= dt;
  if(bots.length < want && botSpawnT <= 0){ spawnBot(); botSpawnT = bots.length < want - 4 ? 0 : .8; }
  else if(bots.length > want){ const b = bots.sort((p, q) => p.m - q.m)[0]; removeSnake(b); mpSend('bp', { n:b.n, q:1 }); }
}

/* ======================================================================
   The other phones' snakes: interpolate the head 120 ms in the past, then follow its path
   ====================================================================== */
const INTERP = 130;
function stepRemote(s, dt, now){
  const b = s.buf; if(!b.length) return;
  const rt = now - INTERP;
  let i = b.length - 1; while(i > 0 && b[i - 1].t > rt) i--;
  const q = b[i], pr = i > 0 ? b[i - 1] : null;
  let x, y, a;
  if(pr && q.t > rt){ const k = clamp((rt - pr.t) / Math.max(1, q.t - pr.t), 0, 1); x = lerp(pr.x, q.x, k); y = lerp(pr.y, q.y, k); a = pr.a + angDiff(q.a, pr.a) * k; }
  else { const ex = clamp((rt - q.t) / 1000, 0, .25), v = q.bo ? BOOST : SPEED; x = q.x + Math.cos(q.a) * v * ex; y = q.y + Math.sin(q.a) * v * ex; a = q.a; }
  const last = b[b.length - 1];
  s.m = last.m; s.bo = last.bo; s.ghost = last.g ? 1 : 0;
  if(Math.hypot(x - s.x, y - s.y) > 300){ pathReset(s, x, y, a); }
  else { s.x = x; s.y = y; s.a = a; pathPush(s); }
  while(b.length > 2 && b[1].t < rt) b.shift();
}

/* ======================================================================
   Camera + drawing
   ====================================================================== */
const cam = { x:0, y:0, z:1, follow:null };
function onScreen(x, y, m){ const hw = W / 2 / cam.z + m, hh = H / 2 / cam.z + m; return Math.abs(x - cam.x) < hw && Math.abs(y - cam.y) < hh; }
function camStep(dt){
  let t = meShown() ? me : (me && state === 'play' ? me : null);
  if(!t){ if(!cam.follow || !SN.includes(cam.follow) || !cam.follow.alive){ cam.follow = SN.filter(s => s.vis && s.alive).sort((p, q) => q.m - p.m)[0] || null; } t = cam.follow; }
  if(t){ const k = 1 - Math.exp(-dt * 6); cam.x = lerp(cam.x, t.x, k); cam.y = lerp(cam.y, t.y, k); }
  const base = Math.min(W, H) / 560, r = t ? t.rad : 12;
  const zt = base * clamp(1.15 - (r - 12) * .018, .62, 1.15) * (state === 'menu' || state === 'skins' || state === 'mp' ? .85 : 1);
  cam.z = lerp(cam.z, zt, 1 - Math.exp(-dt * 2));
}
const BG = '#101a30', BG_OUT = '#070c18';
function drawWorld(t){
  const z = cam.z * DPR;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = BG_OUT; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(z, 0, 0, z, canvas.width / 2 - cam.x * z, canvas.height / 2 - cam.y * z);
  const hw = W / 2 / cam.z, hh = H / 2 / cam.z, x0 = cam.x - hw, x1 = cam.x + hw, y0 = cam.y - hh, y1 = cam.y + hh;
  // the playfield + a soft grid
  ctx.fillStyle = BG; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,.055)'; ctx.lineWidth = 1.5 / cam.z * 1.2; ctx.beginPath();
  const G = 64;
  for(let gx = Math.floor(x0 / G) * G; gx <= x1; gx += G){ ctx.moveTo(gx, y0); ctx.lineTo(gx, y1); }
  for(let gy = Math.floor(y0 / G) * G; gy <= y1; gy += G){ ctx.moveTo(x0, gy); ctx.lineTo(x1, gy); }
  ctx.stroke(); ctx.restore();
  ctx.strokeStyle = 'rgba(255,143,177,.55)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, R + 5, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,143,177,.18)'; ctx.lineWidth = 40; ctx.beginPath(); ctx.arc(0, 0, R + 25, 0, 7); ctx.stroke();
  // dots
  for(let i = 0; i < FCAP; i++){
    if(!FA[i]) continue;
    const x = FX[i], y = FY[i]; if(x < x0 - 20 || x > x1 + 20 || y < y0 - 20 || y > y1 + 20) continue;
    const s = FS[i] * (3.2 + Math.sin(t * 3 + FP[i]) * .45);
    ctx.drawImage(dotSprite(FCOL[i]), x - s, y - s, s * 2, s * 2);
  }
  // snakes: smaller ones first so the big ones are on top
  const order = SN.filter(s => s.alive && s.vis).sort((p, q) => p.m - q.m);
  for(const s of order) drawSnake(s, t, x0, x1, y0, y1);
  // sparkles
  for(let i = 0; i < PCAP_FX; i++){
    if(QL[i] <= 0) continue;
    const s = QS0[i] * QL[i] * 2; ctx.globalAlpha = Math.min(1, QL[i] * 2);
    ctx.drawImage(dotSprite(QC[i]), QX[i] - s, QY[i] - s, s * 2, s * 2);
  }
  ctx.globalAlpha = 1;
  drawLabels(order);
}
function drawSnake(s, t, x0, x1, y0, y1){
  const sk = SKINS[s.sk] || SKINS[0], spr = sprites(s.sk), r = s.rad, sp = s.sp, n = s.pts, m = r + 4;
  const blink = s.ghost > 0 ? (.45 + .3 * Math.sin(t * 18)) : 1;
  ctx.globalAlpha = blink;
  if(s.bo){
    const g = r * 3.2;
    for(let i = n - 1; i >= 0; i -= 2){ const p = bodyPt(s, i, sp); if(p.x < x0 - g || p.x > x1 + g || p.y < y0 - g || p.y > y1 + g) continue; ctx.drawImage(spr.glow, p.x - g / 2 * 1.4, p.y - g / 2 * 1.4, g * 1.4, g * 1.4); }
  }
  for(let i = n - 1; i >= 1; i--){
    const p = bodyPt(s, i, sp); if(p.x < x0 - m || p.x > x1 + m || p.y < y0 - m || p.y > y1 + m) continue;
    const rr = r * (i > n - 6 ? .7 + (n - i) * .06 : 1);
    ctx.drawImage(spr.b && patOn(sk.pat, i) ? spr.b : spr.a, p.x - rr, p.y - rr, rr * 2, rr * 2);
  }
  if(s.x > x0 - m * 2 && s.x < x1 + m * 2 && s.y > y0 - m * 2 && s.y < y1 + m * 2){
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
    let lx = 1, ly = 0;
    if(s === me && inp.ang != null){ const d = angDiff(inp.ang, s.a); lx = Math.cos(d); ly = Math.sin(d); }
    drawHead(ctx, sk, r, lx, ly);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
let leaderId = null;
function drawLabels(order){
  const z = cam.z;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for(const s of order){
    const sx = (s.x - cam.x) * z + W / 2, sy = (s.y - cam.y) * z + H / 2;
    if(sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) continue;
    const top = sy - s.rad * z - 14, lv = N(levelOf(s.m)), name = s === me ? L('إنت', 'You', 'Sen') : nameOf(s);
    ctx.font = '800 13px "Baloo Bhaijaan 2", Tajawal, system-ui, sans-serif';
    const tw = ctx.measureText(name).width, bw = 20, total = tw + bw + 4, lx = sx - total / 2;
    // level badge
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(lx + bw / 2, top, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#4a2c00'; ctx.fillText(lv, lx + bw / 2, top + 1);
    ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 3.5; ctx.strokeText(name, lx + bw + 4 + tw / 2, top + 1);
    ctx.fillStyle = s === me ? '#ffe08a' : '#ffffff'; ctx.fillText(name, lx + bw + 4 + tw / 2, top + 1);
    if(s.id === leaderId) drawCrown(ctx, sx, top - 20, 13);
  }
}

/* ======================================================================
   HUD
   ====================================================================== */
const hudEl = $('#hud'), boardEl = $('#board'), chipEl = $('#roomChip');
let state = 'menu', hudT = 0;
function setPlayUI(on){ hudEl.hidden = !on; boostBtn.hidden = !on; chipEl.hidden = !on || !chipText(); if(!on){ joyEl.hidden = true; } }
function nameOf(s){
  if(!s) return '';
  if(s === me) return L('إنت', 'You', 'Sen');
  if(s.kind === 'bot' || s.kind === 'rb'){ const n = BOT_NAMES[s.nm] || BOT_NAMES[0]; return L(n[0], n[1], n[2]); }
  const n = BoboRT.who(s.id, ''); if(n) return n;
  return L('صاحب', 'Buddy', 'Arkadaş') + ' ' + N((s.c | 0) + 1);
}
const esc = s => String(s).replace(/[&<>"'`]/g, c => '&#' + c.charCodeAt(0) + ';');
function ranking(){ return SN.filter(s => s.alive && s.vis && (s !== me || meShown())).sort((p, q) => q.m - p.m); }
function hudFrame(dt){
  hudT -= dt; if(hudT > 0) return; hudT = .25;
  const rk = ranking(); leaderId = rk.length ? rk[0].id : null;
  if(state !== 'play' && state !== 'pause') return;
  const tm = $('#hudTime'); tm.textContent = '⏱ ' + fmtT(round.left); tm.classList.toggle('low', round.left <= 30);
  $('#hudLen').textContent = '📏 ' + N(Math.floor(me ? me.m : 0)) + '  ⭐' + N(levelOf(me ? me.m : 0));
  let h = '', mine = -1;
  rk.forEach((s, i) => { if(s === me) mine = i; });
  rk.slice(0, 5).forEach((s, i) => { h += `<div class="${s === me ? 'me' : ''}"><i>${i === 0 ? '👑' : N(i + 1)}</i><span dir="auto">${esc(nameOf(s))}</span><i>${N(Math.floor(s.m))}</i></div>`; });
  if(mine >= 5) h += `<div class="sep"></div><div class="me"><i>${N(mine + 1)}</i><span dir="auto">${esc(nameOf(me))}</span><i>${N(Math.floor(me.m))}</i></div>`;
  if(boardEl.innerHTML !== h) boardEl.innerHTML = h;
  const ct = chipText(); chipEl.hidden = !ct; if(chipEl.textContent !== ct) chipEl.textContent = ct;
  boostBtn.classList.toggle('off', !!me && me.m <= BOOST_MIN + .5);
}
function popText(text){ const box = $('#pops'); while(box.children.length > 1) box.firstChild.remove(); const d = document.createElement('div'); d.className = 'pop'; d.textContent = text; box.appendChild(d); setTimeout(() => d.remove(), 1700); }
let toastTO = 0;
function toast(text, ms = 3500){ const el = $('#toast'); el.textContent = text; el.hidden = false; clearTimeout(toastTO); toastTO = setTimeout(() => { el.hidden = true; }, ms); }

/* ======================================================================
   The round
   ====================================================================== */
const round = { left:ROUND, best:START_M, deaths:0, deadT:0, r:0 };
const stats = { eaten:0, deaths:0, boosts:0, rounds:0 };
function spawnMe(){
  if(!me){ me = new Snake('me', 'me'); }
  me.sk = SAVE.skin; me.m = START_M; me.alive = true; me.vis = true; me.ghost = GHOST_T; me.bo = false;
  const [x, y] = freeSpot(420); pathReset(me, x, y, Math.atan2(-y, -x));
  if(!SN.includes(me)) SN.push(me);
  cam.x = x; cam.y = y;
  round.r++;
}
function startRound(){
  AU.ac(); hideOverlay(); clearInput();
  state = 'play'; setPlayUI(true);
  round.left = ROUND; round.best = START_M; round.deaths = 0; round.deadT = 0;
  spawnMe(); SFX.respawn();
  popText('🐍 ' + L('يلّا! كُل النقاط', 'Go! Eat the dots', 'Hadi! Noktaları ye'));
  if(MP.screen === 'off') pubJoin(1);
  MP.sentAt = 0;
}
function meFlies(){
  if(!me || !me.alive) return;
  burst(me); me.alive = false; me.vis = false; round.deaths++; stats.deaths++;
  if(mpActive()){ mpSend('p', { w:1, d:1 }); MP.away = true; MP.sentAt = performance.now(); }
  round.deadT = 1.6; SFX.fly();
  popText('💫 ' + L('طِرت! جرّب كمان', 'Whoosh! Try again', 'Uçtun! Tekrar dene'));
  clearInput();
}
function stepRound(dt){
  if(state !== 'play') return;
  round.left -= dt;
  if(me && me.alive) round.best = Math.max(round.best, me.m);
  if(me && !me.alive){
    round.deadT -= dt;
    if(round.deadT <= 0 && round.left > 0){ spawnMe(); SFX.respawn(); }
  }
  if(round.left <= 0) endRound();
}
function starsOf(m){ return m >= 300 ? 3 : m >= 150 ? 2 : m >= 50 ? 1 : 0; }
function endRound(){
  if(state !== 'play') return;
  const best = Math.floor(round.best), stars = starsOf(best), place = 1 + ranking().filter(s => s !== me && s.m > best).length;
  state = 'end'; setPlayUI(false); clearInput();
  if(me){ me.alive = false; me.vis = false; }
  const newBest = best > SAVE.best;
  SAVE.best = Math.max(SAVE.best, best); SAVE.stars = Math.max(SAVE.stars, stars); SAVE.rounds++; stats.rounds++;
  const coins = Math.max(1, Math.floor(best / 15)) + (place === 1 ? 5 : 0) + stars * 2;
  SAVE.coins += coins; persist(true);
  worldCoins(3 + stars * 2);
  SFX.end(); setTimeout(() => SFX.coin(), 500);
  showOverlay('dim'); card.className = 'card';
  card.innerHTML = `<div class="stars">${[0, 1, 2].map(i => `<i class="${i < stars ? 'on' : ''}" style="animation-delay:${.2 + i * .25}s">⭐</i>`).join('')}</div>
    <h2>${L('خلصت الجولة!', 'Round over!', 'Tur bitti!')}</h2>
    <div class="row"><span class="tag" style="--rc:#cfe9ff">📏 ${N(best)}</span>${place ? `<span class="tag" style="--rc:#ffe9b0">${place === 1 ? '👑' : '🏅'} #${N(place)}</span>` : ''}<span class="tag" style="--rc:#ffe27a">+${N(coins)} 🪙</span></div>
    <p>${newBest ? '🏆 ' + L('أطول ثعبان إلك لهلّق!', 'Your longest snake ever!', 'Şimdiye kadarki en uzun yılanın!') : '🏆 ' + L('أحسن طول:', 'Best length:', 'En iyi uzunluk:') + ' ' + N(SAVE.best)}</p>
    <div class="row"><button class="big-btn mint" id="bAgain">🔁 ${L('جولة كمان', 'Play again', 'Tekrar oyna')}</button></div>
    <div class="row"><button class="ghost-btn" id="bSkins">🎨 ${L('الألوان', 'Looks', 'Görünümler')} · ${N(SAVE.coins)} 🪙</button><button class="ghost-btn" id="bMenu">🏠 ${L('القائمة', 'Menu', 'Menü')}</button></div>`;
  $('#bAgain').onclick = () => { SFX.tap(); startRound(); };
  $('#bSkins').onclick = () => { SFX.tap(); showSkins('menu'); };
  $('#bMenu').onclick = () => { SFX.tap(); showMenu(); };
}

/* ======================================================================
   Cards: menu, looks, pause
   ====================================================================== */
const overlay = $('#overlay'), card = $('#card');
function showOverlay(cls){ overlay.hidden = false; overlay.className = 'overlay ' + (cls || ''); }
function hideOverlay(){ overlay.hidden = true; }
function sndBtn(){ return `<button class="icon-btn sndbtn" id="bSnd" aria-label="${L('الصوت', 'Sound', 'Ses')}">${AU.muted ? '🔇' : '🔊'}</button>`; }
function wireSnd(){ const b = $('#bSnd'); if(b) b.onclick = () => { AU.setMuted(!AU.muted); b.textContent = AU.muted ? '🔇' : '🔊'; if(!AU.muted) SFX.tap(); }; }
/* a little snake picture for the cards */
function drawPreview(cv, i){
  const w = cv.clientWidth || 140, h = cv.clientHeight || 46, d = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(w * d); cv.height = Math.round(h * d);
  const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0);
  const s = SKINS[i], spr = sprites(i), r = Math.min(h * .27, w / 12), n = 6;
  for(let k = n; k >= 1; k--){ const x = w / 2 - r * 1.3 * k + r * 3.2, y = h / 2 + Math.sin(k * .9) * r * .5, rr = r * (k > n - 2 ? .8 : 1); c.drawImage(spr.b && patOn(s.pat, k) ? spr.b : spr.a, x - rr, y - rr, rr * 2, rr * 2); }
  c.save(); c.translate(w / 2 + r * 3.2, h / 2); drawHead(c, s, r, 1, 0); c.restore();
}
function showMenu(){
  if(!MP.pub && (MP.t || MP.screen !== 'off')) coStop();
  state = 'menu'; setPlayUI(false); clearInput();
  if(me){ me.alive = false; me.vis = false; }
  showOverlay(''); card.className = 'card';
  card.innerHTML = `${sndBtn()}<div class="logo">🐍</div><h1>${GAME_NAME}</h1>
    <canvas class="pv" id="pv"></canvas>
    <p>${L('كُل النقاط اللي بتلمع لتكبر، ودير بالك من التعابين التانية!', 'Eat the glowing dots to grow, and watch out for the other snakes!', 'Büyümek için parlayan noktaları ye, diğer yılanlara dikkat et!')}</p>
    <div class="row"><span class="tag" style="--rc:#cfe9ff">🏆 ${N(SAVE.best)}</span><span class="tag" style="--rc:#ffe9b0">${'⭐'.repeat(SAVE.stars) || '⭐ 0'}</span><span class="tag" style="--rc:#ffe27a">${N(SAVE.coins)} 🪙</span></div>
    <div class="row"><button class="big-btn" id="bPlay">▶️ ${L('العب', 'Play', 'Oyna')}</button></div>
    <div class="row"><button class="ghost-btn" id="bSkins">🎨 ${L('الألوان', 'Looks', 'Görünümler')}</button><button class="big-btn pink" id="bMP" style="font-size:19px;min-width:0">👫 ${L('العب مع أصحابك', 'Play with friends', 'Arkadaşlarla oyna')}</button></div>`;
  wireSnd();
  drawPreview($('#pv'), SAVE.skin);
  $('#bPlay').onclick = () => { SFX.tap(); startRound(); };
  $('#bSkins').onclick = () => { SFX.tap(); showSkins('menu'); };
  $('#bMP').onclick = () => { SFX.tap(); mpMenu(); };
}
let skinsFrom = 'menu';
function showSkins(from){
  skinsFrom = from || 'menu';
  state = 'skins'; setPlayUI(false);
  showOverlay('dim'); card.className = 'card wide';
  card.innerHTML = `<h2>🎨 ${L('اختار شكل ثعبانك', 'Pick your snake', 'Yılanını seç')}</h2>
    <div class="row"><span class="tag" style="--rc:#ffe27a" id="skCoins">${N(SAVE.coins)} 🪙</span></div>
    <div class="skins">${SKINS.map((s, i) => { const own = SAVE.owned.includes(i);
      return `<button class="sk${i === SAVE.skin ? ' on' : ''}${own ? '' : ' lock'}" data-i="${i}">${own ? '' : '<span class="lk">🔒</span>'}<canvas></canvas><b>${skinName(i)}</b><small>${own ? (i === SAVE.skin ? '✅' : '&nbsp;') : N(s.price) + ' 🪙'}</small></button>`; }).join('')}</div>
    <p>${L('اجمع 🪙 باللعب لتفتح أشكال جديدة', 'Collect 🪙 by playing to unlock new looks', 'Yeni görünümler için oynayarak 🪙 topla')}</p>
    <div class="row"><button class="big-btn mint" id="bOk">✅ ${L('تمام', 'OK', 'Tamam')}</button></div>`;
  card.querySelectorAll('.sk').forEach(b => { drawPreview(b.querySelector('canvas'), +b.dataset.i); b.onclick = () => pickSkin(+b.dataset.i); });
  $('#bOk').onclick = () => { SFX.tap(); backFromSkins(); };
}
function pickSkin(i){
  if(!SKINS[i]) return;
  if(!SAVE.owned.includes(i)){
    if(SAVE.coins < SKINS[i].price){ SFX.nope(); toast(L('بدّك كمان', 'You need', 'Daha lazım:') + ' ' + N(SKINS[i].price - SAVE.coins) + ' 🪙', 2200); return; }
    SAVE.coins -= SKINS[i].price; SAVE.owned.push(i); SFX.coin();
  }else SFX.tap();
  SAVE.skin = i; persist(true);
  if(me) me.sk = i;
  showSkins(skinsFrom);
}
function backFromSkins(){ if(skinsFrom === 'mp' && mpActive()) mpLobby(); else showMenu(); }
function showPause(){
  if(state !== 'play') return;
  state = 'pause'; setPlayUI(false); clearInput();
  showOverlay('dim'); card.className = 'card';
  card.innerHTML = `${sndBtn()}<h2>⏸️ ${L('استراحة', 'Paused', 'Mola')}</h2>
    <div class="row"><span class="tag" style="--rc:#cfe9ff">⏱ ${fmtT(round.left)}</span><span class="tag" style="--rc:#ffe9b0">📏 ${N(Math.floor(me ? me.m : 0))}</span></div>
    <div class="row"><button class="big-btn mint" id="bResume">▶️ ${L('كمّل', 'Continue', 'Devam')}</button></div>
    <div class="row"><button class="ghost-btn" id="bRestart">🔁 ${L('من الأول', 'Start over', 'Baştan başla')}</button><button class="ghost-btn" id="bMenu">🏠 ${L('القائمة', 'Menu', 'Menü')}</button></div>
    <button class="exit-btn" id="bExit">🚪 ${L('اطلع من اللعبة', 'Leave the game', 'Oyundan çık')}</button>`;
  wireSnd();
  $('#bResume').onclick = () => { SFX.tap(); resume(); };
  $('#bRestart').onclick = () => { SFX.tap(); startRound(); };
  $('#bMenu').onclick = () => { SFX.tap(); showMenu(); };
}
function resume(){ if(state !== 'pause') return; hideOverlay(); state = 'play'; setPlayUI(true); if(me && me.alive) me.ghost = Math.max(me.ghost, 1.2); }
$('#btnPause').onclick = () => { SFX.tap(); showPause(); };
document.addEventListener('visibilitychange', () => { if(document.hidden){ persist(true); if(state === 'play') showPause(); } });

/* ======================================================================
   Online: public shards + private rooms. Messages:
     'p'  my head {x,y,a,m,b,g,r,sk} ~10×/s, or {w:1} while I'm not in the arena ({w:1,d:1} = I just flew into dots)
     'bt' the bots, from the phone that runs them {b:[[n,x,y,a,m,sk,bo,nm]…]} ~10×/s
     'bp' a bot flew into dots {n} ({q:1} = it just left, no dots)
     'hi' «send me yours now»
   Names never travel: only the friend code (presence 'fc').
   ====================================================================== */
const MP_URL = 'https://vgpwtrzplggvlsuvqsas.supabase.co', MP_KEY = 'sb_publishable_D9thEhZlZnfn0t06j8h1Rw_H-LVF786';
const MP_EVENTS = ['p', 'bt', 'bp', 'hi'];
const MP_MAX = 10;
const topicOf = code => 'bobo-snake-' + code;
function loadSupabase(){
  if(window.supabase && window.supabase.createClient) return Promise.resolve();
  if(loadSupabase.p) return loadSupabase.p;
  return (loadSupabase.p = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = '../supabase.js';
    s.onload = () => (window.supabase && window.supabase.createClient) ? res() : rej(new Error('no client'));
    s.onerror = () => { loadSupabase.p = null; s.remove(); rej(new Error('load')); };
    document.head.appendChild(s);
  }));
}
class SupabaseTransport{
  async open(code, id, h){
    if(navigator.onLine === false) throw new Error('offline');
    await loadSupabase();
    if(this.closed) throw new Error('cancelled');
    this.rt = window.BoboRT.open({ url:MP_URL, key:MP_KEY, topic:topicOf(code), id, events:MP_EVENTS, eps:30, h, volatile:['p', 'bt'] });
    await this.rt.ready;
  }
  track(meta){ if(this.rt) this.rt.track(meta); }
  send(ev, payload){ if(this.rt) this.rt.send(ev, payload); }
  close(){ this.closed = true; if(this.rt){ this.rt.close(); this.rt = null; } }
}
/* ?mp=local: tabs of the same browser talk through a BroadcastChannel (tests) */
class LocalTransport{
  open(code, id, h){
    this.id = id; this.h = h; this.meta = null; this.peers = new Map(); this.ready = false;
    const bc = this.bc = new BroadcastChannel(topicOf(code));
    bc.onmessage = e => {
      const m = e.data || {};
      if(m.k === 'hb'){ const old = this.peers.get(m.from), js = JSON.stringify(m.meta); this.peers.set(m.from, { meta:m.meta, js, last:Date.now() }); if(!old || old.js !== js) this.sync(); }
      else if(m.k === 'hello'){ if(this.meta) this.beat(); }
      else if(m.k === 'bye'){ if(this.peers.delete(m.from)) this.sync(); }
      else if(m.k === 'b') h.msg(m.ev, m.p);
    };
    this.iv = setInterval(() => {
      if(this.meta) this.beat();
      const now = Date.now(); let ch = false;
      for(const [k, p] of this.peers) if(now - p.last > 6000){ this.peers.delete(k); ch = true; }
      if(ch) this.sync();
    }, 1000);
    bc.postMessage({ k:'hello', from:id });
    return new Promise(res => setTimeout(() => { this.ready = true; res(); this.sync(); }, 400));
  }
  sync(){
    if(!this.ready || !this.bc) return;
    const list = [...this.peers].map(([k, p]) => Object.assign({}, p.meta, { id:k }));
    if(this.meta) list.push(Object.assign({}, this.meta, { id:this.id }));
    this.h.presence(list);
  }
  beat(){ if(this.bc) this.bc.postMessage({ k:'hb', from:this.id, meta:this.meta }); }
  track(meta){ this.meta = Object.assign({}, meta); this.beat(); setTimeout(() => this.sync(), 0); }
  send(ev, p){ if(this.bc) this.bc.postMessage({ k:'b', ev, p }); }
  close(){ clearInterval(this.iv); if(this.bc){ if(this.meta) this.bc.postMessage({ k:'bye', from:this.id }); this.bc.close(); this.bc = null; } }
}
const MP = { t:null, id:null, code:null, list:[], players:[], meta:null, hostId:null, synced:false, screen:'off', tok:0, typed:'', inviteFor:null, err:'',
  pub:false, sentAt:0, botAt:0, shard:0, status:'off', joining:0, back:0, reT:0, joinToastT:0, rx:0, tx:0 };
window.__boboRoom = () => (MP.t && MP.meta && MP.code && !MP.pub) ? MP.code : null;
const mpActive = () => !!(MP.t && MP.meta);
const mpNewId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const mpSort = (a, b) => ((a.o || 0) - (b.o || 0)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const okSkin = v => numIn(v, 0, SKINS.length - 1, 0) | 0;

/* «أصحابي»: tell friends which room I'm in (every call is guarded). */
const FR_GAME = 'snake';
let frRoomCode = null, frRoomIv = 0;
function frRoom(code){
  try{
    if(!(window.Friends && Friends.has()) || code === frRoomCode) return;
    clearInterval(frRoomIv); frRoomIv = 0; frRoomCode = code;
    const safe = f => { try{ const p = f(); if(p && p.catch) p.catch(() => {}); }catch(e){} };
    if(code){ const beat = () => safe(() => Friends.setRoom(code, FR_GAME)); beat(); frRoomIv = setInterval(beat, 60000); }
    else safe(() => Friends.setRoom(null));
  }catch(e){}
}
addEventListener('pagehide', () => { try{ if(frRoomCode && window.Friends){ clearInterval(frRoomIv); frRoomIv = 0; frRoomCode = null; Friends.setRoom(null, null, true); } }catch(e){} });
addEventListener('pagehide', () => { try{ if(MP.t) mpClose(); }catch(e){} });

function mpClose(){
  frRoom(null);
  if(MP.t){ try{ MP.t.close(); }catch(e){} }
  MP.t = null; MP.meta = null; MP.list = []; MP.players = []; MP.hostId = null; MP.synced = false;
  for(const s of [...SN]) if(s.kind === 'rp') removeSnake(s);
  hostCheck();
}
function myMeta(){ return { fc:BoboRT.fc(), sk:SAVE.skin }; }
async function mpOpen(code, how){
  mpClose(); MP.pub = false; clearTimeout(MP.reT); MP.reT = 0;
  const t = MP_LOCAL ? new LocalTransport() : new SupabaseTransport(), tok = ++MP.tok;
  MP.t = t; MP.code = code; MP.id = MP.id || mpNewId();
  const live = () => MP.t === t && MP.tok === tok;
  try{ await t.open(code, MP.id, mpHandlers(t, live)); }catch(e){ if(live()) mpClose(); throw e; }
  if(!live()) throw new Error('cancelled');
  const t0 = performance.now();
  t.track({ ph:'probe' });
  await new Promise(res => { const chk = () => (MP.synced || performance.now() - t0 > 6000 || !live()) ? res() : setTimeout(chk, 40); chk(); });
  if(MP.synced) await new Promise(r => setTimeout(r, 300));
  if(!live()) throw new Error('cancelled');
  const others = MP.list.filter(p => p.id !== MP.id);
  if(how === 'create' && others.length){ mpClose(); return 'busy'; }
  if(how === 'join' && !others.length){ mpClose(); return 'nobody'; }
  if(others.length >= MP_MAX){ mpClose(); return 'full'; }
  const used = new Set(others.map(p => p.c | 0)); let c = 0; while(used.has(c)) c++;
  MP.meta = Object.assign(myMeta(), { c, o:others.reduce((m, p) => Math.max(m, +p.o || 0), 0) + 1, ph:'play' });
  t.track(MP.meta);
  MP.hostId = how === 'create' ? MP.id : others.slice().sort(mpSort)[0].id;
  mpPresence(MP.list);
  frRoom(code);
  return 'ok';
}
function mpHandlers(t, live){
  return {
    presence:list => { if(live()) mpPresence(list); },
    msg:(ev, p) => { if(live() && p && typeof p === 'object' && typeof p.id === 'string' && p.id !== MP.id){ MP.rx++; mpMsg(ev, p); } },
    status:s => { if(!live()) return; if(s === 'up'){ mpTrack(); mpSend('hi', {}); } }
  };
}
/* the public arena: join the first shard `bobo-snake-pub-<n>` with room (< CAP kids) */
async function pubJoin(from = 1){
  if(MP.joining || (MP.screen !== 'off' && MP.screen !== 'pub')) return;
  const tok = ++MP.tok; MP.joining = tok;
  MP.pub = true; MP.screen = 'pub'; MP.status = 'connecting';
  clearTimeout(MP.reT); MP.reT = 0;
  try{
    for(let n = Math.max(1, from); n <= SHARDS; n++){
      if(MP.tok !== tok) return;
      mpClose(); MP.pub = true;
      const t = MP_LOCAL ? new LocalTransport() : new SupabaseTransport();
      MP.t = t; MP.code = 'pub-' + n; MP.id = MP.id || mpNewId();
      const live = () => MP.t === t && MP.tok === tok;
      try{ await t.open(MP.code, MP.id, mpHandlers(t, live)); }catch(e){ if(live()) mpClose(); throw e; }
      if(!live()) return;
      const t0 = performance.now(); t.track({ ph:'probe' });
      await new Promise(res => { const chk = () => (MP.synced || performance.now() - t0 > 6000 || !live()) ? res() : setTimeout(chk, 40); chk(); });
      if(MP.synced) await new Promise(r => setTimeout(r, 250));
      if(!live()) return;
      const others = MP.list.filter(p => p.id !== MP.id);
      if(others.length >= CAP) continue;
      const used = new Set(others.map(p => p.c | 0)); let c = 0; while(used.has(c)) c++;
      MP.shard = n; MP.back = 0;
      MP.meta = Object.assign(myMeta(), { ph:'play', c, o:others.reduce((m, p) => Math.max(m, +p.o || 0), 0) + 1 });
      t.track(MP.meta); MP.status = 'on';
      mpPresence(MP.list);
      MP.sentAt = 0; mpSend('hi', {});
      return;
    }
    mpClose(); MP.status = 'full'; pubRetry(30000);
  }catch(e){ if(MP.tok === tok){ mpClose(); MP.status = 'down'; MP.joining = 0; pubRetry(); } }
  finally{ if(MP.joining === tok) MP.joining = 0; }
}
function pubRetry(ms){
  if(MP.reT || MP.screen !== 'pub') return;
  MP.back = Math.min(30000, MP.back ? MP.back * 2 : 2000);
  MP.reT = setTimeout(() => { MP.reT = 0; if(MP.screen === 'pub' && !MP.joining && !mpActive()) pubJoin(MP.shard || 1); }, ms || MP.back);
}
addEventListener('online', () => { if(MP.screen === 'pub' && !mpActive() && !MP.joining){ clearTimeout(MP.reT); MP.reT = 0; MP.back = 0; pubJoin(MP.shard || 1); } });
function mpTrack(){ if(MP.t && MP.meta){ Object.assign(MP.meta, myMeta()); MP.meta.fc = MP.meta.fc || BoboRT.fc(); MP.t.track(MP.meta); } }
function mpSend(ev, p){ if(MP.t && MP.meta){ MP.tx++; MP.t.send(ev, Object.assign({ id:MP.id }, p)); } }
function mpPresence(list){
  list = (list || []).filter(p => p && p.ph !== 'probe');
  BoboRT.see(list, () => { if(MP.screen === 'lobby') mpLobbyDraw(); });
  MP.list = list; MP.synced = true;
  if(!MP.meta) return;
  const all = list.filter(p => p.id !== MP.id).concat([Object.assign({}, MP.meta, { id:MP.id })]).sort(mpSort);
  const max = MP.pub ? CAP : MP_MAX, mine = all.findIndex(p => p.id === MP.id);
  if(mine >= max){
    if(MP.pub){ if(!MP.joining){ const n = MP.shard + 1; MP.tok++; mpClose(); MP.screen = 'pub'; setTimeout(() => pubJoin(n), 50); } return; }
    coStop(); showMenu(); toast(L('الغرفة مليانة 🙈', 'The room is full 🙈', 'Oda dolu 🙈')); return;
  }
  const before = MP.players.map(p => p.id);
  MP.players = all.slice(0, max);
  if(MP.hostId && !MP.players.some(p => p.id === MP.hostId)) MP.hostId = MP.players[0] && MP.players[0].id;
  // the other kids' snakes
  const here = new Set();
  for(const p of MP.players){
    if(p.id === MP.id) continue;
    here.add(p.id);
    let s = SN.find(x => x.kind === 'rp' && x.id === p.id);
    if(!s){ s = new Snake(p.id, 'rp'); s.vis = false; s.alive = true; SN.push(s); }
    s.c = numIn(p.c, 0, 99) | 0; s.sk = okSkin(p.sk);
  }
  for(const s of [...SN]) if(s.kind === 'rp' && !here.has(s.id)) removeSnake(s);
  const joined = MP.players.filter(p => p.id !== MP.id && !before.includes(p.id));
  const now = performance.now();
  if(joined.length && before.length && state === 'play' && now - MP.joinToastT > 4000){
    MP.joinToastT = now; SFX.hi();
    toast('👋 ' + joined.slice(0, 3).map(p => nameOf(SN.find(s => s.id === p.id))).join('، ') + ' ' + L('إجا يلعب معك!', 'came to play!', 'oynamaya geldi!'), 2600);
  }
  hostCheck();
  MP.sentAt = 0; MP.botAt = 0;
  if(MP.screen === 'lobby') mpLobbyDraw();
}
/* who runs the bots: the lowest id in the room (offline: me) */
function hostCheck(){
  let h = true;
  if(mpActive() && MP.players.length){ const ids = MP.players.map(p => p.id).sort(); h = ids[0] === MP.id; }
  if(h === amHost) return;
  amHost = h;
  const now = performance.now();
  for(const s of SN){
    if(h && s.kind === 'rb'){ s.kind = 'bot'; s.skill = .3 + Math.random() * .6; s.think = Math.random() * .2; s.fv = 0; botSeq = Math.max(botSeq, s.n + 1); }
    else if(!h && s.kind === 'bot'){ s.kind = 'rb'; s.buf = [{ t:now, x:s.x, y:s.y, a:s.a, m:s.m, bo:false, g:0 }]; s.seen = now; }
  }
}
function botsHost(){ return mpActive() ? (MP.players.map(p => p.id).sort()[0] || MP.id) : MP.id; }
function mpMsg(ev, p){
  const now = performance.now();
  if(ev === 'hi'){ MP.sentAt = 0; MP.botAt = 0; return; }
  if(ev === 'p'){
    const s = SN.find(x => x.kind === 'rp' && x.id === p.id); if(!s) return;
    if(p.w === 1){ if(p.d === 1 && s.vis) burst(s); s.vis = false; s.buf.length = 0; return; }
    const x = numIn(p.x, -R, R), y = numIn(p.y, -R, R), a = numIn(p.a, -4, 4), m = numIn(p.m, 1, MAX_M, START_M), r = numIn(p.r, 0, 1e6) | 0;
    s.sk = okSkin(p.sk);
    if(s.vis && s.r !== r){ burst(s); s.vis = false; }
    if(!s.vis){ s.m = m; pathReset(s, x, y, a); s.buf.length = 0; }
    s.r = r; s.vis = true; s.alive = true; s.seen = now;
    s.buf.push({ t:now, x, y, a, m, bo:p.b === 1, g:p.g === 1 });
    if(s.buf.length > 10) s.buf.shift();
    return;
  }
  if(amHost || p.id !== botsHost()) return;
  if(ev === 'bt'){
    if(!Array.isArray(p.b)) return;
    for(const e of p.b.slice(0, 16)){
      if(!Array.isArray(e) || e.length < 8) continue;
      const n = numIn(e[0], 0, 1e7) | 0, x = numIn(e[1], -R, R), y = numIn(e[2], -R, R), a = numIn(e[3], -4, 4), m = numIn(e[4], 1, MAX_M, START_M);
      let s = SN.find(q => q.kind === 'rb' && q.n === n);
      if(!s){ s = new Snake('b' + n, 'rb'); s.n = n; s.m = m; s.nm = numIn(e[7], 0, BOT_NAMES.length - 1) | 0; s.sk = okSkin(e[5]); pathReset(s, x, y, a); SN.push(s); }
      s.sk = okSkin(e[5]); s.seen = now;
      s.buf.push({ t:now, x, y, a, m, bo:e[6] === 1, g:0 });
      if(s.buf.length > 10) s.buf.shift();
    }
    return;
  }
  if(ev === 'bp'){
    const n = numIn(p.n, 0, 1e7) | 0, s = SN.find(q => q.kind === 'rb' && q.n === n);
    if(s){ if(p.q !== 1) burst(s); removeSnake(s); }
  }
}
const SEND_MS = 100;
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
function mpFrame(){
  if(!mpActive()) return;
  if(MP.meta && !MP.meta.fc){
    const c = BoboRT.fc();
    if(c){ MP.meta.fc = c; MP.t.track(MP.meta); }
    else if(!MP.fcAsked && window.Friends && Friends.has && Friends.has()){ MP.fcAsked = true; try{ const q = Friends.me(); if(q && q.catch) q.catch(() => {}); }catch(e){} }
  }
  const now = performance.now();
  if(meShown()){
    if(now - MP.sentAt >= SEND_MS){ MP.sentAt = now; MP.away = false; mpSend('p', { x:r1(me.x), y:r1(me.y), a:r2(me.a), m:Math.round(me.m), b:me.bo ? 1 : 0, g:me.ghost > 0 ? 1 : 0, r:round.r, sk:me.sk }); }
  }else if(!MP.away || now - MP.sentAt > 2000){ MP.away = true; MP.sentAt = now; mpSend('p', { w:1 }); }
  if(amHost && now - MP.botAt >= SEND_MS){
    MP.botAt = now;
    const b = SN.filter(s => s.kind === 'bot').slice(0, 16).map(s => [s.n, Math.round(s.x), Math.round(s.y), r2(s.a), Math.round(s.m), s.sk, s.bo ? 1 : 0, s.nm]);
    mpSend('bt', { b });
  }
}
function coStop(){ MP.tok++; mpClose(); MP.pub = false; MP.joining = 0; clearTimeout(MP.reT); MP.reT = 0; MP.screen = 'off'; }
function chipText(){
  if(MP.pub){
    if(mpActive()){ const n = 1 + SN.filter(s => s.kind === 'rp' && s.vis).length; return '🌍 ' + N(n) + ' ' + (n === 1 ? L('ولد بالساحة', 'kid in the arena', 'çocuk arenada') : L('أولاد بالساحة', 'kids in the arena', 'çocuk arenada')); }
    return MP.status === 'connecting' ? '🌍 ⏳' : '';
  }
  if(mpActive() && MP.code) return '👫 ' + L('غرفة', 'Room', 'Oda') + ' ' + MP.code;
  return '';
}

/* ---------- friends: menu, lobby, keypad ---------- */
function mpCard(wide){ state = 'mp'; setPlayUI(false); showOverlay('dim'); card.className = 'card' + (wide ? ' wide' : ''); }
function mpMenu(){
  MP.tok++; mpClose(); MP.pub = false; clearTimeout(MP.reT); MP.reT = 0; MP.joining = 0; MP.screen = 'menu'; mpCard(false);
  if(me){ me.alive = false; me.vis = false; }
  card.innerHTML = `<h2>👫 ${L('العب مع أصحابك', 'Play with friends', 'Arkadaşlarla oyna')}</h2>
    <p>🐍 ${L('لحتى 10 أصحاب بنفس الساحة!', 'Up to 10 friends in the same arena!', '10 arkadaşa kadar aynı arenada!')}</p>
    <div class="row"><button class="big-btn" id="bCreate">🏠 ${L('اعمل غرفة', 'Create room', 'Oda kur')}</button>
    <button class="big-btn mint" id="bJoin">🔢 ${L('فوت على غرفة', 'Join room', 'Odaya katıl')}</button></div>
    <div class="row"><button class="ghost-btn" id="bBack">↩️ ${L('رجوع', 'Back', 'Geri')}</button></div>`;
  $('#bCreate').onclick = () => { SFX.tap(); mpCreate(); };
  $('#bJoin').onclick = () => { SFX.tap(); mpKeypad(''); };
  $('#bBack').onclick = () => { SFX.tap(); showMenu(); };
}
function mpBack(){ if(MP.screen === 'menu') showMenu(); else if(MP.screen === 'lobby'){ coStop(); mpMenu(); } else mpMenu(); }
function mpConnecting(){
  MP.screen = 'connecting'; mpCard(false);
  card.innerHTML = `<div class="bigstar"><span class="spin">⏳</span></div><h2>${L('عم نتصل…', 'Connecting…', 'Bağlanıyor…')}</h2>
    <button class="ghost-btn" id="bCancel">↩️ ${L('رجوع', 'Back', 'Geri')}</button>`;
  $('#bCancel').onclick = () => { SFX.tap(); mpMenu(); };
}
function mpError(retry){
  MP.screen = 'error'; mpCard(false);
  card.innerHTML = `<div class="bigstar">📡</div><h2>${L('ما في إنترنت؟ جرّب كمان مرة', 'No internet? Try again', 'İnternet yok mu? Tekrar dene')}</h2>
    <div class="row"><button class="big-btn" id="bRetry">🔄 ${L('جرّب كمان مرة', 'Try again', 'Tekrar dene')}</button><button class="ghost-btn" id="bBack">↩️ ${L('رجوع', 'Back', 'Geri')}</button></div>`;
  $('#bRetry').onclick = () => { SFX.tap(); retry(); };
  $('#bBack').onclick = () => { SFX.tap(); mpMenu(); };
}
function mpLobby(){
  if(!mpActive()){ mpMenu(); return; }
  MP.screen = 'lobby'; mpCard(true);
  mpLobbyDraw();
}
function mpLobbyDraw(){
  if(MP.screen !== 'lobby' || state !== 'mp') return;
  const pl = MP.players, code = [...(MP.code || '')].map(N).join('');
  const slots = Array.from({ length:MP_MAX }, (_, i) => { const p = pl[i]; if(!p) return `<div class="pslot empty"><i></i><small>⏳</small></div>`;
    const mine = p.id === MP.id, sk = SKINS[mine ? SAVE.skin : okSkin(p.sk)];
    return `<div class="pslot" style="--c:${sk.c1}"><i></i><span dir="auto">${mine ? L('إنت', 'You', 'Sen') : ('👫 ' + BoboRT.whoH(p.id, '')).trim()}${p.id === MP.hostId ? ' 👑' : ''}</span></div>`; }).join('');
  card.innerHTML = `<h2>🐍 ${L('غرفة رقم', 'Room number', 'Oda numarası')} <bdi dir="ltr">${code}</bdi></h2>
    <div class="pslots">${slots}</div>
    <p>${L('قلّ لأصحابك رقم الغرفة 👆', 'Tell your friends the room number 👆', 'Arkadaşlarına oda numarasını söyle 👆')}</p>
    <div class="row"><button class="ghost-btn" id="bSkins">🎨 ${L('الألوان', 'Looks', 'Görünümler')}</button><button class="big-btn" id="bGo">▶️ ${L('يلّا نلعب', "Let's play", 'Hadi oynayalım')}</button><button class="ghost-btn" id="bLeave">🚪 ${L('اطلع', 'Leave', 'Çık')}</button></div>`;
  $('#bGo').onclick = () => { AU.ac(); SFX.tap(); MP.screen = 'in'; startRound(); mpSend('hi', {}); };
  $('#bSkins').onclick = () => { SFX.tap(); showSkins('mp'); };
  $('#bLeave').onclick = () => { SFX.tap(); coStop(); mpMenu(); };
}
let retry = () => {};
async function mpOpenRetry(code, how, until){
  for(;;){
    try{ return await mpOpen(code, how); }
    catch(e){ if(String(e && e.message) === 'cancelled' || MP.screen !== 'connecting' || performance.now() > until - 3000) throw e; await new Promise(r => setTimeout(r, 800)); if(MP.screen !== 'connecting') throw new Error('cancelled'); }
  }
}
async function mpCreate(want){
  retry = () => mpCreate(want);
  mpConnecting();
  const limit = performance.now() + 20000;
  try{
    for(let i = 0; i < 4; i++){
      const code = i === 0 && /^\d{4}$/.test(want || '') ? String(want) : String(1000 + Math.floor(Math.random() * 9000));
      const r = await mpOpenRetry(code, 'create', limit);
      if(MP.screen !== 'connecting'){ if(r === 'ok') coStop(); return; }
      if(r === 'ok'){ mpLobby(); mpSendInvite(); return; }
    }
    throw new Error('busy');
  }catch(e){ MP.err = String(e && (e.stack || e.message)).slice(0, 400); if(MP.screen === 'connecting' && String(e && e.message) !== 'cancelled') mpError(); }
}
async function mpJoin(code, until){
  retry = () => mpJoin(code);
  mpConnecting();
  const limit = until || performance.now() + 20000;
  try{
    let r = await mpOpenRetry(code, 'join', limit);
    if(MP.screen !== 'connecting'){ if(r === 'ok') coStop(); return; }
    while(r === 'nobody' && until && performance.now() < until){
      await new Promise(res => setTimeout(res, 700)); if(MP.screen !== 'connecting') return;
      r = await mpOpenRetry(code, 'join', limit); if(MP.screen !== 'connecting'){ if(r === 'ok') coStop(); return; }
    }
    if(r === 'ok'){ mpLobby(); mpSend('hi', {}); }
    else if(r === 'full') mpKeypad(L('الغرفة مليانة', 'The room is full', 'Oda dolu') + ' 🙈');
    else mpKeypad(L('ما لقينا هالغرفة، تأكّد من الرقم', "We couldn't find that room — check the number", 'Bu oda bulunamadı, numarayı kontrol et'));
  }catch(e){ MP.err = String(e && (e.stack || e.message)).slice(0, 400); if(MP.screen === 'connecting' && String(e && e.message) !== 'cancelled') mpError(); }
}
function mpSendInvite(){
  const who = MP.inviteFor; if(!who || !MP.code || !window.Friends) return;
  MP.inviteFor = null;
  const no = () => toast(L('ما قدرنا نبعت الدعوة 🙈 قلّو رقم الغرفة', "Couldn't send the invite 🙈 tell them the room number", 'Davet gönderilemedi 🙈 oda numarasını söyle'));
  try{
    Friends.invite(who, MP.code, FR_GAME).then(r => {
      if(r && r.status === 'sent') toast(L('✉️ بعتنا دعوة لصاحبك! استنّاه يفوت', '✉️ Invite sent! Wait for your friend to join', '✉️ Davet gönderildi! Arkadaşının gelmesini bekle'));
      else no();
    }, no);
  }catch(e){ no(); }
}
function mpKeypad(msg){
  MP.tok++; mpClose(); MP.pub = false; MP.joining = 0;
  MP.screen = 'keypad'; MP.typed = ''; mpCard(true);
  const keys9 = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button data-k="${d}">${N(d)}</button>`).join('');
  card.innerHTML = `<h2>🔢 ${L('اكتب رقم الغرفة', 'Type the room number', 'Oda numarasını yaz')}</h2>
    <div class="mp-cols"><div class="mp-col"><div class="mp-code" id="kpCode"></div><p class="mp-msg" id="kpMsg"></p>
      <button class="ghost-btn" id="bBack">↩️ ${L('رجوع', 'Back', 'Geri')}</button></div>
    <div class="keypad" id="keypad">${keys9}<button data-k="del" aria-label="${L('امسح', 'Delete', 'Sil')}">⌫</button><button data-k="0">${N(0)}</button><button class="ok" data-k="ok" aria-label="${L('تمام', 'OK', 'Tamam')}">✅</button></div></div>`;
  $('#kpMsg').textContent = msg || '';
  card.querySelectorAll('#keypad button').forEach(b => b.onclick = () => mpKey(b.dataset.k));
  $('#bBack').onclick = () => { SFX.tap(); mpMenu(); };
  mpKeyDraw();
}
function mpKeyDraw(){ const el = $('#kpCode'); if(!el) return; el.innerHTML = [0, 1, 2, 3].map(i => `<b class="${i === MP.typed.length ? 'cur' : ''}">${MP.typed[i] != null ? N(MP.typed[i]) : ''}</b>`).join(''); }
function mpKey(k){
  if(MP.screen !== 'keypad') return;
  if(k === 'del'){ MP.typed = MP.typed.slice(0, -1); SFX.tap(); }
  else if(k === 'ok'){ if(MP.typed.length === 4) mpJoin(MP.typed); else SFX.nope(); return; }
  else if(/^\d$/.test(k) && MP.typed.length < 4){ MP.typed += k; SFX.tap(); }
  const m = $('#kpMsg'); if(m) m.textContent = '';
  mpKeyDraw();
  if(MP.typed.length === 4){ const code = MP.typed; setTimeout(() => { if(MP.screen === 'keypad' && MP.typed === code) mpJoin(code); }, 300); }
}
addEventListener('keydown', e => {
  if(state !== 'mp' || MP.screen !== 'keypad') return;
  if(/^\d$/.test(e.key)) mpKey(e.key); else if(e.key === 'Backspace') mpKey('del'); else if(e.key === 'Enter') mpKey('ok');
});

/* ======================================================================
   Main loop
   ====================================================================== */
let last = 0, wT = 0, frozen = false, fpsN = 0, fpsT = 0, slowT = 0;
function frame(t){
  requestAnimationFrame(frame);
  let dt = Math.min(.05, Math.max(0, (t - last) / 1000)); last = t;
  if(frozen) dt = 0;
  wT += dt;
  fpsN++; fpsT += dt;
  if(fpsT >= 1){ lastFps = Math.round(fpsN / fpsT); fpsN = 0; fpsT = 0; if(lastFps < 40 && quality > 0 && !document.hidden){ if(++slowT >= 3){ quality--; slowT = 0; resize(); } } else slowT = 0; }
  const now = performance.now();
  readInput(dt);
  if(meShown()){
    if(inp.ang != null) me.ta = inp.ang;
    const want = inp.boost && me.m > BOOST_MIN;
    if(want && !me.bo){ SFX.boost(); stats.boosts++; }
    me.bo = want;
    moveSim(me, dt);
  }
  if(amHost) stepBots(dt);
  for(const s of SN){
    if(s.kind === 'rp' && s.vis){ stepRemote(s, dt, now); if(now - s.seen > 4000) s.vis = false; }
    else if(s.kind === 'rb'){ stepRemote(s, dt, now); }
  }
  for(const s of [...SN]) if(s.kind === 'rb' && now - s.seen > 1500) removeSnake(s);
  buildFoodGrid();
  for(const s of SN) if(s.alive && s.vis) eat(s, dt);
  buildBodyGrid();
  // who flew into whom: only the snakes simulated here decide for themselves
  if(meShown() && me.ghost <= 0 && bodyHit(me.x, me.y, me.rad * .7, me.idx) >= 0) meFlies();
  if(amHost){
    for(const b of [...SN]){
      if(b.kind !== 'bot' || b.ghost > 0) continue;
      if(bodyHit(b.x, b.y, b.rad * .7, b.idx) >= 0){ burst(b); removeSnake(b); mpSend('bp', { n:b.n }); botSpawnT = Math.max(botSpawnT, 1.5); }
    }
  }
  fillFood(12);
  for(let i = 0; i < PCAP_FX; i++){ if(QL[i] <= 0) continue; QL[i] -= dt * 1.6; QX[i] += QVX[i] * dt; QY[i] += QVY[i] * dt; QVX[i] *= .94; QVY[i] *= .94; }
  stepRound(dt);
  camStep(dt);
  drawWorld(wT);
  hudFrame(dt);
  mpFrame();
}

/* ======================================================================
   Test hooks (used by the automated tests only)
   ====================================================================== */
const snap = s => ({ id:s.id, kind:s.kind, x:Math.round(s.x), y:Math.round(s.y), a:r2(s.a), m:Math.round(s.m), sk:s.sk, alive:s.alive, vis:s.vis, ghost:s.ghost > 0, bo:!!s.bo, name:nameOf(s), lv:levelOf(s.m) });
window.__snake = {
  get state(){ return state; }, get me(){ return me ? snap(me) : null; }, get snakes(){ return SN.map(snap); }, get food(){ return fAlive; },
  get round(){ return Object.assign({}, round); }, get stats(){ return Object.assign({}, stats); }, get save(){ return JSON.parse(JSON.stringify(SAVE)); },
  get fps(){ return lastFps; }, get quality(){ return quality; }, get host(){ return amHost; }, get leader(){ return leaderId; },
  get board(){ return boardEl.textContent; }, get hud(){ return { time:$('#hudTime').textContent, len:$('#hudLen').textContent, chip:chipEl.textContent }; },
  play(){ startRound(); }, menu(){ showMenu(); }, pause(){ showPause(); }, resume(){ resume(); }, skins(){ showSkins('menu'); }, pick(i){ pickSkin(i); },
  end(){ endRound(); }, setLeft(s){ round.left = s; }, fly(){ meFlies(); }, grow(n){ if(me) me.m = clamp(me.m + n, 1, MAX_M); }, coins(n){ SAVE.coins = n; persist(true); },
  input(a, b){ testInput = a === undefined ? null : { a, b }; }, freeze(v){ frozen = !!v; }, reset(){ SAVE = freshSave(); persist(true); },
  /* put a bot's body right in front of my head (to test flying into dots) */
  crash(){ const b = SN.find(s => (s.kind === 'bot' || s.kind === 'rb') && s.alive); if(!b || !me) return false; me.ghost = 0; const p = bodyPt(b, Math.floor(b.pts / 2), b.sp); me.x = p.x - Math.cos(me.a) * 3; me.y = p.y - Math.sin(me.a) * 3; return true; },
  back(){ if(state === 'mp') mpBack(); else if(state === 'skins') backFromSkins(); else showMenu(); },
  get mpScreen(){ return MP.screen; }, get mp(){ return { code:MP.code, active:mpActive(), hostId:MP.hostId, screen:MP.screen, id:MP.id, rx:MP.rx, tx:MP.tx, players:MP.players.map(p => ({ id:p.id, sk:p.sk })) }; }, get mpErr(){ return MP.err || ''; },
  get pub(){ return { on:MP.pub, active:mpActive(), shard:MP.shard, code:MP.code, status:MP.status, chip:chipText(), topic:MP.code ? topicOf(MP.code) : null }; },
  pubJoin(n){ return pubJoin(n); }, mpMenu(){ mpMenu(); }, mpCreate(c){ return mpCreate(c); }, mpJoin(c){ return mpJoin(c); }, mpGo(){ const b = document.querySelector('#bGo'); if(b) b.click(); }, mpLeave(){ coStop(); showMenu(); }
};

/* ---------- boot ---------- */
fillFood(FOOD_AMB);
for(let i = 0; i < SNAKES - 1; i++) spawnBot();
SN.forEach(s => { s.ghost = 0; });
requestAnimationFrame(t => { last = t; frame(t); });
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
if(window.Friends) withTimeout(Friends.me(), 10000).then(() => {}, () => {});
/* ?host=1 (&room=<4 digits>, &invite=<friendCode>, &accept=<id> for invitepop.js) makes a room; ?join=<room> joins one */
(function(){
  const join = QS.get('join'), host = QS.get('host') === '1', inv = QS.get('invite'), room = QS.get('room');
  const q = new URLSearchParams(location.search); ['join', 'host', 'invite', 'room'].forEach(k => q.delete(k));
  if(/^\d{4}$/.test(join || '') || host){
    try{ history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); }catch(e){}
    if(/^\d{4}$/.test(join || '')) mpJoin(join, performance.now() + 20000);
    else { MP.inviteFor = /^[A-Z2-9]{6}$/.test(inv || '') ? inv : null; mpCreate(/^\d{4}$/.test(room || '') ? room : null); }
    return;
  }
  showMenu();
})();
