/* «بوبو المشهور 🎬» (Bobo Star) — an idle «tap to film» game for kids (2D canvas + DOM panels, no build step).
   Tap the scene: Bobo films a kind little video (cooking, drawing, planting, helping animals, building) and 🪙 coins and ❤️ likes pop up.
   Followers bring coins every second. Coins buy a better camera, a desk / computer / microphone, a bigger home, rides,
   pets (tap them!) and two helper friends; every one of them shows up in the scene.
   Trophies at 100 / 1K / 10K / 100K / 1M followers. Bobo keeps filming while the game is closed (up to 2 hours),
   and a free gift box opens once a day. Everything is saved on this phone only.
   Made-up coins only: nothing is ever sold for real money, no ads, no timers. No music (owner rule): short sound effects only.
   `?tab=studio|camera|home|rides|pets|topics|trophies|gift` opens straight to a panel (anything else → studio). */
import { makeAudio } from './audio.js';

const $ = s => document.querySelector(s);
{ const md = document.querySelector('meta[name="description"]'), dl = window.I18N && md && md.getAttribute('data-' + I18N.lang); if(dl) md.setAttribute('content', dl); }
const rawGet = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
const rawSet = (k, v) => { try{ localStorage.setItem(k, v); }catch(e){} };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rand = (a, b) => a + Math.random() * (b - a);
const QS = new URLSearchParams(location.search);
const AU = makeAudio(), SFX = AU.SFX;
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const T3 = a => L(a[0], a[1], a[2]);
const GAME_NAME = L('بوبو المشهور', 'Bobo Star', 'Ünlü Bobo');

/* big numbers: 999 · 1.2K · 34.5M · 7B */
function fmt(n){
  n = Math.max(0, n);
  if(n < 1000) return String(Math.floor(n));
  const u = ['K', 'M', 'B', 'T', 'Q']; let i = -1;
  while(n >= 1000 && i < u.length - 1){ n /= 1000; i++; }
  const s = n >= 100 ? Math.floor(n) : n >= 10 ? Math.floor(n * 10) / 10 : Math.floor(n * 100) / 100;
  return String(s) + u[i];
}

/* ======================================================================
   What you can get (all made-up coins 🪙)
   ====================================================================== */
const CAMS = [
  { id:'phone',  e:'📱', n:['تلفون', 'Phone', 'Telefon'], c:0, tap:1, fol:1 },
  { id:'tripod', e:'📷', n:['ستاند للتلفون', 'Phone tripod', 'Telefon tripodu'], c:80, tap:2, fol:2 },
  { id:'big',    e:'🎥', n:['كاميرا كبيرة', 'Big camera', 'Büyük kamera'], c:3000, tap:4, fol:4 },
  { id:'lights', e:'💡', n:['أضواء استوديو', 'Studio lights', 'Stüdyo ışıkları'], c:120000, tap:8, fol:8 }
];
const GEAR = [
  { id:'desk', e:'🪑', n:['طاولة', 'Desk', 'Masa'], c:200, fps:.3 },
  { id:'pc',   e:'💻', n:['كمبيوتر', 'Computer', 'Bilgisayar'], c:8000, fps:3, cps:1.5, need:'desk' },
  { id:'mic',  e:'🎤', n:['مايك', 'Microphone', 'Mikrofon'], c:400000, tap:2, fol:2, need:'desk' }
];
const HOMES = [
  { id:'tent',    e:'⛺', n:['خيمة', 'Tent', 'Çadır'], c:0, m:1 },
  { id:'caravan', e:'🚐', n:['كرفان', 'Caravan', 'Karavan'], c:600, m:1.5 },
  { id:'house',   e:'🏠', n:['بيت صغير', 'Little house', 'Küçük ev'], c:25000, m:2 },
  { id:'big',     e:'🏡', n:['بيت كبير', 'Big house', 'Büyük ev'], c:800000, m:3 },
  { id:'villa',   e:'⛲', n:['فيلا مع جنينة', 'Villa with a garden', 'Bahçeli villa'], c:25e6, m:5 }
];
const RIDES = [
  { id:'walk',    e:'👟', n:['مشي', 'Walking', 'Yürüyüş'], c:0, fps:0 },
  { id:'bike',    e:'🚲', n:['بسكليت', 'Bike', 'Bisiklet'], c:300, fps:1 },
  { id:'scooter', e:'🛴', n:['سكوتر', 'Scooter', 'Scooter'], c:40000, fps:12 },
  { id:'car',     e:'🚙', n:['سيارة العيلة', 'Family car', 'Aile arabası'], c:3e6, fps:120 }
];
const PETS = [
  { id:'cat',    e:'🐱', n:['بسّة', 'Cat', 'Kedi'], c:1500, b:.10 },
  { id:'dog',    e:'🐶', n:['كلب', 'Dog', 'Köpek'], c:15000, b:.15 },
  { id:'parrot', e:'🦜', n:['ببغاء', 'Parrot', 'Papağan'], c:250000, b:.20 },
  { id:'turtle', e:'🐢', n:['سلحفاة', 'Turtle', 'Kaplumbağa'], c:5e6, b:.25 }
];
const HELP = [
  { id:'editor', e:'✂️', n:['صاحب المونتاج', 'Editor friend', 'Kurgucu arkadaş'], c:90000, fps:25, cps:1.5 },
  { id:'cam',    e:'📹', n:['صاحب الكاميرا', 'Camera friend', 'Kameraman arkadaş'], c:1.5e6, auto:true }
];
const TOPICS = [
  { id:'cook',    e:'🍳', n:['طبخ', 'Cooking', 'Yemek'], need:0, tap:1.5, d:['🪙 ×1.5 لكل كبسة', '🪙 ×1.5 per tap', 'Dokunuş başına 🪙 ×1.5'] },
  { id:'draw',    e:'✏️', n:['رسم', 'Drawing', 'Resim'], need:100, fol:1.5, d:['👥 ×1.5 متابعين', '👥 ×1.5 followers', '👥 ×1.5 takipçi'] },
  { id:'plant',   e:'🌱', n:['زراعة', 'Planting', 'Bitki dikme'], need:1000, idle:1.5, d:['🪙 ×1.5 بالثانية', '🪙 ×1.5 every second', 'Saniyede 🪙 ×1.5'] },
  { id:'animals', e:'🐾', n:['مساعدة الحيوانات', 'Helping animals', 'Hayvanlara yardım'], need:10000, pet:2, d:['الحيوانات ×2', 'Pets ×2', 'Hayvanlar ×2'] },
  { id:'build',   e:'🧱', n:['بناء', 'Building', 'Yapı'], need:100000, all:1.25, d:['كل شي ×1.25', 'Everything ×1.25', 'Her şey ×1.25'] }
];
const MILES = [
  { at:100,  n:['كأس البرونز', 'Bronze trophy', 'Bronz kupa'], c:['#e59a5b', '#b8672e', '#ffd2a8'], r:50 },
  { at:1e3,  n:['كأس الفضة', 'Silver trophy', 'Gümüş kupa'], c:['#dfe6ee', '#9aa8b8', '#ffffff'], r:500 },
  { at:1e4,  n:['كأس الدهب', 'Gold trophy', 'Altın kupa'], c:['#ffd23f', '#d69a00', '#fff3b0'], r:8000 },
  { at:1e5,  n:['كأس الألماس', 'Diamond trophy', 'Elmas kupa'], c:['#bfeaff', '#5fb4e0', '#ffffff'], r:150000 },
  { at:1e6,  n:['كأس النجوم', 'Star trophy', 'Yıldız kupa'], c:['#ffcf5a', '#e2552f', '#fff1c2'], r:3e6 }
];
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
   Save (this phone)
   ====================================================================== */
const SAVE_KEY = 'tycoon_save', SAVE_V = 1, COIN_CAP = 40;
function freshSave(){
  return { v:SAVE_V, coins:0, fol:0, likes:0, videos:0, cam:0, home:0, ride:0, gear:{}, pets:{}, help:{}, topic:'cook',
    ms:0, gift:'', t:Date.now(), hint:0, seenTopics:[], cd:{ d:'', n:0 } };
}
const num = (v, a, b) => { v = +v; return Number.isFinite(v) ? clamp(v, a, b) : a; };
function loadSave(){
  try{
    const v = JSON.parse(rawGet(SAVE_KEY));
    if(v && typeof v === 'object' && v.v === SAVE_V){
      const s = Object.assign(freshSave(), v);
      s.coins = num(s.coins, 0, 1e18); s.fol = num(s.fol, 0, 1e15); s.likes = num(s.likes, 0, 1e18); s.videos = num(s.videos, 0, 1e12);
      s.cam = num(s.cam, 0, CAMS.length - 1) | 0; s.home = num(s.home, 0, HOMES.length - 1) | 0; s.ride = num(s.ride, 0, RIDES.length - 1) | 0;
      s.ms = num(s.ms, 0, MILES.length) | 0; s.t = num(s.t, 0, 1e15); s.hint = num(s.hint, 0, 99) | 0;
      for(const [k, list] of [['gear', GEAR], ['pets', PETS], ['help', HELP]]){
        const o = {}; if(s[k] && typeof s[k] === 'object') list.forEach(x => { if(s[k][x.id]) o[x.id] = 1; }); s[k] = o;
      }
      if(!TOPICS.some(t => t.id === s.topic)) s.topic = 'cook';
      if(typeof s.gift !== 'string') s.gift = '';
      s.seenTopics = Array.isArray(s.seenTopics) ? s.seenTopics.filter(x => TOPICS.some(t => t.id === x)) : [];
      if(!s.cd || typeof s.cd !== 'object') s.cd = { d:'', n:0 };
      return s;
    }
  }catch(e){}
  return null;
}
let SAVE = loadSave() || freshSave();
const firstRun = !rawGet(SAVE_KEY);
let saveTO = 0;
function persist(now){
  clearTimeout(saveTO);
  const w = () => { SAVE.t = Date.now(); rawSet(SAVE_KEY, JSON.stringify(SAVE)); };
  if(now) w(); else saveTO = setTimeout(w, 400);
}
/* a few Bobo Land coins too (capped per day, like the other games) */
function worldCoins(n){
  if(SAVE.cd.d !== today()) SAVE.cd = { d:today(), n:0 };
  const k = Math.min(n, COIN_CAP - SAVE.cd.n);
  if(k > 0){ SAVE.cd.n += k; try{ if(window.World) World.addCoins(k, L('لبوبو المشهور', 'for Bobo Star', 'Ünlü Bobo için')); }catch(e){} }
  persist(); return Math.max(0, k);
}

