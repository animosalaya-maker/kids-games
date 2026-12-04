/* Bobo Land: coins, wardrobe and daily gift shared by every game (saved on this device only). */
(function(){
'use strict';
const KEY = 'bobo_world';
const SRC = document.currentScript && document.currentScript.src;
const T = window.L || ((a) => a);
const COLORS = {
  purple:{ name:T('بنفسجي','Purple','Mor'), price:0,   color:'#9b6bff', light:'#d2bcff', belly:'#b993ff' },
  pink:  { name:T('زهري','Pink','Pembe'),   price:40,  color:'#ff6fae', light:'#ffc2dd', belly:'#ff9fca' },
  green: { name:T('أخضر','Green','Yeşil'),   price:40,  color:'#35c76f', light:'#b6f2cc', belly:'#6fe39d' },
  orange:{ name:T('برتقالي','Orange','Turuncu'), price:60,  color:'#ff9334', light:'#ffd2a6', belly:'#ffb46b' },
  blue:  { name:T('أزرق','Blue','Mavi'),   price:60,  color:'#3b9cff', light:'#b4dcff', belly:'#6fc0ff' },
  gold:  { name:T('ذهبي','Gold','Altın'),   price:150, color:'#f5b700', light:'#ffe6a3', belly:'#ffd466' }
};
const HATS = { cap:{ e:'🧢', name:T('كاب','Cap','Şapka'), price:30 }, bow:{ e:'🎀', name:T('فيونكة','Bow','Fiyonk'), price:30 }, top:{ e:'🎩', name:T('قبعة','Top hat','Silindir'), price:50 },
  flower:{ e:'🌸', name:T('وردة','Flower','Çiçek'), price:40 }, grad:{ e:'🎓', name:T('تخرّج','Grad cap','Kep'), price:80 }, crown:{ e:'👑', name:T('تاج','Crown','Taç'), price:200 } };
const GLASSES = { round:{ e:'👓', name:T('نضارة','Glasses','Gözlük'), price:30 }, sun:{ e:'🕶️', name:T('نضارة شمس','Sunglasses','Güneş gözlüğü'), price:50 }, goggles:{ e:'🥽', name:T('نضارة سباحة','Goggles','Yüzücü gözlüğü'), price:70 } };

function today(){ const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function blank(){ return { coins:0, owned:['color:purple'], outfit:{ color:'purple', hat:null, glasses:null }, gift:{ last:null, streak:0 }, total:0 }; }
let mem = null;
function load(){
  if(mem) return mem;
  try{ const v = JSON.parse(localStorage.getItem(KEY)); mem = Object.assign(blank(), v || {}); }catch(e){ mem = blank(); }
  if(!mem.outfit) mem.outfit = blank().outfit;
  if(typeof mem.lv !== 'number') mem.lv = levelOf(xpOf(mem)).lv;   /* old saves: start at the level the coins already earned give */
  return mem;
}
function save(){ checkLevel(mem); try{ localStorage.setItem(KEY, JSON.stringify(mem)); }catch(e){} }
/* another tab (or a game page) changed the save: read it again next time */
try{ addEventListener('storage', e => { if(e.key === KEY) mem = null; }); }catch(e){}

/* ---------- account level («المستوى») ----------
   XP = every coin ever earned (total) + 20 XP the first time each day a game page is opened (px).
   Old saves start at the level their total already gives. Level 2 needs 30 XP (a few minutes),
   every next level a bit more (30 + 12·(L−1) + 0.9·(L−1)²), up to level 100. */
const XP_OPEN = 20, MAX_LV = 100;
const needFor = lv => Math.round(30 + 12 * (lv - 1) + 0.9 * (lv - 1) * (lv - 1));
function levelOf(xp){ let lv = 1; xp = Math.max(0, Math.floor(xp)); while(lv < MAX_LV && xp >= needFor(lv)){ xp -= needFor(lv); lv++; } return { lv, xp, need:lv >= MAX_LV ? 0 : needFor(lv) }; }
const xpOf = w => (w.total || 0) + (w.px || 0);
let lastXp = null;
function checkLevel(w){
  if(!w) return;
  const xp = xpOf(w), lv = levelOf(xp).lv;
  if(typeof w.lv !== 'number' || lv < w.lv) w.lv = lv;               /* first time (old save) or a restored code: no party */
  else if(lv > w.lv){ w.lv = lv; setTimeout(() => levelToast(lv), 700); }
  if(lastXp !== xp){ lastXp = xp; setTimeout(() => { try{ window.dispatchEvent(new CustomEvent('bobo-level', { detail:World.level() })); }catch(e){} }, 0); }
}
function levelToast(lv){
  try{
    if(!document.body) return;
    const el = document.createElement('div'); el.id = 'bobo-lvup'; el.setAttribute('role', 'status');
    el.innerHTML = '<span style="font-size:44px;line-height:1">⭐</span><span><b style="display:block;font-size:15px;opacity:.9"></b><b style="display:block;font-size:30px;line-height:1.05"></b></span>';
    const bs = el.querySelectorAll('b'); bs[0].textContent = T('مستوى جديد!', 'Level up!', 'Seviye atladın!'); bs[1].textContent = T('المستوى ', 'Level ', 'Seviye ') + AR(lv);
    el.style.cssText = 'position:fixed;left:50%;top:calc(76px + env(safe-area-inset-top,0px));transform:translateX(-50%) scale(.6);opacity:0;z-index:9500;display:flex;align-items:center;gap:12px;' +
      'background:linear-gradient(135deg,#7b4dff,#4b2bc4);color:#ffe27a;border:3px solid #ffcd4d;font:800 20px "Baloo Bhaijaan 2","Tajawal",system-ui,sans-serif;padding:10px 22px;border-radius:24px;' +
      'box-shadow:0 6px 0 #2f1a85,0 14px 40px rgba(0,0,0,.45);pointer-events:none;transition:opacity .3s,transform .35s cubic-bezier(.3,1.6,.5,1);white-space:nowrap';
    document.body.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.opacity = '1'; el.style.transform = 'translateX(-50%) scale(1)'; }));
    setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateX(-50%) translateY(-16px) scale(.9)'; }, 2800);
    setTimeout(() => el.remove(), 3400);
  }catch(e){}
}