/* ======================================================================
   The numbers
   ====================================================================== */
const topic = () => TOPICS.find(t => t.id === SAVE.topic) || TOPICS[0];
function stats(){
  const t = topic(), all = t.all || 1;
  let pb = 0; PETS.forEach(p => { if(SAVE.pets[p.id]) pb += p.b; });
  const pet = 1 + pb * (t.pet || 1), cam = CAMS[SAVE.cam], home = HOMES[SAVE.home], g = SAVE.gear, h = SAVE.help;
  const mic = g.mic ? 2 : 1;
  const tap = (1 + Math.sqrt(SAVE.fol) * .25) * cam.tap * mic * pet * (t.tap || 1) * all;
  const tapFol = .2 * cam.fol * mic * (t.fol || 1) * all;
  const cps = SAVE.fol * .005 * home.m * pet * (g.pc ? 1.5 : 1) * (h.editor ? 1.5 : 1) * (t.idle || 1) * all;
  const fps = ((g.desk ? .3 : 0) + (g.pc ? 3 : 0) + RIDES[SAVE.ride].fps + (h.editor ? 25 : 0)) * home.m * (t.fol || 1) * all;
  return { tap, tapFol, cps, fps, pet };
}
let ST = stats();
const refreshStats = () => { ST = stats(); };

/* ======================================================================
   Canvas + layout
   ====================================================================== */
const canvas = $('#cv'), ctx = canvas.getContext('2d', { alpha:false });
const bg = document.createElement('canvas'), bctx = bg.getContext('2d');
let W = innerWidth, H = innerHeight, DPR = 1, bgDirty = true;
const VW = 400, VH = 300, GROUND = 186;
const view = { k:1, ox:0, oy:0 };
let tab = 'studio';
function layout(){
  const land = matchMedia('(orientation:landscape) and (min-aspect-ratio:6/5)').matches;
  const hud = $('#hud').getBoundingClientRect(), nav = $('#nav').getBoundingClientRect();
  const x = 0, y = hud.bottom + 6; let w = W, h = nav.top - y;
  if(tab !== 'studio'){
    const p = $('#panel');
    if(land) w = p.offsetLeft; else h = p.offsetTop - y;
  }
  w = Math.max(100, w); h = Math.max(80, h);
  const k = Math.min(w / (land ? 370 : 340), h / 292);
  view.k = k; view.ox = x + (w - VW * k) / 2; view.oy = y + h - VH * k;
  bgDirty = true;
}
function resize(){
  W = innerWidth; H = innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  bg.width = canvas.width; bg.height = canvas.height;
  layout();
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 120));

const toScreen = (vx, vy) => ({ x:view.ox + vx * view.k, y:view.oy + vy * view.k });
const toScene = (sx, sy) => ({ x:(sx - view.ox) / view.k, y:(sy - view.oy) / view.k });

/* ---------- drawing helpers ---------- */
function rr(c, x, y, w, h, r){ c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function circ(c, x, y, r, fill){ c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
function ell(c, x, y, rx, ry, fill){ c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); }
function shadow(c, x, y, rx){ ell(c, x, y, rx, rx * .22, 'rgba(30,60,30,.22)'); }
function star(c, x, y, r, fill){ c.fillStyle = fill; c.beginPath(); for(let i = 0; i < 10; i++){ const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } c.closePath(); c.fill(); }
function heart(c, x, y, s, fill){ c.fillStyle = fill; c.beginPath(); c.moveTo(x, y + s * .35); c.bezierCurveTo(x - s * 1.1, y - s * .35, x - s * .45, y - s * 1.05, x, y - s * .45); c.bezierCurveTo(x + s * .45, y - s * 1.05, x + s * 1.1, y - s * .35, x, y + s * .35); c.fill(); }

/* fluffy round creature: Bobo (with horns) and the helper friends */
function fluffy(c, x, y, r, pal, t, o = {}){
  c.save(); c.translate(x, y);
  shadow(c, 0, r * .92, r * .8);
  const sq = o.sq || 1; c.scale(1 / sq, sq);
  ell(c, -r * .4, r * .78, r * .24, r * .15, pal.belly); ell(c, r * .4, r * .78, r * .24, r * .15, pal.belly);
  if(o.horns){
    c.fillStyle = pal.light;
    for(const s of [-1, 1]){ c.beginPath(); c.moveTo(s * r * .62, -r * .45); c.quadraticCurveTo(s * r * .9, -r * 1.15, s * r * .28, -r * .82); c.closePath(); c.fill(); }
  }
  c.fillStyle = pal.color; c.beginPath(); c.arc(0, 0, r * .86, 0, Math.PI * 2);
  for(let i = 0; i < 14; i++){ const a = i / 14 * Math.PI * 2; c.moveTo(Math.cos(a) * r * .86 + r * .2, Math.sin(a) * r * .86); c.arc(Math.cos(a) * r * .86, Math.sin(a) * r * .86, r * .2, 0, Math.PI * 2); }
  c.fill();
  ell(c, 0, r * .32, r * .5, r * .42, pal.belly);
  ell(c, -r * .56, r * .08, r * .14, r * .09, 'rgba(255,143,184,.75)'); ell(c, r * .56, r * .08, r * .14, r * .09, 'rgba(255,143,184,.75)');
  const ex = r * .3, ey = -r * .22, lx = o.lx || 0, blink = o.blink;
  for(const s of [-1, 1]){
    if(blink){ c.strokeStyle = '#2a1f4f'; c.lineWidth = r * .07; c.lineCap = 'round'; c.beginPath(); c.moveTo(s * ex - r * .14, ey); c.lineTo(s * ex + r * .14, ey); c.stroke(); continue; }
    circ(c, s * ex, ey, r * .23, '#fff'); circ(c, s * ex + lx * r * .08, ey, r * .12, '#2a1f4f'); circ(c, s * ex + lx * r * .08 - r * .04, ey - r * .05, r * .04, '#fff');
  }
  c.strokeStyle = '#2a1f4f'; c.fillStyle = '#2a1f4f'; c.lineWidth = r * .07; c.lineCap = 'round';
  if(o.happy){ c.beginPath(); c.ellipse(0, r * .18, r * .17, r * .14, 0, 0, Math.PI); c.fill(); }
  else { c.beginPath(); c.arc(0, r * .06, r * .2, .2 * Math.PI, .8 * Math.PI); c.stroke(); }
  if(o.hat) o.hat(c, r);
  c.restore();
}
const HATS = {
  cook(c, r){ c.fillStyle = '#fff'; rr(c, -r * .42, -r * 1.12, r * .84, r * .36, r * .08); c.fill(); circ(c, -r * .3, -r * 1.2, r * .26, '#fff'); circ(c, r * .05, -r * 1.32, r * .3, '#fff'); circ(c, r * .34, -r * 1.18, r * .24, '#fff');
    c.strokeStyle = '#d7e3ee'; c.lineWidth = r * .05; c.beginPath(); c.moveTo(-r * .42, -r * .86); c.lineTo(r * .42, -r * .86); c.stroke(); },
  draw(c, r){ ell(c, -r * .05, -r * .86, r * .56, r * .2, '#e8455a'); circ(c, r * .02, -r * 1.06, r * .08, '#e8455a'); },
  plant(c, r){ ell(c, 0, -r * .8, r * .78, r * .16, '#f2cf6b'); c.fillStyle = '#f2cf6b'; rr(c, -r * .36, -r * 1.12, r * .72, r * .36, r * .16); c.fill(); c.fillStyle = '#6fbf5a'; c.fillRect(-r * .36, -r * .9, r * .72, r * .08); },
  animals(c, r){ c.fillStyle = '#c9a36a'; rr(c, -r * .4, -r * 1.1, r * .8, r * .32, r * .14); c.fill(); ell(c, 0, -r * .8, r * .7, r * .13, '#c9a36a'); heart(c, 0, -r * .92, r * .14, '#ff6f91'); },
  build(c, r){ c.fillStyle = '#ffc928'; c.beginPath(); c.arc(0, -r * .78, r * .5, Math.PI, 0); c.fill(); c.fillRect(-r * .62, -r * .82, r * 1.24, r * .1); c.fillStyle = '#f0a800'; c.fillRect(-r * .06, -r * 1.26, r * .12, r * .44); }
};
const PALS = { bobo:null, green:{ color:'#4fc98a', light:'#bdf0d3', belly:'#86e0ae' }, orange:{ color:'#ff9a45', light:'#ffd8b0', belly:'#ffbb7a' } };
function boboPal(){ try{ if(window.World && World.palette) return World.palette(); }catch(e){} return { color:'#9b6bff', light:'#d2bcff', belly:'#b993ff' }; }

/* ---------- trophy (our own design: a star plaque with a little film strip, never a «play» logo) ---------- */
function drawTrophy(c, cx, cy, s, m, label){
  const [base, dark, shine] = m.c;
  c.save(); c.translate(cx, cy);
  c.fillStyle = dark; rr(c, -s * .5, -s * .62, s, s * 1.0, s * .16); c.fill();
  c.fillStyle = base; rr(c, -s * .44, -s * .56, s * .88, s * .88, s * .13); c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)'; rr(c, -s * .4, -s * .52, s * .8, s * .2, s * .1); c.fill();
  // film holes along the top and bottom edge
  c.fillStyle = dark; for(let i = 0; i < 5; i++){ const x = -s * .32 + i * s * .16; rr(c, x - s * .04, -s * .5, s * .08, s * .06, s * .02); c.fill(); rr(c, x - s * .04, s * .2, s * .08, s * .06, s * .02); c.fill(); }
  circ(c, 0, -s * .14, s * .25, dark); circ(c, 0, -s * .14, s * .21, shine);
  star(c, 0, -s * .13, s * .17, dark);
  // little stand
  c.fillStyle = dark; rr(c, -s * .3, s * .38, s * .6, s * .14, s * .05); c.fill();
  if(label){ c.direction = 'ltr'; c.fillStyle = '#fff'; c.font = '800 ' + Math.round(s * .17) + 'px "Baloo Bhaijaan 2",system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, 0, s * .45); }
  c.restore();
}
const MS_LABEL = ['100', '1K', '10K', '100K', '1M'];

/* ======================================================================
   Static layer: sky, home, ride, desk… (redrawn only when something changes)
   ====================================================================== */
function drawBg(){
  const c = bctx, k = view.k;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const gy = view.oy + GROUND * k;
  const sky = c.createLinearGradient(0, 0, 0, gy); sky.addColorStop(0, '#6cc4ff'); sky.addColorStop(1, '#cdeeff');
  c.fillStyle = sky; c.fillRect(0, 0, W, gy + 1);
  c.fillStyle = '#7fd36b'; c.fillRect(0, gy, W, H - gy);
  c.fillStyle = '#6cc45a'; c.fillRect(0, gy, W, 4 * k);
  // extra clouds high in a tall sky (screen space)
  if(view.oy > 140){ const cs = Math.min(1.6, k * .8); for(const [fx, fy, s] of [[.18, .3, 1.1], [.72, .22, .9], [.5, .55, .8], [.9, .62, 1]]){ const x = fx * W, y = 90 + fy * (view.oy - 90); if(y > view.oy + 20) continue; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, y, 30 * s * cs, 11 * s * cs, 0, 0, Math.PI * 2); c.ellipse(x - 15 * s * cs, y - 7 * s * cs, 15 * s * cs, 12 * s * cs, 0, 0, Math.PI * 2); c.ellipse(x + 12 * s * cs, y - 10 * s * cs, 17 * s * cs, 15 * s * cs, 0, 0, Math.PI * 2); c.fill(); } }
  c.setTransform(DPR * k, 0, 0, DPR * k, DPR * view.ox, DPR * view.oy);
  // sun + clouds + far hills
  circ(c, 46, 40, 20, '#ffe066'); circ(c, 46, 40, 15, '#fff1a8');
  for(const [x, y, s] of [[130, 34, 1], [330, 24, .8], [-40, 70, .9], [430, 64, 1]]){ c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, y, 24 * s, 9 * s, 0, 0, Math.PI * 2); c.ellipse(x - 12 * s, y - 6 * s, 12 * s, 10 * s, 0, 0, Math.PI * 2); c.ellipse(x + 10 * s, y - 8 * s, 14 * s, 12 * s, 0, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = '#a5dd8a'; c.beginPath(); c.moveTo(-200, GROUND); c.quadraticCurveTo(-40, 120, 120, GROUND); c.quadraticCurveTo(260, 135, 600, GROUND); c.closePath(); c.fill();
  // path
  c.fillStyle = '#ecd9a6'; c.beginPath(); c.moveTo(270, GROUND); c.lineTo(310, GROUND); c.lineTo(250, 300); c.lineTo(170, 300); c.closePath(); c.fill();
  drawHome(c, SAVE.home);
  drawRide(c, SAVE.ride);
  drawShelf(c);
  if(SAVE.gear.desk) drawDesk(c);
  if(SAVE.cam >= 3) drawLights(c);
  bgDirty = false;
}
function win(c, x, y, w, h){ c.fillStyle = '#5a3d2a'; rr(c, x - 1.5, y - 1.5, w + 3, h + 3, 3); c.fill(); c.fillStyle = '#bfe8ff'; rr(c, x, y, w, h, 2); c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(x + 2, y + 2, w * .3, h - 4); }
function drawHome(c, lv){
  const x = 290, b = 192;
  if(lv === 0){ // tent
    shadow(c, x, b, 54);
    c.fillStyle = '#ff8f4a'; c.beginPath(); c.moveTo(x - 52, b); c.lineTo(x, b - 66); c.lineTo(x + 52, b); c.closePath(); c.fill();
    c.fillStyle = '#e06a26'; c.beginPath(); c.moveTo(x, b - 66); c.lineTo(x + 52, b); c.lineTo(x + 30, b); c.closePath(); c.fill();
    c.fillStyle = '#5b3a22'; c.beginPath(); c.moveTo(x - 14, b); c.lineTo(x, b - 40); c.lineTo(x + 14, b); c.closePath(); c.fill();
    c.strokeStyle = '#7a4a2a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, b - 66); c.lineTo(x, b - 76); c.stroke();
    c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(x, b - 76); c.lineTo(x + 12, b - 72); c.lineTo(x, b - 68); c.closePath(); c.fill();
  } else if(lv === 1){ // caravan
    shadow(c, x, b, 62);
    c.fillStyle = '#fff6e6'; rr(c, x - 60, b - 58, 118, 48, 16); c.fill();
    c.fillStyle = '#4fc3b8'; rr(c, x - 60, b - 22, 118, 12, 6); c.fill();
    win(c, x - 48, b - 48, 26, 16); win(c, x - 14, b - 48, 26, 16);
    c.fillStyle = '#ffb347'; rr(c, x + 24, b - 50, 22, 38, 4); c.fill(); circ(c, x + 41, b - 30, 2, '#8a5a22');
    circ(c, x - 30, b - 8, 10, '#3d3d4f'); circ(c, x - 30, b - 8, 4, '#c8cfd8'); circ(c, x + 30, b - 8, 10, '#3d3d4f'); circ(c, x + 30, b - 8, 4, '#c8cfd8');
    c.fillStyle = '#c8cfd8'; c.fillRect(x + 58, b - 16, 12, 3);
  } else if(lv === 2){ // little house
    shadow(c, x, b, 56);
    c.fillStyle = '#fff1d6'; c.fillRect(x - 46, b - 56, 92, 56);
    c.fillStyle = '#e8545e'; c.beginPath(); c.moveTo(x - 56, b - 54); c.lineTo(x, b - 96); c.lineTo(x + 56, b - 54); c.closePath(); c.fill();
    c.fillStyle = '#b8343e'; c.fillRect(x + 22, b - 96, 12, 26);
    c.fillStyle = '#8a5a34'; rr(c, x - 10, b - 34, 20, 34, 3); c.fill(); circ(c, x + 6, b - 17, 1.8, '#ffd23f');
    win(c, x - 38, b - 44, 20, 18); win(c, x + 18, b - 44, 20, 18);
    c.fillStyle = '#5fbf5a'; for(const s of [-1, 1]){ c.beginPath(); c.arc(x + s * 52, b - 8, 10, 0, Math.PI * 2); c.fill(); }
  } else if(lv === 3){ // big house
    shadow(c, x, b, 74);
    c.fillStyle = '#fdf0dc'; c.fillRect(x - 66, b - 84, 132, 84);
    c.fillStyle = '#3f86d8'; c.beginPath(); c.moveTo(x - 76, b - 82); c.lineTo(x - 30, b - 122); c.lineTo(x + 30, b - 122); c.lineTo(x + 76, b - 82); c.closePath(); c.fill();
    c.fillStyle = '#2f68ad'; c.fillRect(x + 34, b - 124, 12, 24);
    for(const wx of [-54, -24, 8, 38]) win(c, x + wx, b - 74, 18, 18);
    win(c, x - 54, b - 40, 18, 18); win(c, x + 38, b - 40, 18, 18);
    c.fillStyle = '#8a5a34'; rr(c, x - 12, b - 42, 24, 42, 3); c.fill(); circ(c, x + 7, b - 20, 2, '#ffd23f');
    c.fillStyle = '#d9c8ad'; c.fillRect(x - 18, b - 4, 36, 4);
    c.fillStyle = '#5fbf5a'; for(const s of [-1, 1]){ c.beginPath(); c.arc(x + s * 72, b - 10, 12, 0, Math.PI * 2); c.arc(x + s * 64, b - 6, 9, 0, Math.PI * 2); c.fill(); }
  } else { // villa with a garden
    shadow(c, x, b, 96);
    // garden trees behind
    for(const [tx, s] of [[x - 98, 1], [x + 100, 1.1]]){ c.fillStyle = '#8a5a34'; c.fillRect(tx - 3, b - 30 * s, 6, 30 * s); circ(c, tx, b - 40 * s, 18 * s, '#4fb04a'); circ(c, tx - 9 * s, b - 32 * s, 12 * s, '#5fc25a'); circ(c, tx + 10 * s, b - 34 * s, 12 * s, '#5fc25a'); }
    c.fillStyle = '#fffaf0'; c.fillRect(x - 80, b - 70, 160, 70); c.fillRect(x - 54, b - 112, 108, 44);
    c.fillStyle = '#e0d2bb'; c.fillRect(x - 86, b - 74, 172, 6); c.fillRect(x - 60, b - 116, 120, 6);
    c.fillStyle = '#c96f4a'; c.fillRect(x - 60, b - 124, 120, 8);
    for(const wx of [-46, -18, 10, 34]) win(c, x + wx, b - 104, 16, 22);
    win(c, x - 72, b - 56, 28, 26); win(c, x + 44, b - 56, 28, 26);
    c.fillStyle = '#7a4a2a'; rr(c, x - 16, b - 50, 32, 50, 4); c.fill(); circ(c, x + 9, b - 25, 2.2, '#ffd23f');
    c.strokeStyle = '#b9a98e'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 54, b - 74); c.lineTo(x + 54, b - 74); c.stroke();
    for(let i = -50; i <= 50; i += 10){ c.beginPath(); c.moveTo(x + i, b - 74); c.lineTo(x + i, b - 82); c.stroke(); }
    c.beginPath(); c.moveTo(x - 54, b - 82); c.lineTo(x + 54, b - 82); c.stroke();
    // hedges + flowers + small fountain
    c.fillStyle = '#3f9a3f'; for(const hx of [-96, -66, 66, 96]){ rr(c, x + hx - 14, b - 12, 28, 14, 7); c.fill(); }
    for(const [fx, col] of [[-90, '#ff7aa6'], [-72, '#ff7aa6'], [-60, '#ff7aa6'], [62, '#ff7aa6'], [78, '#ff7aa6'], [94, '#ff7aa6']]) circ(c, x + fx, b - 12, 3, col);
    ell(c, x - 124, b + 2, 18, 6, '#9fd8f5'); c.fillStyle = '#c9cfd8'; c.fillRect(x - 127, b - 16, 6, 16); ell(c, x - 124, b - 16, 9, 3, '#c9cfd8'); circ(c, x - 124, b - 22, 3, '#9fd8f5');
    // white picket fence on the sides
    c.fillStyle = '#fff'; for(let i = 0; i < 6; i++){ c.fillRect(x + 118 + i * 9, b - 16, 5, 16); } c.fillRect(x + 116, b - 11, 56, 3);
  }
}
function wheel(c, x, y, r, col){ c.strokeStyle = col; c.lineWidth = r * .22; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke(); circ(c, x, y, r * .2, col); }
function drawRide(c, lv){
  const x = 64, b = 196;
  if(lv === 1){
    shadow(c, x, b + 2, 30);
    wheel(c, x - 20, b - 12, 12, '#34394a'); wheel(c, x + 20, b - 12, 12, '#34394a');
    c.strokeStyle = '#e8455a'; c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(x - 20, b - 12); c.lineTo(x - 4, b - 30); c.lineTo(x + 14, b - 30); c.lineTo(x + 20, b - 12); c.moveTo(x - 4, b - 30); c.lineTo(x + 2, b - 12); c.lineTo(x + 14, b - 30); c.moveTo(x - 20, b - 12); c.lineTo(x + 2, b - 12); c.moveTo(x + 14, b - 30); c.lineTo(x + 12, b - 38); c.stroke();
    c.strokeStyle = '#34394a'; c.beginPath(); c.moveTo(x + 6, b - 38); c.lineTo(x + 18, b - 38); c.stroke();
    c.fillStyle = '#34394a'; rr(c, x - 10, b - 36, 14, 5, 2.5); c.fill();
  } else if(lv === 2){
    shadow(c, x, b + 2, 30);
    c.fillStyle = '#3f86d8'; rr(c, x - 26, b - 12, 48, 6, 3); c.fill();
    c.strokeStyle = '#3f86d8'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 18, b - 10); c.lineTo(x + 24, b - 52); c.stroke();
    c.strokeStyle = '#34394a'; c.beginPath(); c.moveTo(x + 15, b - 52); c.lineTo(x + 33, b - 52); c.stroke();
    circ(c, x - 22, b - 5, 6, '#34394a'); circ(c, x + 20, b - 5, 6, '#34394a'); circ(c, x - 22, b - 5, 2, '#c8cfd8'); circ(c, x + 20, b - 5, 2, '#c8cfd8');
  } else if(lv === 3){
    shadow(c, x, b + 2, 52);
    c.fillStyle = '#2fb3a8'; rr(c, x - 54, b - 34, 108, 26, 10); c.fill();
    c.beginPath(); c.moveTo(x - 36, b - 32); c.lineTo(x - 24, b - 56); c.lineTo(x + 22, b - 56); c.lineTo(x + 38, b - 32); c.closePath(); c.fill();
    c.fillStyle = '#c9f0ff'; c.beginPath(); c.moveTo(x - 30, b - 34); c.lineTo(x - 21, b - 52); c.lineTo(x - 3, b - 52); c.lineTo(x - 3, b - 34); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x + 2, b - 34); c.lineTo(x + 2, b - 52); c.lineTo(x + 19, b - 52); c.lineTo(x + 31, b - 34); c.closePath(); c.fill();
    circ(c, x + 50, b - 26, 4, '#fff3b0'); c.fillStyle = '#e8455a'; c.fillRect(x - 55, b - 28, 4, 6);
    for(const wx of [-30, 30]){ circ(c, x + wx, b - 8, 11, '#34394a'); circ(c, x + wx, b - 8, 4.5, '#c8cfd8'); }
  }
}
function drawShelf(c){
  if(!SAVE.ms) return;
  const x = 34, y = 252;
  c.fillStyle = '#a8754a'; c.fillRect(x + 4, y, 4, 34); c.fillRect(x + 80, y, 4, 34);
  c.fillStyle = '#c48b58'; rr(c, x, y - 4, 88, 7, 3); c.fill();
  for(let i = 0; i < SAVE.ms; i++) drawTrophy(c, x + 12 + i * 16, y - 13, 15, MILES[i]);
}
function drawDesk(c){
  const x = 286, y = 236;
  shadow(c, x + 42, y + 44, 50);
  c.fillStyle = '#b67b4a'; c.fillRect(x + 4, y + 6, 6, 38); c.fillRect(x + 74, y + 6, 6, 38);
  c.fillStyle = '#9c6438'; rr(c, x + 48, y + 6, 30, 30, 3); c.fill(); c.fillStyle = '#c48b58'; c.fillRect(x + 52, y + 14, 22, 3); c.fillRect(x + 52, y + 24, 22, 3);
  c.fillStyle = '#d29a62'; rr(c, x - 2, y, 90, 8, 3); c.fill();
  if(SAVE.gear.pc){
    c.fillStyle = '#4a5368'; c.fillRect(x + 28, y - 8, 6, 8); rr(c, x + 18, y - 3, 26, 4, 2); c.fill();
    c.fillStyle = '#34394a'; rr(c, x + 6, y - 40, 50, 34, 4); c.fill();
    c.fillStyle = '#8fd3ff'; rr(c, x + 9, y - 37, 44, 27, 2); c.fill();
    // a little video on the screen: a sun over a hill
    c.fillStyle = '#7fd36b'; c.beginPath(); c.moveTo(x + 9, y - 10); c.quadraticCurveTo(x + 30, y - 26, x + 53, y - 10); c.closePath(); c.fill(); circ(c, x + 42, y - 28, 4, '#ffe066');
  }
  if(SAVE.gear.mic){
    c.fillStyle = '#4a5368'; rr(c, x + 62, y - 3, 16, 4, 2); c.fill(); c.fillRect(x + 69, y - 22, 2.5, 20);
    c.fillStyle = '#5a6478'; rr(c, x + 64, y - 38, 12, 20, 6); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; for(let i = 0; i < 3; i++){ c.beginPath(); c.moveTo(x + 65, y - 33 + i * 4); c.lineTo(x + 75, y - 33 + i * 4); c.stroke(); }
  }
}
function drawLights(c){
  for(const [x, s] of [[118, 1], [266, -1]]){
    c.strokeStyle = '#4a5368'; c.lineWidth = 2.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, 232); c.lineTo(x, 150); c.moveTo(x, 232); c.lineTo(x - 10, 244); c.moveTo(x, 232); c.lineTo(x + 10, 244); c.moveTo(x, 232); c.lineTo(x, 246); c.stroke();
    c.save(); c.translate(x, 146); c.rotate(s * .35);
    c.fillStyle = '#34394a'; c.beginPath(); c.moveTo(-6, -10); c.lineTo(18 * s, -22); c.lineTo(18 * s, 22); c.lineTo(-6, 10); c.closePath(); c.fill();
    c.fillStyle = '#fffbe8'; c.fillRect(s > 0 ? 16 : -20, -20, 4, 40);
    c.restore();
  }
}