const AR = n => (window.I18N ? I18N.num(n) : String(n).replace(/\d/g, d => d));
function toast(text){
  try{
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = 'position:fixed;left:50%;top:calc(18px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:99;background:#ffcd4d;color:#3a2a00;' +
      'font:800 20px "Baloo Bhaijaan 2","Tajawal",system-ui,sans-serif;padding:8px 18px;border-radius:999px;box-shadow:0 6px 0 #c48f12,0 10px 30px rgba(0,0,0,.4);pointer-events:none;transition:opacity .4s,transform .4s';
    document.body.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateX(-50%) translateY(-20px)'; }, 1800);
    setTimeout(() => el.remove(), 2400);
  }catch(e){}
}

const World = {
  COLORS, HATS, GLASSES, AR,
  get coins(){ return load().coins; },
  get outfit(){ return load().outfit; },
  addCoins(n, why){ const w = load(); w.coins += n; w.total = (w.total || 0) + n; save(); if(why === 'لخزانة بوبو') why = T(why, "for Bobo's wardrobe", 'Bobo\'nun dolabı için'); toast('+' + AR(n) + ' 🪙' + (why ? '  ' + why : '')); return w.coins; },
  owns(id){ return load().owned.includes(id); },
  buy(id, price){ const w = load(); if(w.owned.includes(id)) return true; if(w.coins < price) return false; w.coins -= price; w.owned.push(id); save(); return true; },
  wear(kind, key){ const w = load(); w.outfit[kind] = key; save(); },
  /* "my character" (avatar.js): a versioned plain object kept in the same save, so the save code carries it too */
  get avatar(){ const a = load().avatar; return a && typeof a === 'object' ? JSON.parse(JSON.stringify(a)) : null; },
  setAvatar(a){ const w = load(); w.avatar = Object.assign({}, a, { v:1 }); save(); },
  palette(){ return COLORS[load().outfit.color] || COLORS.purple; },
  giftReady(){ return load().gift.last !== today(); },
  openGift(){
    const w = load(); if(w.gift.last === today()) return 0;
    const y = new Date(); y.setDate(y.getDate() - 1);
    const yk = y.getFullYear() + '-' + (y.getMonth() + 1) + '-' + y.getDate();
    w.gift.streak = w.gift.last === yk ? Math.min(7, w.gift.streak + 1) : 1;
    w.gift.last = today();
    const amount = 10 + w.gift.streak * 5 + Math.floor(Math.random() * 6);
    w.coins += amount; w.total = (w.total || 0) + amount; save();
    return amount;
  },
  get streak(){ return load().gift.streak || 0; },
  /* play statistics for the sticker album */
  track(kind, id, score){ const w = load(); w.stats = w.stats || { plays:0, games:{}, wins:0 }; w.stats.plays++; w.stats.games[id] = (w.stats.games[id] || 0) + 1; if(kind === 'win') w.stats.wins++; save(); },
  get stats(){ const w = load(); return w.stats || { plays:0, games:{}, wins:0 }; },
  get total(){ return load().total || 0; },
  get owned(){ return load().owned.slice(); },
  /* account level: { lv, xp (inside this level), need (XP for the next level, 0 at the top), pct, total XP } */
  level(){ const t = xpOf(load()), r = levelOf(t); return { lv:r.lv, xp:r.xp, need:r.need, pct:r.need ? Math.floor(r.xp * 100 / r.need) : 100, total:t }; },
  levelFor(xp){ return levelOf(xp); },
  XP_OPEN, MAX_LV,
  /* read the save from storage again (e.g. the home page coming back from the browser cache) */
  reload(){ mem = null; },
  /* the save code also carries the friends identity (bobo_fr_secret), so friends move to the new phone too */
  exportCode(){ const w = Object.assign({}, load()); try{ const s = localStorage.getItem('bobo_fr_secret'); if(s) w.fr = s; }catch(e){} return 'BOBO-' + btoa(unescape(encodeURIComponent(JSON.stringify(w)))).replace(/=+$/, ''); },
  importCode(code){
    try{
      const raw = String(code).trim().replace(/^BOBO-/, '').replace(/\s+/g, '');
      const data = JSON.parse(decodeURIComponent(escape(atob(raw))));
      if(typeof data !== 'object' || typeof data.coins !== 'number' || !Array.isArray(data.owned)) return false;
      if(typeof data.fr === 'string' && /^[A-Za-z0-9_-]{43,128}$/.test(data.fr)){ try{ localStorage.setItem('bobo_fr_secret', data.fr); localStorage.removeItem('bobo_fr_code'); }catch(e){} }
      delete data.fr; delete data.lv;
      mem = Object.assign(blank(), data); save(); return true;
    }catch(e){ return false; }
  },
  /* draws the hat and glasses on top of a Bobo drawn at (x,y) with radius r */
  drawOutfit(c, x, y, r, outfit){
    const o = outfit || load().outfit, F = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
    if(o.glasses && GLASSES[o.glasses]){ c.font = Math.round(r * 0.95) + 'px ' + F; c.fillText(GLASSES[o.glasses].e, x, y - r * 0.2); }
    if(o.hat && HATS[o.hat]){ c.font = Math.round(r * (HATS[o.hat].face ? 1.0 : 0.95)) + 'px ' + F; c.fillText(HATS[o.hat].e, x, y - r * 0.95); }
    c.restore();
  }
};
window.World = World;