/* ======================================================================
   Live scene (Bobo, camera, pets, friends, the video topic)
   ====================================================================== */
const BOBO = { x:200, y:222, r:30 };
const CAMPOS = { x:142, y:212 };
const pets = {
  cat:{ x:162, y:266, r:16, jump:0, cd:0 },
  dog:{ x:228, y:276, r:18, jump:0, cd:0 },
  parrot:{ x:318, y:186, r:12, jump:0, cd:0 },
  turtle:{ x:120, y:288, r:14, jump:0, cd:0, dir:1 }
};
const friends = { editor:{ x:340, y:256, r:17, jump:0, cd:0 }, cam:{ x:84, y:238, r:18, jump:0, cd:0 } };
let now = 0, filmT = 0, boboSq = 0, recT = 0, propStep = 0, propPop = 1, topicAnim = 0, blinkT = 3, flash = 0;
const parts = []; // floating texts, hearts, sparkles
function addPart(p){ if(parts.length > 90) parts.shift(); parts.push(p); }

function drawCamera(c){
  const lv = SAVE.cam, x = CAMPOS.x, y = CAMPOS.y;
  if(lv === 0) return; // Bobo holds the phone himself
  c.strokeStyle = '#4a5368'; c.lineWidth = 2.5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x, y + 4); c.lineTo(x - 12, y + 44); c.moveTo(x, y + 4); c.lineTo(x + 12, y + 44); c.moveTo(x, y + 4); c.lineTo(x, y + 46); c.stroke();
  shadow(c, x, y + 46, 16);
  if(lv === 1){
    c.fillStyle = '#34394a'; rr(c, x - 6, y - 16, 12, 22, 3); c.fill(); c.fillStyle = '#6cc4ff'; rr(c, x - 4, y - 13, 8, 16, 2); c.fill();
  } else {
    c.fillStyle = '#34394a'; rr(c, x - 18, y - 16, 30, 20, 5); c.fill();
    c.fillStyle = '#4a5368'; rr(c, x + 10, y - 13, 12, 14, 3); c.fill();
    circ(c, x + 22, y - 6, 7, '#22252f'); circ(c, x + 22, y - 6, 4.5, '#3b6fa8'); circ(c, x + 20.5, y - 7.5, 1.5, '#cfe9ff');
    c.fillStyle = '#4a5368'; rr(c, x - 12, y - 22, 14, 6, 2); c.fill();
  }
  // REC light
  if(recT > 0 && Math.floor(now * 4) % 2 === 0) circ(c, x - 12, y - 10, 2.6, '#ff3b4f');
}
function drawProp(c){
  const id = SAVE.topic, x = 254, y = 246, s = propPop;
  c.save(); c.translate(x, y); c.scale(s, s);
  if(id === 'cook'){
    c.fillStyle = '#c48b58'; rr(c, -18, 0, 36, 5, 2); c.fill(); c.fillRect(-14, 5, 4, 18); c.fillRect(10, 5, 4, 18);
    c.fillStyle = '#8fa0b4'; rr(c, -12, -14, 24, 14, 4); c.fill(); c.fillStyle = '#6f8096'; c.fillRect(-15, -12, 3, 3); c.fillRect(12, -12, 3, 3);
    const a = now * (filmT > 0 ? 9 : 2); c.strokeStyle = '#b67b4a'; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(Math.cos(a) * 5, -14); c.lineTo(Math.cos(a) * 8 + 4, -28); c.stroke();
    for(let i = 0; i < 3; i++){ const p = (now * .6 + i / 3) % 1; c.globalAlpha = (1 - p) * .8; circ(c, -6 + i * 6 + Math.sin(now * 3 + i) * 3, -18 - p * 26, 3 + p * 4, '#fff'); } c.globalAlpha = 1;
  } else if(id === 'draw'){
    c.strokeStyle = '#a8754a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-12, 24); c.lineTo(0, -22); c.lineTo(12, 24); c.moveTo(0, -22); c.lineTo(0, 20); c.stroke();
    c.fillStyle = '#fff'; rr(c, -16, -20, 32, 26, 2); c.fill(); c.strokeStyle = '#d7e3ee'; c.lineWidth = 1; c.stroke();
    const p = (propStep % 12) / 11;
    c.save(); c.beginPath(); c.rect(-15, -19, 30 * Math.max(.08, p), 24); c.clip();
    c.fillStyle = '#7fd36b'; c.fillRect(-15, -4, 30, 9); circ(c, 7, -12, 4.5, '#ffc23d'); c.fillStyle = '#4fa04a'; c.fillRect(-8, -9, 2, 7); circ(c, -7, -10, 3, '#ff7aa6');
    c.restore();
    const bx = -15 + 30 * p; c.strokeStyle = '#7a4a2a'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx, -8); c.lineTo(bx + 6, -20); c.stroke(); circ(c, bx, -8, 1.8, '#e8455a');
  } else if(id === 'plant'){
    const g = (propStep % 10) / 9;
    c.fillStyle = '#d9744a'; c.beginPath(); c.moveTo(-11, 6); c.lineTo(11, 6); c.lineTo(8, 22); c.lineTo(-8, 22); c.closePath(); c.fill(); c.fillStyle = '#c05f38'; rr(c, -13, 3, 26, 5, 2); c.fill();
    const h = 6 + g * 26; c.strokeStyle = '#4fa04a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 4); c.quadraticCurveTo(Math.sin(now * 2) * 2, 4 - h / 2, 0, 4 - h); c.stroke();
    ell(c, -5, 4 - h * .5, 5, 2.5, '#5fbf5a'); ell(c, 5, 4 - h * .7, 5, 2.5, '#5fbf5a');
    if(g > .6){ for(let i = 0; i < 5; i++){ const a = i / 5 * Math.PI * 2; circ(c, Math.cos(a) * 4, 4 - h + Math.sin(a) * 4, 3, '#ffd23f'); } circ(c, 0, 4 - h, 2.6, '#ff8f4a'); }
    if(filmT > 0){ for(let i = 0; i < 3; i++) circ(c, 10 + i * 3, -24 + ((now * 40 + i * 8) % 20), 1.6, '#6cc4ff'); }
  } else if(id === 'animals'){
    c.fillStyle = '#a8754a'; rr(c, -14, 4, 28, 20, 4); c.fill();
    c.fillStyle = '#c9a36a'; c.beginPath(); c.ellipse(0, 2, 15, 7, 0, 0, Math.PI); c.fill();
    const hop = filmT > 0 ? Math.abs(Math.sin(now * 10)) * 4 : 0;
    circ(c, 0, -4 - hop, 7, '#ffd84a'); circ(c, -2.5, -6 - hop, 1.2, '#2a1f4f'); circ(c, 2.5, -6 - hop, 1.2, '#2a1f4f');
    c.fillStyle = '#ff9a3c'; c.beginPath(); c.moveTo(-2, -3 - hop); c.lineTo(2, -3 - hop); c.lineTo(0, filmT > 0 ? 1 - hop : -1 - hop); c.closePath(); c.fill();
    for(let i = 0; i < 4; i++) circ(c, -8 + i * 5, 6, 1.3, '#8a5a22');
  } else if(id === 'build'){
    const n = 1 + propStep % 7, cols = ['#d29a62', '#b67b4a'];
    for(let i = 0; i < n; i++){ const bx = (i % 2 ? 3 : -3) - 8, by = 16 - i * 8; c.fillStyle = cols[i % 2]; rr(c, bx, by, 16, 8, 2); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(bx + 2, by + 1, 12, 2); }
  }
  c.restore();
}
function drawPet(c, id, p){
  const j = p.jump > 0 ? Math.sin(p.jump * Math.PI) * 14 : 0, x = p.x, y = p.y - j;
  if(id !== 'parrot') shadow(c, p.x, p.y + p.r * .9, p.r * .9);
  if(id === 'cat'){
    const tail = Math.sin(now * 3) * .3;
    c.strokeStyle = '#ff9a45'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 10, y + 8); c.quadraticCurveTo(x + 22, y + 4 + tail * 10, x + 18, y - 8); c.stroke();
    ell(c, x, y + 5, 12, 11, '#ff9a45'); ell(c, x, y + 9, 7, 6, '#ffd8b0');
    circ(c, x, y - 9, 10, '#ff9a45');
    c.fillStyle = '#ff9a45'; for(const s of [-1, 1]){ c.beginPath(); c.moveTo(x + s * 9, y - 12); c.lineTo(x + s * 7, y - 23); c.lineTo(x + s * 1, y - 16); c.closePath(); c.fill(); }
    circ(c, x - 4, y - 10, 1.8, '#2a1f4f'); circ(c, x + 4, y - 10, 1.8, '#2a1f4f'); circ(c, x, y - 6, 1.3, '#ff7aa6');
    c.strokeStyle = 'rgba(42,31,79,.5)'; c.lineWidth = .8; c.beginPath(); c.moveTo(x - 3, y - 5); c.lineTo(x - 11, y - 6); c.moveTo(x + 3, y - 5); c.lineTo(x + 11, y - 6); c.stroke();
  } else if(id === 'dog'){
    const wag = Math.sin(now * 12) * 6;
    c.strokeStyle = '#c98a4a'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 12, y + 4); c.lineTo(x - 20, y - 4 + wag * .3); c.stroke();
    ell(c, x - 2, y + 5, 15, 11, '#e0a868'); ell(c, x - 2, y + 9, 8, 6, '#fbe3c3');
    circ(c, x + 8, y - 8, 11, '#e0a868'); ell(c, x + 13, y - 4, 6, 4.5, '#fbe3c3');
    ell(c, x + 1, y - 6, 4, 8, '#a8693a'); ell(c, x + 16, y - 9, 3.5, 7, '#a8693a');
    circ(c, x + 6, y - 10, 1.8, '#2a1f4f'); circ(c, x + 12, y - 10, 1.8, '#2a1f4f'); circ(c, x + 16, y - 5, 2, '#2a1f4f');
  } else if(id === 'parrot'){
    if(!SAVE.gear.pc){ c.strokeStyle = '#8a5a34'; c.lineWidth = 3; c.beginPath(); c.moveTo(p.x - 12, p.y + 12); c.lineTo(p.x + 12, p.y + 12); c.moveTo(p.x + 8, p.y + 12); c.lineTo(p.x + 8, SAVE.gear.desk ? 236 : 286); c.stroke(); }
    ell(c, x, y + 2, 8, 11, '#4fc98a'); ell(c, x - 2, y + 4, 4, 7, '#2f9d6a');
    c.fillStyle = '#2f9d6a'; c.beginPath(); c.moveTo(x - 3, y + 10); c.lineTo(x - 6, y + 22); c.lineTo(x + 2, y + 12); c.closePath(); c.fill();
    circ(c, x + 1, y - 9, 7, '#4fc98a'); circ(c, x + 3, y - 10, 1.8, '#2a1f4f');
    c.fillStyle = '#ffb347'; c.beginPath(); c.moveTo(x + 6, y - 10); c.quadraticCurveTo(x + 12, y - 8, x + 7, y - 4); c.closePath(); c.fill();
  } else if(id === 'turtle'){
    const s = p.dir;
    c.save(); c.translate(x, y); c.scale(s, 1);
    circ(c, 13, -1, 5, '#8fd16a'); circ(c, 15, -2, 1.3, '#2a1f4f');
    for(const lx of [-8, 7]) ell(c, lx, 6, 4, 3, '#8fd16a');
    c.fillStyle = '#3f9a3f'; c.beginPath(); c.ellipse(0, 2, 13, 10, 0, Math.PI, 0); c.fill(); c.fillRect(-13, 1, 26, 4);
    c.fillStyle = '#5fbf5a'; for(const [hx, hy] of [[-6, -3], [3, -5], [8, 0], [-2, 1]]) circ(c, hx, hy, 2.6, '#5fbf5a');
    c.restore();
  }
}
function drawFriend(c, id, p){
  const j = p.jump > 0 ? Math.sin(p.jump * Math.PI) * 12 : 0;
  if(id === 'editor'){
    fluffy(c, p.x, p.y - j, p.r, PALS.green, now, { lx:-1, blink:Math.sin(now * 1.3 + 1) > .985, hat(c, r){
      c.strokeStyle = '#34394a'; c.lineWidth = r * .14; c.beginPath(); c.arc(0, -r * .1, r * .82, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
      ell(c, -r * .82, -r * .05, r * .16, r * .24, '#34394a'); ell(c, r * .82, -r * .05, r * .16, r * .24, '#34394a'); } });
  } else {
    fluffy(c, p.x, p.y - j, p.r, PALS.orange, now, { lx:1, blink:Math.sin(now * 1.1) > .985, hat(c, r){
      c.fillStyle = '#3f86d8'; c.beginPath(); c.arc(0, -r * .62, r * .5, Math.PI, 0); c.fill(); c.fillRect(0, -r * .7, r * .8, r * .12); } });
    // the friend's little camera, pointed at Bobo
    const x = p.x + 18, y = p.y - j - 2;
    c.fillStyle = '#34394a'; rr(c, x - 6, y - 7, 14, 11, 3); c.fill(); circ(c, x + 9, y - 2, 3.5, '#22252f'); circ(c, x + 9, y - 2, 2, '#3b6fa8');
    if(recT > 0 && Math.floor(now * 4) % 2) circ(c, x - 3, y - 4, 1.6, '#ff3b4f');
  }
}
function drawBobo(c){
  const pal = boboPal(), b = BOBO;
  const sq = 1 + Math.sin(now * 3) * .03 + boboSq * .12;
  const spin = topicAnim > 0 ? Math.sin(topicAnim * Math.PI * 2) * .25 : 0;
  c.save(); c.translate(b.x, b.y); c.rotate(spin); c.translate(-b.x, -b.y);
  if(SAVE.cam >= 3){ const g = c.createRadialGradient(b.x, b.y, 4, b.x, b.y, 60); g.addColorStop(0, 'rgba(255,250,220,.55)'); g.addColorStop(1, 'rgba(255,250,220,0)'); c.fillStyle = g; c.fillRect(b.x - 60, b.y - 60, 120, 120); }
  fluffy(c, b.x, b.y, b.r, pal, now, { horns:true, sq, lx:-1, happy:filmT > 0, blink:blinkT < .12, hat:HATS[SAVE.topic] });
  if(SAVE.cam === 0){ // selfie phone
    const hx = b.x - 30, hy = b.y - 8 - (filmT > 0 ? 3 : 0);
    circ(c, hx + 6, hy + 8, 5, pal.color);
    c.fillStyle = '#34394a'; rr(c, hx - 5, hy - 10, 11, 19, 3); c.fill(); c.fillStyle = '#6cc4ff'; rr(c, hx - 3.5, hy - 8, 8, 15, 2); c.fill();
    if(recT > 0 && Math.floor(now * 4) % 2 === 0) circ(c, hx + .5, hy - 12, 2, '#ff3b4f');
  }
  c.restore();
}
/* emoji drawn once into a small canvas (fillText of a big emoji every frame is slow on weak phones) */
const emojiCache = new Map();
function emojiImg(e, px){
  const k = e + '|' + px + '|' + DPR; let cv = emojiCache.get(k);
  if(!cv){
    if(emojiCache.size > 12) emojiCache.clear();
    cv = document.createElement('canvas'); const s = Math.ceil(px * 1.25 * DPR); cv.width = cv.height = s;
    const c = cv.getContext('2d'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = Math.round(px * DPR) + 'px system-ui,sans-serif'; c.fillText(e, s / 2, s / 2 + px * DPR * .06);
    emojiCache.set(k, cv);
  }
  return cv;
}
/* a big «channel screen» floating in a tall sky: the video topic, a REC light, likes and videos */
function drawSkyScreen(c){
  const top = $('#hud').offsetHeight + 16, bot = view.oy + 70 * view.k, room = bot - top;
  if(room < 150) return;
  const h = Math.min(room - 20, 200), w = Math.min(W * .74, h * 1.45), x = (W - w) / 2, y = top + (room - h) / 2;
  c.save();
  c.fillStyle = 'rgba(31,53,80,.18)'; rr(c, x + 4, y + 8, w, h, 22); c.fill();
  c.fillStyle = '#fff'; rr(c, x, y, w, h, 22); c.fill();
  const sx = x + 12, sy = y + 12, sw = w - 24, sh = h - 24 - h * .2;
  const g = c.createLinearGradient(0, sy, 0, sy + sh); g.addColorStop(0, '#bfe8ff'); g.addColorStop(1, '#e6f6ff');
  c.fillStyle = g; rr(c, sx, sy, sw, sh, 14); c.fill();
  const t = topic(), es = Math.min(sh * .62, sw * .4), bob = filmT > 0 ? 1.12 : 1 + Math.sin(now * 2) * .03;
  c.direction = 'ltr'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const em = emojiImg(t.e, Math.round(es)), ew = em.width / DPR * bob; c.drawImage(em, sx + sw / 2 - ew / 2, sy + sh / 2 - ew / 2, ew, ew);
  if(recT > 0 && Math.floor(now * 4) % 2 === 0){ circ(c, sx + 18, sy + 18, 7, '#ff3b4f'); c.fillStyle = '#ff3b4f'; c.font = '800 14px "Baloo Bhaijaan 2",system-ui,sans-serif'; c.textAlign = 'left'; c.fillText('REC', sx + 30, sy + 19); }
  const ty = y + h - h * .1 - 6; c.textAlign = 'center'; c.font = '800 ' + Math.round(Math.max(15, h * .11)) + 'px "Baloo Bhaijaan 2",system-ui,sans-serif'; c.fillStyle = '#1f3550';
  c.fillText('❤️ ' + fmt(SAVE.likes) + '     🎬 ' + fmt(SAVE.videos), x + w / 2, ty);
  c.restore();
}
function drawParts(c, dt){
  for(let i = parts.length - 1; i >= 0; i--){
    const p = parts[i]; p.t += dt; if(p.t >= p.life){ parts.splice(i, 1); continue; }
    const f = p.t / p.life; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt;
    c.globalAlpha = f > .7 ? (1 - f) / .3 : 1;
    if(p.kind === 'txt'){
      const s = p.size * (f < .15 ? .6 + f / .15 * .5 : 1.1 - Math.min(.1, (f - .15)));
      c.direction = 'ltr'; c.font = '800 ' + s.toFixed(1) + 'px "Baloo Bhaijaan 2",system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = s * .22; c.strokeStyle = '#7a4a00'; c.strokeText(p.text, p.x, p.y); c.fillStyle = p.col || '#ffd23f'; c.fillText(p.text, p.x, p.y);
    } else if(p.kind === 'heart') heart(c, p.x, p.y, p.size * (1 + Math.sin(f * 9) * .08), p.col || '#ff5c86');
    else if(p.kind === 'star') star(c, p.x, p.y, p.size * (1 - f * .5), p.col || '#ffe066');
    else if(p.kind === 'coin'){ circ(c, p.x, p.y, p.size, '#e8a400'); circ(c, p.x, p.y, p.size * .75, '#ffd23f'); }
  }
  c.globalAlpha = 1;
}

/* ======================================================================
   Frame
   ====================================================================== */
let last = performance.now(), hudT = 0, saveT = 0;
function frame(ts){
  const dt = Math.min(.1, Math.max(0, (ts - last) / 1000)); last = ts; now += dt;
  // income
  SAVE.coins += ST.cps * dt; SAVE.fol += ST.fps * dt;
  if(ST.fps > 0 || ST.cps > 0){ statT += dt; if(statT > .5){ statT = 0; refreshStats(); } }
  if(SAVE.help.cam){ autoT += dt; if(autoT > 1.6){ autoT = 0; film(null, true); } }
  filmT = Math.max(0, filmT - dt); recT = Math.max(0, recT - dt); boboSq = Math.max(0, boboSq - dt * 5); flash = Math.max(0, flash - dt * 3);
  topicAnim = Math.max(0, topicAnim - dt * 1.6); propPop = Math.min(1, propPop + dt * 3);
  blinkT -= dt; if(blinkT < 0) blinkT = rand(2.5, 5);
  for(const id in pets){ const p = pets[id]; p.jump = Math.max(0, p.jump - dt * 2.2); p.cd = Math.max(0, p.cd - dt); }
  for(const id in friends){ const p = friends[id]; p.jump = Math.max(0, p.jump - dt * 2.2); p.cd = Math.max(0, p.cd - dt); }
  const tu = pets.turtle; tu.x += tu.dir * dt * 6; if(tu.x > 140) tu.dir = -1; if(tu.x < 96) tu.dir = 1;
  checkMiles(); holdStep();
  // draw
  if(bgDirty) drawBg();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); drawSkyScreen(ctx);
  ctx.setTransform(DPR * view.k, 0, 0, DPR * view.k, DPR * view.ox, DPR * view.oy);
  const c = ctx;
  if(SAVE.help.editor) drawFriend(c, 'editor', friends.editor);
  if(SAVE.pets.parrot) drawPet(c, 'parrot', pets.parrot);
  drawCamera(c);
  if(SAVE.help.cam) drawFriend(c, 'cam', friends.cam);
  drawBobo(c);
  drawProp(c);
  if(SAVE.pets.cat) drawPet(c, 'cat', pets.cat);
  if(SAVE.pets.dog) drawPet(c, 'dog', pets.dog);
  if(SAVE.pets.turtle) drawPet(c, 'turtle', pets.turtle);
  if(flash > 0){ c.globalAlpha = flash * .35; circ(c, CAMPOS.x + 20, CAMPOS.y - 6, 26, '#fff'); c.globalAlpha = 1; }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawParts(ctx, dt);
  hudT += dt; if(hudT > .1){ hudT = 0; hud(); }
  saveT += dt; if(saveT > 5){ saveT = 0; persist(true); }
  requestAnimationFrame(frame);
}
let statT = 0, autoT = 0;

/* ======================================================================
   Tapping
   ====================================================================== */
let tapTimes = [];
function film(ev, auto){
  const s = ST, mult = auto ? .5 : 1;
  const coins = s.tap * mult, fol = s.tapFol * mult, likes = Math.max(1, Math.round(fol * rand(2, 5)));
  SAVE.coins += coins; SAVE.fol += fol; SAVE.likes += likes; SAVE.videos += auto ? 0 : 1;
  filmT = .35; recT = 1.4; boboSq = 1; flash = auto ? .5 : 1; propStep += auto ? 0 : 1;
  const bp = toScreen(BOBO.x, BOBO.y - 40);
  let px = bp.x, py = bp.y;
  if(ev){ px = ev.clientX; py = ev.clientY; }
  addPart({ kind:'txt', text:'+' + fmt(coins), x:px + rand(-8, 8), y:py - 10, vx:0, vy:-70, life:1, t:0, size:auto ? 18 : 26 });
  const hn = auto ? 1 : 2;
  for(let i = 0; i < hn; i++) addPart({ kind:'heart', x:bp.x + rand(-40, 40), y:bp.y + rand(-10, 20), vx:rand(-20, 20), vy:rand(-110, -70), life:1.1, t:0, size:rand(8, 12) });
  if(!auto) flyCoin(px, py);
  if(!auto && SAVE.videos % 50 === 0) worldCoins(2);
  SFX.film(); if(!auto) SAVE.hint = Math.min(99, SAVE.hint + 1);
  if(!auto && SAVE.hint >= 5) $('#hint').hidden = true;
  if(propStep && propStep % 12 === 0 && !auto) sparkle(toScreen(254, 230), 6);
  refreshStats(); persist();
}
function sparkle(p, n, col){ for(let i = 0; i < n; i++){ const a = Math.random() * Math.PI * 2, v = rand(60, 160); addPart({ kind:'star', x:p.x, y:p.y, vx:Math.cos(a) * v, vy:Math.sin(a) * v - 40, g:160, life:rand(.6, 1), t:0, size:rand(5, 9), col:col || (i % 2 ? '#ffe066' : '#fff') }); } }

canvas.addEventListener('pointerdown', e => {
  if(!$('#overlay').hidden) return;
  AU.ac();
  const nowMs = performance.now(); tapTimes = tapTimes.filter(t => nowMs - t < 1000); if(tapTimes.length >= 15) return; tapTimes.push(nowMs);
  const v = toScene(e.clientX, e.clientY);
  for(const id in pets){ if(!SAVE.pets[id]) continue; const p = pets[id]; if(Math.hypot(v.x - p.x, v.y - (p.y - 4)) < p.r + 8){ tapPet(id, p, e); return; } }
  for(const id in friends){ if(!SAVE.help[id]) continue; const p = friends[id]; if(Math.hypot(v.x - p.x, v.y - p.y) < p.r + 6){ tapFriend(id, p, e); return; } }
  film(e);
  // hold a finger on the scene: Bobo keeps filming by himself; let go and he goes on ~2.5 s more, then stops
  hold.on = true; hold.id = e.pointerId; hold.x = e.clientX; hold.y = e.clientY; hold.since = nowMs; hold.until = 0; hold.next = nowMs + 400;
});
const hold = { on:false, id:null, x:0, y:0, since:0, until:0, next:0 };
const HOLD_RATE = 160;   // ms between taps while holding (~6 a second)
function holdUp(e){ if(!hold.on || (e && e.pointerId !== hold.id)) return; hold.on = false; hold.until = performance.now() + 2500; }
canvas.addEventListener('pointermove', e => { if(hold.on && e.pointerId === hold.id){ hold.x = e.clientX; hold.y = e.clientY; } });
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => canvas.addEventListener(t, holdUp));
addEventListener('blur', () => { hold.on = false; hold.until = 0; });
function holdStep(){
  const now = performance.now();
  if(!hold.on && now > hold.until) return;
  if(!$('#overlay').hidden){ hold.on = false; hold.until = 0; return; }
  if(now < hold.next) return;
  hold.next = now + HOLD_RATE;
  film({ clientX:hold.x + rand(-6, 6), clientY:hold.y + rand(-6, 6) });
}
function tapPet(id, p, e){
  if(p.jump > 0) return;
  p.jump = 1; SFX[id](); SAVE.likes += 3;
  const sp = toScreen(p.x, p.y - 20);
  for(let i = 0; i < 3; i++) addPart({ kind:'heart', x:sp.x + rand(-12, 12), y:sp.y, vx:rand(-30, 30), vy:rand(-120, -80), life:1, t:0, size:rand(8, 12) });
  if(p.cd <= 0){ p.cd = 4; const bonus = ST.tap * 3; SAVE.coins += bonus; addPart({ kind:'txt', text:'+' + fmt(bonus), x:sp.x, y:sp.y - 16, vx:0, vy:-60, life:1, t:0, size:22 }); flyCoin(e.clientX, e.clientY); persist(); }
}
function tapFriend(id, p, e){
  if(p.jump > 0) return;
  p.jump = 1; SFX.friend();
  const sp = toScreen(p.x, p.y - 24); sparkle(sp, 5);
}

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
    if(nx){ const prev = SAVE.ms ? MILES[SAVE.ms - 1].at : 0; hBar.style.width = clamp((SAVE.fol - prev) / (nx.at - prev), 0, 1) * 100 + '%'; hNext.textContent = '🏆 ' + MS_LABEL[SAVE.ms]; }
    else { hBar.style.width = '100%'; hNext.textContent = '🏆 ✓'; }
  }
  navDots();
  if(tab !== 'studio' && tab !== 'trophies' && tab !== 'gift') refreshBuyButtons();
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
  else { panel.hidden = false; panel.style.animation = 'none'; void panel.offsetWidth; panel.style.animation = ''; renderPanel(); }
  if(id === 'topics'){ SAVE.seenTopics = TOPICS.filter(t => SAVE.fol >= t.need).map(t => t.id); dotKey = ''; persist(); }
  layout();
  try{ if(window.BoboBack) BoboBack.refresh(); }catch(e){}
}
$('#pClose').addEventListener('click', () => { SFX.tap(); open('studio'); });

/* ---------- panel lists ---------- */
const fx = {
  tap:v => L('🪙 ×' + v + ' لكل كبسة', '🪙 ×' + v + ' per tap', 'Dokunuş başına 🪙 ×' + v),
  fol:v => L('👥 ×' + v + ' لكل فيديو', '👥 ×' + v + ' per video', 'Video başına 👥 ×' + v),
  fps:v => (v = v < 10 ? String(v) : fmt(v), L('+' + v + ' 👥 بالثانية', '+' + v + ' 👥 every second', 'Saniyede +' + v + ' 👥')),
  cps:v => L('🪙 ×' + v + ' بالثانية', '🪙 ×' + v + ' every second', 'Saniyede 🪙 ×' + v),
  home:v => L('🪙 و👥 ×' + v + ' بالثانية', '🪙 and 👥 ×' + v + ' every second', 'Saniyede 🪙 ve 👥 ×' + v),
  pet:v => L('+' + Math.round(v * 100) + '% 🪙 · اكبس عليه!', '+' + Math.round(v * 100) + '% 🪙 · tap it!', '+%' + Math.round(v * 100) + ' 🪙 · dokun!'),
  auto:() => L('بيصوّر مع بوبو لحالو 🎬', 'films with Bobo by itself 🎬', 'Bobo ile kendi kendine çeker 🎬')
};
/* one list per tab: { key, e, name, desc, cost, state: own|buy|lock|sel|pick, act } */
function chain(list, lv, key, descOf){
  return list.map((x, i) => ({ key:key + ':' + x.id, e:x.e, name:T3(x.n), desc:descOf(x, i), cost:x.c,
    state:i < lv ? 'past' : i === lv ? 'own' : i === lv + 1 ? 'buy' : 'lock', act:() => { SAVE[key] = i; } }));
}
function itemsOf(t){
  const out = [];
  if(t === 'camera'){
    chain(CAMS, SAVE.cam, 'cam', x => x.c ? fx.tap(x.tap) + ' · ' + fx.fol(x.fol) : L('بتبلّش فيه', 'where it all starts', 'her şey burada başlar')).forEach(i => out.push(i));
    out.push({ sec:L('الطاولة 🪑', 'The desk 🪑', 'Masa 🪑') });
    GEAR.forEach(g => out.push({ key:'gear:' + g.id, e:g.e, name:T3(g.n), cost:g.c,
      desc:g.id === 'desk' ? fx.fps(g.fps) : g.id === 'pc' ? fx.fps(g.fps) + ' · ' + fx.cps(g.cps) : fx.tap(g.tap) + ' · ' + fx.fol(g.fol),
      state:SAVE.gear[g.id] ? 'own' : g.need && !SAVE.gear[g.need] ? 'lock' : 'buy', act:() => { SAVE.gear[g.id] = 1; } }));
  } else if(t === 'home'){
    chain(HOMES, SAVE.home, 'home', x => fx.home(x.m)).forEach(i => out.push(i));
  } else if(t === 'rides'){
    chain(RIDES, SAVE.ride, 'ride', x => x.fps ? fx.fps(x.fps) : L('رجليك الحلوين 👣', 'on your own two feet 👣', 'kendi ayaklarınla 👣')).forEach(i => out.push(i));
  } else if(t === 'pets'){
    PETS.forEach(p => out.push({ key:'pet:' + p.id, e:p.e, name:T3(p.n), desc:fx.pet(p.b), cost:p.c, state:SAVE.pets[p.id] ? 'own' : 'buy', act:() => { SAVE.pets[p.id] = 1; } }));
    out.push({ sec:L('أصحاب بيساعدوا 🤝', 'Helper friends 🤝', 'Yardımcı arkadaşlar 🤝') });
    HELP.forEach(h => out.push({ key:'help:' + h.id, e:h.e, name:T3(h.n), desc:h.auto ? fx.auto() : fx.cps(h.cps) + ' · ' + fx.fps(h.fps), cost:h.c,
      state:SAVE.help[h.id] ? 'own' : 'buy', act:() => { SAVE.help[h.id] = 1; } }));
  } else if(t === 'topics'){
    TOPICS.forEach(x => out.push({ key:'topic:' + x.id, e:x.e, name:T3(x.n), desc:T3(x.d), cost:0, need:x.need,
      state:SAVE.topic === x.id ? 'sel' : SAVE.fol >= x.need ? 'pick' : 'lock', act:() => pickTopic(x.id) }));
  }
  return out;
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
  if(tab === 'trophies') return renderTrophies(box);
  if(tab === 'gift') return renderGift(box);
  if(tab === 'pets' || tab === 'camera' || tab === 'home' || tab === 'rides' || tab === 'topics'){
    for(const it of itemsOf(tab)){
      if(it.sec){ const s = document.createElement('div'); s.className = 'sec'; s.textContent = it.sec; box.appendChild(s); continue; }
      const d = document.createElement('div');
      d.className = 'it' + (it.state === 'own' || it.state === 'sel' ? ' own' : it.state === 'lock' ? ' lock' : '');
      d.innerHTML = `<div class="ic">${it.e}</div><div class="tx"><b></b><small></small></div>${btnHtml(it)}`;
      d.querySelector('b').textContent = it.name; d.querySelector('small').textContent = it.desc;
      const btn = d.querySelector('button[data-k]'); if(btn) btn.addEventListener('click', () => buy(it, d, btn));
      box.appendChild(d);
    }
  }
  box.scrollTop = sc;
}
function refreshBuyButtons(){ $('#plist').querySelectorAll('button[data-c]').forEach(b => b.classList.toggle('cant', SAVE.coins < +b.dataset.c)); }
function buy(it, row, btn){
  AU.ac();
  if(it.state === 'pick'){ it.act(); renderPanel(); return; }
  if(SAVE.coins < it.cost){ SFX.nope(); toast(L('بدّك كمان', 'You need', 'Daha lazım:') + ' ' + fmt(it.cost - SAVE.coins) + ' 🪙', 1800); row.classList.remove('pop'); void row.offsetWidth; row.classList.add('pop'); return; }
  SAVE.coins -= it.cost; it.act(); refreshStats(); bgDirty = true; persist(true);
  SFX.buy();
  const r = btn.getBoundingClientRect(); sparkleAt(r.left + r.width / 2, r.top + r.height / 2, 8);
  sparkle(toScreen(200, 200), 10);
  boboSq = 1; topicAnim = 1;
  toast('✨ ' + it.name + ' ✨', 1600);
  renderPanel(); lastHud = ''; dotKey = '';
}
function sparkleAt(x, y, n){ sparkle({ x, y }, n); }
function pickTopic(id){
  if(SAVE.topic === id) return;
  SAVE.topic = id; refreshStats(); persist(true);
  propPop = 0; propStep = 0; topicAnim = 1; boboSq = 1; SFX.topic();
  sparkle(toScreen(254, 236), 12); sparkle(toScreen(BOBO.x, BOBO.y - 30), 8);
  const t = topic(); toast(t.e + ' ' + L('فيديو ', '', '') + T3(t.n) + L('!', ' video!', ' videosu!'), 1800);
}