/* +20 XP the first time each day a game page is opened (keyed by the page's folder, e.g. "town/") */
(function(){
  let base = '';
  try{ base = new URL('.', SRC || location.href).pathname; }catch(e){ return; }
  const path = location.pathname;
  if(!path.startsWith(base)) return;
  const key = path.slice(base.length).replace(/[^/]*$/, '');
  if(!key || /^(friends|admin|shop|store|supabase|scripts)\//.test(key)) return;
  const w = load(), d = today();
  if(!w.vis || w.vis.d !== d) w.vis = { d, p:[] };
  if(w.vis.p.includes(key)) return;
  w.vis.p.push(key); w.px = (w.px || 0) + XP_OPEN; save();
  setTimeout(() => toast('+' + AR(XP_OPEN) + ' ⭐ ' + T('للمستوى', 'level points', 'seviye puanı')), 1500);
})();
})();

/* Graphics level for the 3D games (window.BoboGfx). Weak phones (2 GB of memory or less, an entry-level GPU, or software
   WebGL) start with fewer pixels and cheaper shadows; every game's own auto-quality step-down still runs on top of this.
   BoboGfx.dpr(max) → starting pixel ratio (never above 1.5; 1 on weak phones); BoboGfx.shadow(size) → shadow map size
   (512 on weak phones); BoboGfx.weak() → true on weak phones. Pass the game's THREE.WebGLRenderer as the last argument:
   the GPU name is read once from its context (a throw-away context is made only when none is given). */
(function(){
'use strict';
const WEAK_GPU = /SwiftShader|llvmpipe|softpipe|Mali-(4\d\d|T[678]\d\d|G31|G51|G52)\b|Adreno \(TM\) (3\d\d|4\d\d|50\d|51\d|60\d|61[023])\b|PowerVR (SGX|Rogue GE)|IMG BXE/i;
let weak = null, gpu = '';
function isWeak(renderer){
  if(weak !== null) return weak;
  let q = '';
  try{ q = new URLSearchParams(location.search).get('gfx') || ''; }catch(e){}
  if(q === 'hi' || q === 'lo'){ weak = q === 'lo'; return weak; }
  try{
    const own = !(renderer && renderer.getContext);
    const gl = own ? document.createElement('canvas').getContext('webgl') : renderer.getContext();
    if(gl){
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
      const lose = own && gl.getExtension('WEBGL_lose_context'); if(lose) lose.loseContext();
    }
  }catch(e){}
  weak = (navigator.deviceMemory || 4) <= 2 || WEAK_GPU.test(gpu);
  return weak;
}
window.BoboGfx = {
  weak: isWeak,
  dpr(max, renderer){ const d = Math.min(window.devicePixelRatio || 1, Math.min(max || 1.5, 1.5)); return isWeak(renderer) ? Math.min(d, 1) : d; },
  shadow(size, renderer){ return isWeak(renderer) ? Math.min(size, 512) : size; },
  get gpu(){ isWeak(); return gpu; }
};
})();