/* ---------- trophies ---------- */
function renderTrophies(box){
  const nx = MILES[SAVE.ms];
  const st = document.createElement('div'); st.className = 'stats';
  st.innerHTML = `<span class="tag" style="--rc:#ffe9b0">👥 ${fmt(SAVE.fol)}</span><span class="tag" style="--rc:#ffd6e2">❤️ ${fmt(SAVE.likes)}</span><span class="tag" style="--rc:#cfe9ff">🎬 ${fmt(SAVE.videos)}</span>`;
  box.appendChild(st);
  if(nx){ const p = document.createElement('div'); p.className = 'sec'; p.style.textAlign = 'center'; p.textContent = L('الكأس الجاية عند ', 'Next trophy at ', 'Sonraki kupa: ') + '👥 ' + MS_LABEL[SAVE.ms]; box.appendChild(p); }
  const g = document.createElement('div'); g.className = 'trophies';
  MILES.forEach((m, i) => {
    const d = document.createElement('div'); d.className = 'tro' + (i < SAVE.ms ? '' : ' lock');
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 144; const c = cv.getContext('2d'); c.scale(2, 2); drawTrophy(c, 32, 40, 58, m, MS_LABEL[i]);
    d.appendChild(cv);
    const b = document.createElement('b'); b.textContent = T3(m.n); d.appendChild(b);
    const s = document.createElement('small'); s.textContent = (i < SAVE.ms ? '✓ ' : '🔒 ') + '👥 ' + MS_LABEL[i]; d.appendChild(s);
    g.appendChild(d);
  });
  box.appendChild(g);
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
  const amt = giftAmount(); SAVE.gift = today(); SAVE.coins += amt; persist(true); worldCoins(5);
  bx.classList.remove('ready'); bx.classList.add('open'); bx.textContent = '✨';
  const r = bx.getBoundingClientRect(); sparkleAt(r.left + r.width / 2, r.top + r.height / 2, 14); coinBurst(r.left + r.width / 2, r.top + r.height / 2, 8);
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
function checkMiles(){
  if(celebrating || SAVE.ms >= MILES.length || SAVE.fol < MILES[SAVE.ms].at) return;
  celebrating = true;
  const i = SAVE.ms, m = MILES[i];
  showCard(() => {
    SFX.star();
    card.innerHTML = `<canvas class="tr" width="240" height="270"></canvas><h2></h2><p></p><div class="row"><span class="tag" style="--rc:#ffe27a">+${fmt(m.r)} 🪙</span></div><button class="big-btn" id="cOk"></button>`;
    const c = card.querySelector('canvas').getContext('2d'); c.scale(2, 2); drawTrophy(c, 60, 72, 108, m, MS_LABEL[i]);
    card.querySelector('h2').textContent = '👥 ' + MS_LABEL[i] + ' ' + L('متابع!', 'followers!', 'takipçi!');
    card.querySelector('p').textContent = L('برافو بوبو! ربحت ', 'Well done, Bobo! You won the ', 'Bravo Bobo! Kazandın: ') + T3(m.n) + ' 🏆';
    const ok = card.querySelector('#cOk'); ok.textContent = L('يا سلام! ✨', 'Yay! ✨', 'Yaşasın! ✨');
    const r = card.getBoundingClientRect(); sparkleAt(r.left + r.width / 2, r.top + 80, 18);
    ok.addEventListener('click', () => {
      SAVE.ms = i + 1; SAVE.coins += m.r; worldCoins(8); persist(true); bgDirty = true; lastHud = '';
      const b = ok.getBoundingClientRect(); coinBurst(b.left + b.width / 2, b.top, 10);
      celebrating = false; closeCard(); if(tab === 'trophies') renderPanel();
    });
  });
}
function offlineCheck(){
  const away = (Date.now() - SAVE.t) / 1000;
  SAVE.t = Date.now();
  if(!(away > 60)) return;
  const sec = Math.min(OFFLINE_MAX, away), s = stats();
  const coins = s.cps * sec, fol = s.fps * sec;
  if(coins < 1 && fol < 1) return;
  showCard(() => {
    SFX.whoosh();
    const h = Math.floor(sec / 3600), mnt = Math.floor(sec % 3600 / 60);
    const dur = (h ? h + L(' ساعة ', 'h ', ' sa ') : '') + mnt + L(' دقيقة', ' min', ' dk');
    card.innerHTML = `<div class="big">🌙</div><h2></h2><p></p><div class="row"><span class="tag" style="--rc:#ffe27a">+${fmt(coins)} 🪙</span>${fol >= 1 ? `<span class="tag" style="--rc:#ffe9b0">+${fmt(fol)} 👥</span>` : ''}</div><button class="big-btn mint" id="cOk"></button>`;
    card.querySelector('h2').textContent = L('أهلا رجعت!', 'Welcome back!', 'Tekrar hoş geldin!');
    card.querySelector('p').textContent = L('بوبو ضلّ يصوّر وإنت مش هون (' + dur + ')', 'Bobo kept filming while you were away (' + dur + ')', 'Sen yokken Bobo çekmeye devam etti (' + dur + ')') + (away > OFFLINE_MAX ? L(' · أكتر شي ساعتين', ' · 2 hours at most', ' · en fazla 2 saat') : '');
    const ok = card.querySelector('#cOk'); ok.textContent = L('اجمع 🪙', 'Collect 🪙', 'Topla 🪙');
    ok.addEventListener('click', () => {
      SAVE.coins += coins; SAVE.fol += fol; refreshStats(); persist(true); lastHud = '';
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
  card.querySelector('p').textContent = L('رح تروح كل العملات والمتابعين والأغراض والكؤوس، وبوبو بيرجع للخيمة.', 'All coins, followers, things and trophies will be gone, and Bobo goes back to the tent.', 'Tüm jetonlar, takipçiler, eşyalar ve kupalar silinecek, Bobo çadıra döner.');
  card.querySelector('#rNo').textContent = L('لا، خلّيها', 'No, keep it', 'Hayır, kalsın');
  card.querySelector('#rYes').textContent = L('إيه، امسح', 'Yes, start over', 'Evet, sil');
  card.querySelector('#rNo').addEventListener('click', closeCard);
  card.querySelector('#rYes').addEventListener('click', () => {
    const cd = SAVE.cd; SAVE = freshSave(); SAVE.cd = cd; SAVE.hint = 5; persist(true);
    refreshStats(); bgDirty = true; lastHud = ''; dotKey = ''; propStep = 0; celebrating = false; queue.length = 0; parts.length = 0;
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
resize();
if(firstRun) SAVE.t = Date.now();
else offlineCheck();
persist(true);
const startTab = QS.get('tab');
open(TAB_IDS.includes(startTab) ? startTab : 'studio');
if(SAVE.hint < 5){ const h = $('#hint'); h.textContent = L('👆 اكبس، أو خلّي إصبعك عالشاشة!', '👆 Tap, or keep your finger down!', '👆 Dokun ya da parmağını basılı tut!'); h.hidden = false; posHint(); }
function posHint(){ const h = $('#hint'); if(h.hidden) return; const p = toScreen(BOBO.x, BOBO.y + 44); h.style.top = p.y + 'px'; }
addEventListener('resize', posHint);
requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });

/* for tests */
window.__tycoon = {
  get tab(){ return tab; }, open, get save(){ return SAVE; }, stats:() => ST, fmt,
  addFollowers(n){ SAVE.fol += n; refreshStats(); }, addCoins(n){ SAVE.coins += n; lastHud = ''; },
  film:() => film(null, false), toScreen
};
