/* «حلويات بوبو» (Bobo Sweets) — a match-3 puzzle for kids (2D canvas board, no build step).
   Swap two neighbouring sweets to line up 3 or more of the same kind. 4 in a line make an arrow blaster, an L or T makes a bomb,
   5 in a line make the gold star; specials can be swapped together for bigger blasts.
   60 levels on a winding map (../match/levels.js). Goals: score, collect sweets, break ice, bring acorns down, crack cookie crates.
   1–3 stars per level, a hint after 5 s, an automatic shuffle when no move is left.
   Helpers (hammer, shuffle, +5 moves, row clear) are earned only by playing: level rewards and a daily gift. No buying, no lives, no waiting.
   Progress is saved on this phone; a few Bobo Land coins per win (capped per day, like the other games).
   No music (owner rule): short sound effects only. */
import { Board } from './engine.js';
import { LEVELS } from './levels.js';
import { sprite, boosterIcon, PAL, GOLD, NAMES } from './art.js';
import { makeAudio } from './audio.js';

const $ = s => document.querySelector(s);
{ const md = document.querySelector('meta[name="description"]'), dl = window.I18N && md && md.getAttribute('data-' + I18N.lang); if(dl) md.setAttribute('content', dl); }
const N = n => String(n);
const rawGet = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
const rawSet = (k, v) => { try{ localStorage.setItem(k, v); }catch(e){} };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const QS = new URLSearchParams(location.search);
const SPEED = clamp(+QS.get('fast') || 1, 1, 20);
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const AU = makeAudio(), SFX = AU.SFX;
const GAME_NAME = L('حلويات بوبو', 'Bobo Sweets', 'Bobo Tatlıları');
const BOOSTERS = ['hammer', 'shuffle', 'moves', 'row'];
const BNAME = { hammer:L('المطرقة', 'Hammer', 'Çekiç'), shuffle:L('الخلطة', 'Shuffle', 'Karıştır'), moves:L('+5 حركات', '+5 moves', '+5 hamle'), row:L('مسح صف', 'Row clear', 'Sıra temizle') };
const sweetName = t => { const n = NAMES[t] || NAMES[0]; return L(n[0], n[1], n[2]); };

/* ======================================================================
   Save (this phone)
   ====================================================================== */
const SAVE_KEY = 'match_save', SAVE_V = 1, COIN_CAP = 40;
function freshSave(){ return { v:SAVE_V, stars:[], best:[], bo:{ hammer:1, shuffle:1, moves:1, row:1 }, gift:'', cd:{ d:'', n:0 } }; }
function loadSave(){
  try{
    const v = JSON.parse(rawGet(SAVE_KEY));
    if(v && typeof v === 'object' && v.v === SAVE_V){
      const s = Object.assign(freshSave(), v);
      s.stars = Array.isArray(s.stars) ? s.stars.slice(0, LEVELS.length).map(x => clamp(x | 0, 0, 3)) : [];
      s.best = Array.isArray(s.best) ? s.best.slice(0, LEVELS.length).map(x => clamp(x | 0, 0, 1e7)) : [];
      const bo = s.bo && typeof s.bo === 'object' ? s.bo : {}; s.bo = {}; BOOSTERS.forEach(k => { s.bo[k] = clamp(bo[k] | 0, 0, 99); });
      if(!s.cd || typeof s.cd !== 'object') s.cd = { d:'', n:0 };
      s.gift = typeof s.gift === 'string' ? s.gift : '';
      return s;
    }
  }catch(e){}
  return null;
}
let SAVE = loadSave() || freshSave();
function persist(){ rawSet(SAVE_KEY, JSON.stringify(SAVE)); }
function worldCoins(n){
  if(SAVE.cd.d !== today()) SAVE.cd = { d:today(), n:0 };
  const k = Math.max(0, Math.min(n, COIN_CAP - SAVE.cd.n));
  if(k > 0){ SAVE.cd.n += k; try{ if(window.World) World.addCoins(k, L('لحلويات بوبو', 'for Bobo Sweets', 'Bobo Tatlıları için')); }catch(e){} }
  persist(); return k;
}
const unlocked = () => { let k = 0; while(k < LEVELS.length && SAVE.stars[k] > 0) k++; return Math.min(LEVELS.length - 1, k); };
const totalStars = () => SAVE.stars.reduce((a, b) => a + (b | 0), 0);

/* little pictures for the DOM (goals, map, rewards) */
const ICON = new Map();
function icon(k, t, hp){ const key = k + ':' + t + ':' + (hp || 0); if(!ICON.has(key)) ICON.set(key, sprite(k, t, 96, hp).toDataURL()); return ICON.get(key); }
const BICON = {}; BOOSTERS.forEach(k => { BICON[k] = boosterIcon(k, 96).toDataURL(); });
function goalIcon(g){ return g.k === 'col' ? icon('n', g.t) : g.k === 'ice' ? icon('ice', 1) : g.k === 'ing' ? icon('i', 0) : g.k === 'crate' ? icon('c', 0, 1) : ''; }
const goalPic = g => g.k === 'score' ? '<i class="gi">🏅</i>' : `<img src="${goalIcon(g)}" alt="">`;
function goalText(g, need){
  if(g.k === 'score') return L('اجمع ' + N(need) + ' نقطة', 'Score ' + N(need) + ' points', N(need) + ' puan topla');
  if(g.k === 'col') return L('اجمع ' + N(need) + ' ' + sweetName(g.t), 'Collect ' + N(need) + ' ' + sweetName(g.t) + 's', N(need) + ' ' + sweetName(g.t) + ' topla');
  if(g.k === 'ice') return L('كسّر كل الثلج (' + N(need) + ')', 'Break all the ice (' + N(need) + ')', 'Bütün buzu kır (' + N(need) + ')');
  if(g.k === 'ing') return L('نزّل ' + N(need) + ' بندق لتحت ⬇️', 'Bring ' + N(need) + ' acorns down ⬇️', N(need) + ' palamudu aşağı indir ⬇️');
  return L('كسّر كل صناديق البسكويت (' + N(need) + ')', 'Crack all the cookie crates (' + N(need) + ')', 'Bütün kurabiye kutularını kır (' + N(need) + ')');
}

/* ======================================================================
   Toast, pop words, overlay
   ====================================================================== */
let toastTO = 0;
function toast(s, ms = 1800){ const t = $('#toast'); t.textContent = s; t.hidden = false; t.style.animation = 'none'; void t.offsetWidth; t.style.animation = ''; clearTimeout(toastTO); toastTO = setTimeout(() => { t.hidden = true; }, ms); }
let popTO = 0;
function pop(s){ const p = $('#pop'); p.textContent = s; p.hidden = false; p.classList.remove('go'); void p.offsetWidth; p.classList.add('go'); clearTimeout(popTO); popTO = setTimeout(() => { p.hidden = true; }, 1150); }
const PRAISE = [[L('حلو كتير!', 'Nice!', 'Güzel!')], [L('رائع!', 'Great!', 'Harika!')], [L('ممتاز!', 'Super!', 'Süper!')], [L('خرافي!', 'Fantastic!', 'Muhteşem!')], [L('يا سلام يا بوبو!', 'Bobo-tastic!', 'Bobo-müthiş!')]];
let overlayKind = '';
function openCard(kind, html){ overlayKind = kind; $('#card').innerHTML = html; $('#overlay').hidden = false; if(window.I18N) I18N.apply($('#card')); }
function closeCard(){ overlayKind = ''; $('#overlay').hidden = true; $('#card').innerHTML = ''; }

/* ======================================================================
   Map
   ====================================================================== */
let screen = 'map';
function showMap(){
  screen = 'map'; closeCard(); $('#play').hidden = true; $('#map').hidden = false; aimMode = null; hint = null;
  buildMap(); refreshMapTop();
  if(window.BoboBack) BoboBack.refresh();
}
function refreshMapTop(){
  $('#mTitle').textContent = GAME_NAME + ' 🍓';
  $('#mStars').textContent = '⭐ ' + N(totalStars()) + '/' + N(LEVELS.length * 3);
  $('#mSnd').textContent = AU.muted ? '🔇' : '🔊';
  $('#mGift').innerHTML = '🎁' + (SAVE.gift !== today() ? '<span class="dot"></span>' : '');
  $('#mInv').innerHTML = BOOSTERS.map(k => `<span title="${BNAME[k]}"><img src="${BICON[k]}" alt="">×${N(SAVE.bo[k])}</span>`).join('');
}
function buildMap(){
  const box = $('#mapIn'), sc = $('#mapScroll');
  const w = Math.min(480, sc.clientWidth || innerWidth), gap = 104, pad = 90, n = LEVELS.length;
  const H = pad * 2 + (n - 1) * gap;
  box.style.width = w + 'px'; box.style.height = H + 'px';
  const pts = LEVELS.map((_, k) => [w / 2 + Math.sin(k * .8) * w * .3, H - pad - k * gap]);
  let d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
  for(let k = 1; k < n; k++){ const [x0, y0] = pts[k - 1], [x1, y1] = pts[k]; const my = (y0 + y1) / 2; d += ` C${x0.toFixed(1)} ${my.toFixed(1)} ${x1.toFixed(1)} ${my.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`; }
  const cur = unlocked();
  let html = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" aria-hidden="true"><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="26" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#f7a9c8" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 16"/></svg>`;
  for(let k = 2; k < n; k += 4){
    const [x, y] = pts[k], side = x > w / 2 ? -1 : 1, dx = clamp(x + side * w * .32, 40, w - 40);
    const kind = (k >> 2) % 7 === 6 ? icon('i', 0) : icon('n', (k >> 2) % 6);
    html += `<img class="deco" src="${kind}" alt="" style="left:${dx.toFixed(0)}px;top:${(y + 20).toFixed(0)}px;animation-delay:${(k % 5) * .4}s">`;
  }
  pts.forEach(([x, y], k) => {
    const st = SAVE.stars[k] | 0, cls = k > cur ? 'lock' : k === cur ? 'cur' : '';
    const stars = k <= cur && (st || k < cur) ? `<span class="st">${[0, 1, 2].map(j => `<i class="${j < st ? 'on' : ''}">⭐</i>`).join('')}</span>` : '';
    html += `<button class="node ${cls}" data-k="${k}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px" aria-label="${L('المرحلة', 'Level', 'Bölüm')} ${k + 1}">${k > cur ? '🔒' : N(k + 1)}${stars}</button>`;
  });
  box.innerHTML = html;
  box.querySelectorAll('.node').forEach(b => b.addEventListener('click', () => {
    AU.ac(); const k = +b.dataset.k;
    if(k > unlocked()){ SFX.nope(); toast(L('خلّص المرحلة اللي قبلها لتفتح هي 🔒', 'Finish the level before to open this one 🔒', 'Bunu açmak için önceki bölümü bitir 🔒')); return; }
    SFX.tap(); showIntro(k);
  }));
  requestAnimationFrame(() => { sc.scrollTop = clamp(pts[cur][1] - sc.clientHeight * .55, 0, H); });
}
$('#mSnd').addEventListener('click', () => { AU.setMuted(!AU.muted); AU.ac(); SFX.tap(); refreshMapTop(); });
$('#mGift').addEventListener('click', () => { AU.ac(); SFX.tap(); giftCard(); });
function giftCard(){
  if(SAVE.gift === today()){
    openCard('gift', `<img class="hero" src="${BICON.moves}" alt=""><h2>${L('أخدت هدية اليوم', 'You got today\'s gift', 'Bugünün hediyesini aldın')}</h2><p>${L('ارجع بكرا لتاخد مساعد جديد 🍓', 'Come back tomorrow for a new helper 🍓', 'Yeni bir yardımcı için yarın gel 🍓')}</p><button class="big-btn" id="gOk">${L('تمام', 'OK', 'Tamam')}</button>`);
    $('#gOk').onclick = () => { SFX.tap(); closeCard(); };
    return;
  }
  const d = new Date(), k = BOOSTERS[(d.getDate() + d.getMonth()) % 4];
  SAVE.gift = today(); SAVE.bo[k] = Math.min(99, SAVE.bo[k] + 1); persist(); SFX.booster();
  openCard('gift', `<img class="hero logo" src="${BICON[k]}" alt=""><h2>${L('هدية اليوم!', 'Today\'s gift!', 'Günün hediyesi!')}</h2><p>${L('أخدت', 'You got', 'Kazandın:')} <b>${BNAME[k]}</b> ×1</p><button class="big-btn" id="gOk">${L('يا سلام!', 'Yay!', 'Yaşasın!')}</button>`);
  $('#gOk').onclick = () => { SFX.tap(); closeCard(); refreshMapTop(); };
}
function goalsNeed(lv){
  const rows = lv.rows.join('');
  return lv.goals.map(g => g.k === 'ice' ? [...rows].filter(c => c === '1' || c === '2').length : g.k === 'crate' ? [...rows].filter(c => c === 'c' || c === 'C').length : g.k === 'ing' ? lv.ing : g.n);
}
function showIntro(k){
  const lv = LEVELS[k], need = goalsNeed(lv), st = SAVE.stars[k] | 0;
  openCard('intro', `<h2>${L('المرحلة', 'Level', 'Bölüm')} ${N(k + 1)}</h2>
    <div class="glist">${lv.goals.map((g, j) => `<div class="gl">${goalPic(g)}<span>${goalText(g, need[j])}</span></div>`).join('')}</div>
    <div class="row"><span class="tag" style="--rc:#ffe2ee">👣 ${N(lv.moves)} ${L('حركة', 'moves', 'hamle')}</span>${st ? `<span class="tag">${'⭐'.repeat(st)}</span>` : ''}</div>
    <button class="big-btn pink" id="iGo">${L('العب ▶', 'Play ▶', 'Oyna ▶')}</button>
    <button class="ghost-btn" id="iBack">${L('رجوع', 'Back', 'Geri')}</button>`);
  $('#iGo').onclick = () => { SFX.tap(); startLevel(k); };
  $('#iBack').onclick = () => { SFX.tap(); closeCard(); };
}

/* ======================================================================
   Play screen: canvas, layout, sprites
   ====================================================================== */
const canvas = $('#cv'), ctx = canvas.getContext('2d');
let W = innerWidth, H = innerHeight, DPR = 1, cs = 40, bx = 0, by = 0;
let SPR = new Map(), staticLayer = null;
const spr = (k, t, hp) => { const key = k + t + ':' + (hp || 0); let c = SPR.get(key); if(!c){ c = sprite(k, t, cs * DPR, hp); SPR.set(key, c); } return c; };
function layout(){
  W = innerWidth; H = innerHeight; DPR = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  const hb = $('#hud').getBoundingClientRect(), bb = $('#boost').getBoundingClientRect();
  const top = hb.bottom + 10, bottom = (bb.top || H) - 10;
  cs = Math.max(20, Math.floor(Math.min((W - 20) / 8, (bottom - top) / 8)));
  bx = Math.round((W - cs * 8) / 2); by = Math.round(top + Math.max(0, (bottom - top - cs * 8) * .38));
  SPR = new Map(); buildStatic();
}
addEventListener('resize', () => { if(screen === 'play') layout(); });
addEventListener('orientationchange', () => setTimeout(() => { if(screen === 'play') layout(); }, 150));
const M = 12;   /* margin around the board in the static layer */
function buildStatic(){
  if(!board) return;
  const cv = document.createElement('canvas'); cv.width = Math.round((cs * 8 + M * 2) * DPR); cv.height = cv.width;
  const x = cv.getContext('2d'); x.scale(DPR, DPR); x.translate(M, M);
  const each = (pad, r, fill) => { x.fillStyle = fill; x.beginPath(); for(let i = 0; i < 64; i++){ if(!board.valid[i]) continue; const c = i & 7, rr = i >> 3; x.roundRect(c * cs - pad, rr * cs - pad, cs + pad * 2, cs + pad * 2, r); } x.fill(); };
  x.save(); x.shadowColor = 'rgba(74,35,64,.25)'; x.shadowBlur = 14; x.shadowOffsetY = 5; each(8, 8, '#ffffff'); x.restore();   /* ONE colour border */
  each(3, 3, '#f0b7cf');
  for(let i = 0; i < 64; i++){ if(!board.valid[i]) continue; const c = i & 7, r = i >> 3; x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.roundRect(c * cs + 2, r * cs + 2, cs - 4, cs - 4, 8); x.fill(); }
  if(board.ingNeed){
    x.fillStyle = '#fff'; x.strokeStyle = '#c9437a'; x.lineWidth = 2;
    for(let c = 0; c < 8; c++){ const e = board.exit[c]; if(e < 0) continue; const r = e >> 3, cx = c * cs + cs / 2, cy = (r + 1) * cs + 2; x.beginPath(); x.moveTo(cx - 8, cy - 1); x.lineTo(cx + 8, cy - 1); x.lineTo(cx, cy + 8); x.closePath(); x.fill(); x.stroke(); }
  }
  staticLayer = cv;
}

/* ======================================================================
   Level state + piece visuals
   ====================================================================== */
let board = null, lvIdx = 0, busy = false, ended = false, aimMode = null, sel = -1, hint = null, lastAct = 0, clock = 0;
const vis = new Map();          /* piece id → { x, y (cells), vy, tx, ty, k, t, hp, s, tw } */
let dying = [], fx = [], parts = [], texts = [], shake = 0;
const STATS = { made:{ h:0, v:0, b:0, s:0 }, fired:{}, combos:0, boosters:{} };
let timers = [], settleWait = [];
const wait = ms => new Promise(res => timers.push({ t:ms / 1000, res }));
const settle = () => new Promise(res => settleWait.push(res));
function sync(spawned){
  const sp = new Map(), perCol = [0, 0, 0, 0, 0, 0, 0, 0];
  (spawned || []).forEach(s => { sp.set(s.id, s.i); perCol[s.i & 7]++; });
  const seen = new Set();
  for(let i = 0; i < 64; i++){
    const p = board.cells[i]; if(!p) continue; seen.add(p.id);
    const r = i >> 3, c = i & 7; let v = vis.get(p.id);
    if(!v){ v = { id:p.id, x:c, y:sp.has(p.id) ? r - perCol[c] - .6 : r, vy:0, s:sp.has(p.id) ? 1 : .2, tw:null }; vis.set(p.id, v); }
    if(v.k && v.k !== p.k) v.flash = .35;
    v.k = p.k; v.t = p.t; v.hp = p.hp; v.tx = c; v.ty = r;
  }
  for(const id of [...vis.keys()]) if(!seen.has(id)) vis.delete(id);
}
function cellXY(i){ return [bx + ((i & 7) + .5) * cs, by + ((i >> 3) + .5) * cs]; }
function colOf(t){ return t >= 0 && PAL[t] ? PAL[t] : GOLD; }
function burst(i, col, n = 7, spd = 1){
  const [x, y] = cellXY(i);
  for(let k = 0; k < n && parts.length < 240; k++){ const a = Math.random() * Math.PI * 2, s = (60 + Math.random() * 160) * spd; parts.push({ x, y, vx:Math.cos(a) * s, vy:Math.sin(a) * s - 60, life:.5 + Math.random() * .3, max:.8, col, r:2 + Math.random() * 3.5, star:col === '#fff' || col === GOLD.l ? 1 : 0 }); }
}
function sparkle(x, y, n, col){ for(let k = 0; k < n && parts.length < 240; k++){ const a = Math.random() * Math.PI * 2, s = 30 + Math.random() * 120; parts.push({ x, y, vx:Math.cos(a) * s, vy:Math.sin(a) * s, life:.6 + Math.random() * .4, max:1, col:col || '#fff', r:1.5 + Math.random() * 2.5, star:1 }); } }

function startLevel(k, seed){
  closeCard();
  lvIdx = k; const lv = LEVELS[k];
  board = new Board(lv, seed != null ? seed : ((Date.now() ^ (k * 7919)) >>> 0));
  screen = 'play'; $('#map').hidden = true; $('#play').hidden = false;
  busy = false; ended = false; aimMode = null; sel = -1; hint = null; lastAct = clock; dying = []; fx = []; parts = []; texts = []; shake = 0; vis.clear();
  timers = []; settleWait = [];   /* a flow from the game before just stops */
  layout(); buildBoost(); sync();
  for(const v of vis.values()){ v.y -= 9 + (7 - v.ty) * .15 + Math.random() * .3; }   /* the sweets drop in */
  updateHUD(); refreshAim();
  if(window.BoboBack) BoboBack.refresh();
  rememberLast();
}
function rememberLast(){ try{ sessionStorage.setItem('match_lv', String(lvIdx)); }catch(e){} }

/* ======================================================================
   HUD and helpers bar
   ====================================================================== */
let lastGoalHave = [];
function updateHUD(){
  if(!board) return;
  $('#hMoves').textContent = N(board.moves); $('#hMovesBox').classList.toggle('low', board.moves <= 5 && !ended);
  const gs = board.goals(), box = $('#hGoals');
  if(box.children.length !== gs.length){ box.innerHTML = gs.map(g => `<div class="goal">${goalPic(g)}<span></span></div>`).join(''); lastGoalHave = []; }
  gs.forEach((g, j) => {
    const el = box.children[j], left = Math.max(0, g.need - g.have);
    el.querySelector('span').textContent = g.done ? '✓' : g.k === 'score' ? N(g.need) : N(left);
    el.classList.toggle('done', g.done);
    if(lastGoalHave[j] != null && lastGoalHave[j] !== g.have){ el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    lastGoalHave[j] = g.have;
  });
  const lv = LEVELS[lvIdx], s2 = lv.stars[0], s3 = lv.stars[1], top = s3 * 1.08;
  $('#hBar').style.width = Math.min(100, board.score / top * 100).toFixed(1) + '%';
  const b2 = $('#hS2'), b3 = $('#hS3');
  b2.style.left = (s2 / top * 100).toFixed(1) + '%'; b3.style.left = (s3 / top * 100).toFixed(1) + '%';
  b2.classList.toggle('on', board.score >= s2); b3.classList.toggle('on', board.score >= s3);
  $('#hScore').textContent = N(board.score);
}
function buildBoost(){
  $('#boost').innerHTML = BOOSTERS.map(k => `<button class="bst" data-b="${k}" aria-label="${BNAME[k]}"><img src="${BICON[k]}" alt=""><b></b></button>`).join('');
  $('#boost').querySelectorAll('.bst').forEach(b => b.addEventListener('click', () => { AU.ac(); useBooster(b.dataset.b); }));
  refreshBoost();
}
function refreshBoost(){
  $('#boost').querySelectorAll('.bst').forEach(b => { const k = b.dataset.b, n = SAVE.bo[k]; b.querySelector('b').textContent = N(n); b.classList.toggle('zero', !n); b.classList.toggle('on', aimMode === k); });
}
function refreshAim(){
  const a = $('#aim');
  if(!aimMode){ a.hidden = true; return; }
  a.textContent = aimMode === 'hammer' ? L('🔨 اكبس على حبّة لتكسرها', '🔨 Tap a piece to smash it', '🔨 Kırmak için bir parçaya dokun') : L('↔️ اكبس على صف لتمسحه', '↔️ Tap a row to clear it', '↔️ Temizlemek için bir sıraya dokun');
  a.style.top = Math.max(0, by - 44) + 'px'; a.hidden = false;
}
async function useBooster(k){
  if(screen !== 'play' || ended) return;
  if(busy){ return; }
  note();
  if(SAVE.bo[k] <= 0){ SFX.nope(); toast(L('خلصوا! بتربح مساعدين لما تخلّص مراحل، ومن هدية اليوم 🎁', 'None left! Win helpers by finishing levels and from the daily gift 🎁', 'Kalmadı! Bölüm bitirerek ve günlük hediyeden yardımcı kazan 🎁'), 2600); return; }
  if(k === 'hammer' || k === 'row'){ aimMode = aimMode === k ? null : k; SFX.tap(); refreshBoost(); refreshAim(); return; }
  aimMode = null; refreshAim();
  spend(k);
  if(k === 'moves'){ board.moves += 5; SFX.booster(); pop('+5 👣'); updateHUD(); refreshBoost(); return; }
  busy = true; await doShuffle(); busy = false; note();
}
function spend(k){ SAVE.bo[k] = Math.max(0, SAVE.bo[k] - 1); STATS.boosters[k] = (STATS.boosters[k] || 0) + 1; persist(); refreshBoost(); }
async function applyAim(i){
  const k = aimMode; aimMode = null; refreshAim();
  const ev = k === 'hammer' ? board.hammer(i) : board.clearRow(i >> 3);
  if(!ev || (!ev.cleared.length && !ev.crates.length)){ SFX.nope(); refreshBoost(); return; }
  spend(k); SFX.booster();
  busy = true;
  if(k === 'hammer'){ const [x, y] = cellXY(i); fx.push({ k:'ring', x, y, R:.8, col:'#c98a4a', t:0, d:.35 }); shake = Math.max(shake, 5); }
  await showEv(ev); await fall(); await cascade(); await endTurn();
  busy = false;
}
async function doShuffle(){
  const old = new Map(); for(let i = 0; i < 64; i++){ const p = board.cells[i]; if(p) old.set(p.id, i); }
  board.shuffle(); SFX.shuffle();
  sync();
  for(const [id, v] of vis){ const o = old.get(id); if(o == null) continue; const n = board.cells.findIndex(p => p && p.id === id); if(n === o) continue; v.tw = { x0:o & 7, y0:o >> 3, x1:n & 7, y1:n >> 3, t:0, d:.45 }; }
  await settle();
}

/* ======================================================================
   A turn: swap → blasts → falling → cascades
   ====================================================================== */
async function doSwap(a, b){
  if(busy || ended || !board || screen !== 'play') return false;
  if(!board.adj(a, b) || !board.valid[a] || !board.valid[b] || !board.movable(a) || !board.movable(b)) return false;
  busy = true; note(); sel = -1;
  const pa = board.cells[a], pb = board.cells[b], va = vis.get(pa.id), vb = vis.get(pb.id);
  const res = board.play(a, b);
  if(res.ok && !res.combo) sync();
  SFX.swap();
  const tw = (v, from, to) => { if(v) v.tw = { x0:from & 7, y0:from >> 3, x1:to & 7, y1:to >> 3, t:0, d:.16 }; };
  tw(va, a, b); tw(vb, b, a);
  await wait(170);
  if(!res.ok){
    SFX.nope(); tw(va, b, a); tw(vb, a, b); await wait(170); await settle(); busy = false; return false;
  }
  updateHUD();
  if(res.ev){ STATS.combos++; await showEv(res.ev, true); await fall(); }
  await cascade();
  await endTurn();
  busy = false; note();
  return true;
}
async function cascade(){
  let n = 0;
  for(let guard = 0; guard < 50; guard++){
    const ev = board.step(); if(!ev) break;
    n++; await showEv(ev); await fall();
  }
  if(n >= 3) pop(PRAISE[Math.min(PRAISE.length - 1, n - 3)][0]);
  return n;
}
async function fall(){
  const g = board.gravity();
  for(const o of g.out){
    const v = vis.get(o.id); if(v){ vis.delete(o.id); dying.push(Object.assign({}, v, { t:0, d:.6, exit:1 })); }
    const [x, y] = cellXY(o.i); sparkle(x, y + cs * .3, 14, '#ffd36b'); SFX.acorn(); texts.push({ x, y, s:'+500', t:0, d:1, col:'#fff' });
  }
  sync(g.spawned);
  updateHUD();
  await settle();
}
async function showEv(ev, combo){
  let sh = 0, sfxLine = 0, sfxBomb = 0, sfxStar = 0;
  for(const f of ev.fired){
    STATS.fired[f.k] = (STATS.fired[f.k] || 0) + 1;
    const [x, y] = cellXY(f.i), col = f.k === 's' || f.k === 'ss' ? GOLD.b : f.k === 'row' ? '#ff8a1f' : colOf(f.t).b;
    const r = f.i >> 3, c = f.i & 7;
    if(f.k === 'h' || f.k === 'row'){ fx.push({ k:'beam', d:'h', r, col, t:0, dur:.38 }); sfxLine++; sh = Math.max(sh, 3); }
    else if(f.k === 'v'){ fx.push({ k:'beam', d:'v', c, col, t:0, dur:.38 }); sfxLine++; sh = Math.max(sh, 3); }
    else if(f.k === 'hv'){ fx.push({ k:'beam', d:'h', r, col, t:0, dur:.45 }, { k:'beam', d:'v', c, col, t:0, dur:.45 }); sfxLine++; sh = Math.max(sh, 6); }
    else if(f.k === 'big'){ fx.push({ k:'beam', d:'h', r, col, t:0, dur:.5, w:3 }, { k:'beam', d:'v', c, col, t:0, dur:.5, w:3 }); sfxBomb++; sfxLine++; sh = Math.max(sh, 9); }
    else if(f.k === 'b'){ fx.push({ k:'ring', x, y, R:1.7, col, t:0, d:.42 }); sfxBomb++; sh = Math.max(sh, 6); }
    else if(f.k === 'bb'){ fx.push({ k:'ring', x, y, R:2.8, col, t:0, d:.55 }, { k:'ring', x, y, R:1.6, col:'#fff', t:0, d:.4 }); sfxBomb++; sh = Math.max(sh, 11); }
    else if(f.k === 's'){ fx.push({ k:'rays', x, y, to:f.cells.map(cellXY), t:0, d:.5 }); sparkle(x, y, 18, GOLD.l); sfxStar++; sh = Math.max(sh, 5); }
    else if(f.k === 'ss'){ fx.push({ k:'ring', x, y, R:9, col:GOLD.b, t:0, d:.7 }, { k:'rays', x, y, to:f.cells.filter((_, j) => j % 2 === 0).map(cellXY), t:0, d:.6 }); sparkle(x, y, 40, GOLD.l); sfxStar++; sh = Math.max(sh, 14); }
  }
  if(sfxLine) SFX.line(); if(sfxBomb) SFX.bomb(); if(sfxStar) SFX.star();
  if(ev.groups.length) SFX.pop(ev.cascade);
  for(const g of ev.groups){
    let sx = 0, sy = 0; g.cells.forEach(i => { const [x, y] = cellXY(i); sx += x; sy += y; });
    texts.push({ x:sx / g.cells.length, y:sy / g.cells.length, s:'+' + N(g.pts), t:0, d:.9, col:'#fff' });
  }
  for(const cl of ev.cleared){
    const v = vis.get(cl.id); if(v){ vis.delete(cl.id); dying.push(Object.assign({}, v, { t:0, d:.24 })); }
    burst(cl.i, cl.k === 's' ? GOLD.l : '#fff', cl.blast ? 4 : 6);   /* sparkles are white (gold for the star): never confetti of many colours */
  }
  if(ev.ice.length){ SFX.ice(); ev.ice.forEach(e => burst(e.i, '#d9f1ff', 6, 1.2)); }
  if(ev.crates.length){ SFX.crate(); ev.crates.forEach(e => { burst(e.i, '#d99a4c', e.hp ? 4 : 9, 1.1); if(!e.hp){ const v = vis.get(e.id); if(v){ vis.delete(e.id); dying.push(Object.assign({}, v, { t:0, d:.3 })); } } }); }
  for(const c of ev.created){ STATS.made[c.k] = (STATS.made[c.k] || 0) + 1; }
  if(ev.created.length) setTimeout(() => SFX.made(), 120 / SPEED);
  if(ev.fired.some(f => f.k === 'ss')) pop(L('يا سلام! ⭐', 'Wow! ⭐', 'Vay! ⭐'));
  else if(combo && ev.fired.length) pop(PRAISE[Math.min(4, 1 + ev.fired.length)][0]);
  shake = Math.max(shake, sh);
  sync();
  for(const c of ev.created){ const v = vis.get(c.id); if(v){ v.s = .2; v.flash = .4; const [x, y] = cellXY(c.i); sparkle(x, y, 10, c.k === 's' ? GOLD.l : '#fff'); } }
  updateHUD();
  await wait(ev.fired.length ? 300 : 210);
}
async function endTurn(){
  updateHUD();
  if(board.won()) return win();
  if(board.moves <= 0) return lose();
  if(!board.hasMove()){
    toast(L('ما في حركات… خلطة جديدة! 🔀', 'No moves left… shuffling! 🔀', 'Hamle kalmadı… karıştırıyoruz! 🔀'));
    await wait(450); await doShuffle();
  }
}
async function win(){
  ended = true; aimMode = null; refreshAim(); hint = null;
  SFX.win(); pop(L('برافو! 🍓', 'Well done! 🍓', 'Aferin! 🍓'));
  await wait(800);
  /* moves left turn into arrow blasters, then everything special goes off */
  const n = Math.min(board.moves, 15);
  for(let k = 0; k < n; k++){
    const conv = board.bonusConvert(1); board.moves--;
    conv.forEach(c => { const [x, y] = cellXY(c.i); sparkle(x, y, 8, '#fff'); });
    sync(); updateHUD(); SFX.bonus(); await wait(110);
  }
  board.moves = 0; updateHUD();
  for(let k = 0; k < 20; k++){ const ev = board.fireAll(); if(!ev) break; await showEv(ev); await fall(); await cascade(); }
  await wait(300);
  const lv = LEVELS[lvIdx], score = board.score, stars = 1 + (score >= lv.stars[0] ? 1 : 0) + (score >= lv.stars[1] ? 1 : 0);
  const prev = SAVE.stars[lvIdx] | 0, first = !prev;
  SAVE.stars[lvIdx] = Math.max(prev, stars); SAVE.best[lvIdx] = Math.max(SAVE.best[lvIdx] | 0, score);
  const gifts = [];
  if(first && (lvIdx + 1) % 3 === 0) gifts.push(BOOSTERS[((lvIdx + 1) / 3) % 4]);
  if(stars === 3 && prev < 3) gifts.push(BOOSTERS[(lvIdx * 7 + 1) % 4]);
  gifts.forEach(k => { SAVE.bo[k] = Math.min(99, SAVE.bo[k] + 1); });
  persist();
  const coins = worldCoins(first ? 3 + stars * 2 : stars);
  const last = lvIdx === LEVELS.length - 1;
  openCard('win', `<h2>${last ? L('خلّصت كل المراحل! 🏆', 'You finished every level! 🏆', 'Bütün bölümleri bitirdin! 🏆') : L('برافو! خلصت المرحلة ' + N(lvIdx + 1), 'Level ' + N(lvIdx + 1) + ' done!', N(lvIdx + 1) + '. bölüm tamam!')}</h2>
    <div class="stars">${[0, 1, 2].map(j => `<i class="${j < stars ? 'on' : ''}" style="animation-delay:${j * .25}s">⭐</i>`).join('')}</div>
    <div class="row"><span class="tag" style="--rc:#ffe2ee">🏅 ${N(score)}</span>${coins ? `<span class="tag" style="--rc:#ffe27a">+${N(coins)} 🪙</span>` : ''}${gifts.map(k => `<span class="tag" style="--rc:#e3f9ee"><img src="${BICON[k]}" alt="">+1</span>`).join('')}</div>
    ${gifts.length ? `<p>${L('ربحت مساعد جديد!', 'You won a new helper!', 'Yeni bir yardımcı kazandın!')}</p>` : ''}
    ${last ? '' : `<button class="big-btn pink" id="wNext">${L('التالية ▶', 'Next ▶', 'Sonraki ▶')}</button>`}
    <div class="row"><button class="ghost-btn" id="wAgain">🔁 ${L('عيدها', 'Again', 'Tekrar')}</button><button class="ghost-btn" id="wMap">🗺️ ${L('الخريطة', 'Map', 'Harita')}</button></div>`);
  for(let j = 0; j < stars; j++) setTimeout(() => SFX.starOn(j), 300 + j * 250);
  if(coins) setTimeout(() => SFX.coin(), 1100);
  if(!last) $('#wNext').onclick = () => { SFX.tap(); showIntro(lvIdx + 1); };
  $('#wAgain').onclick = () => { SFX.tap(); startLevel(lvIdx); };
  $('#wMap').onclick = () => { SFX.tap(); showMap(); };
}
function lose(){
  ended = true; aimMode = null; refreshAim(); hint = null; SFX.lose();
  const gs = board.goals();
  openCard('lose', `<h2>${L('خلصت الحركات 😮', 'Out of moves 😮', 'Hamleler bitti 😮')}</h2>
    <div class="glist">${gs.map(g => `<div class="gl ${g.done ? 'ok' : ''}">${goalPic(g)}<span>${g.done ? '✓' : ''}</span><b>${N(g.have)}/${N(g.need)}</b></div>`).join('')}</div>
    <p>${L('قرّبت كتير! جرّب كمان، ما في انتظار 💪', 'So close! Try again, no waiting 💪', 'Çok yaklaştın! Tekrar dene, beklemek yok 💪')}</p>
    ${SAVE.bo.moves > 0 ? `<button class="big-btn mint" id="lMore"><img src="${BICON.moves}" alt="" style="width:30px;height:30px;vertical-align:middle"> ${L('كمّل بـ +5 حركات', 'Keep going with +5 moves', '+5 hamleyle devam et')} (${N(SAVE.bo.moves)})</button>` : ''}
    <button class="big-btn pink" id="lAgain">🔁 ${L('حاول كمان', 'Try again', 'Tekrar dene')}</button>
    <button class="ghost-btn" id="lMap">🗺️ ${L('الخريطة', 'Map', 'Harita')}</button>`);
  if($('#lMore')) $('#lMore').onclick = () => { spend('moves'); board.moves += 5; ended = false; closeCard(); SFX.booster(); pop('+5 👣'); updateHUD(); note(); };
  $('#lAgain').onclick = () => { SFX.tap(); startLevel(lvIdx); };
  $('#lMap').onclick = () => { SFX.tap(); showMap(); };
}
function openPause(){
  openCard('pause', `<h2>${L('استراحة ☕', 'Paused ☕', 'Mola ☕')}</h2><p>${L('المرحلة', 'Level', 'Bölüm')} ${N(lvIdx + 1)}</p>
    <button class="big-btn pink" id="pGo">▶ ${L('كمّل', 'Keep playing', 'Devam et')}</button>
    <div class="row"><button class="ghost-btn" id="pAgain">🔁 ${L('من الأول', 'Restart', 'Baştan')}</button><button class="ghost-btn" id="pMap">🗺️ ${L('الخريطة', 'Map', 'Harita')}</button><button class="ghost-btn" id="pSnd">${AU.muted ? '🔇' : '🔊'}</button></div>`);
  $('#pGo').onclick = () => { SFX.tap(); closeCard(); note(); };
  $('#pAgain').onclick = () => { SFX.tap(); startLevel(lvIdx); };
  $('#pMap').onclick = () => { SFX.tap(); showMap(); };
  $('#pSnd').onclick = () => { AU.setMuted(!AU.muted); AU.ac(); SFX.tap(); $('#pSnd').textContent = AU.muted ? '🔇' : '🔊'; };
}
$('#hPause').addEventListener('click', () => { AU.ac(); SFX.tap(); if(!ended) openPause(); });

/* ======================================================================
   Touch: drag a sweet onto its neighbour, or tap one then the other
   ====================================================================== */
let drag = null;
function cellAt(x, y){ const c = Math.floor((x - bx) / cs), r = Math.floor((y - by) / cs); if(c < 0 || c > 7 || r < 0 || r > 7) return -1; const i = r * 8 + c; return board && board.valid[i] ? i : -1; }
function note(){ lastAct = clock; hint = null; }
canvas.addEventListener('pointerdown', e => {
  AU.ac(); if(screen !== 'play' || !board) return;
  note();
  const i = cellAt(e.clientX, e.clientY);
  if(i < 0){ sel = -1; return; }
  if(busy || ended) return;
  if(aimMode){ applyAim(i); return; }
  if(sel >= 0 && sel !== i && board.adj(sel, i)){ const a = sel; sel = -1; doSwap(a, i); return; }
  if(!board.movable(i)){ sel = -1; return; }
  sel = i; drag = { i, x:e.clientX, y:e.clientY }; SFX.tap();
  try{ canvas.setPointerCapture(e.pointerId); }catch(err){}
});
canvas.addEventListener('pointermove', e => {
  if(!drag || busy) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if(Math.max(Math.abs(dx), Math.abs(dy)) < cs * .38) return;
  const i = drag.i, c = i & 7, r = i >> 3; drag = null;
  const j = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? (c < 7 ? i + 1 : -1) : (c > 0 ? i - 1 : -1)) : (dy > 0 ? (r < 7 ? i + 8 : -1) : (r > 0 ? i - 8 : -1));
  if(j >= 0){ sel = -1; doSwap(i, j); }
});
const endDrag = () => { drag = null; };
canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);

/* ======================================================================
   The frame loop
   ====================================================================== */
let lastT = performance.now();
function frame(now){
  requestAnimationFrame(frame);
  const rdt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  if(screen !== 'play' || !board) return;
  const dt = rdt * SPEED; clock += rdt;
  update(dt); draw();
}
const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
function update(dt){
  let moving = false;
  for(const v of vis.values()){
    if(v.s < 1) v.s = Math.min(1, v.s + dt * 5);
    if(v.flash) v.flash = Math.max(0, v.flash - dt);
    if(v.land) v.land = Math.max(0, v.land - dt);
    if(v.tw){ v.tw.t += dt; const k = Math.min(1, v.tw.t / v.tw.d), e = ease(k); v.x = lerp(v.tw.x0, v.tw.x1, e); v.y = lerp(v.tw.y0, v.tw.y1, e); if(k >= 1){ v.x = v.tw.x1; v.y = v.tw.y1; v.tw = null; } moving = true; continue; }
    if(v.y < v.ty){ v.vy = Math.min(24, v.vy + 60 * dt); v.y += v.vy * dt; if(v.y >= v.ty){ v.y = v.ty; v.vy = 0; v.land = .12; } moving = true; }
    else if(v.y > v.ty){ v.y = Math.max(v.ty, v.y - 12 * dt); moving = true; }
    if(v.x !== v.tx){ const d = v.tx - v.x, st = 10 * dt; v.x = Math.abs(d) <= st ? v.tx : v.x + Math.sign(d) * st; moving = true; }
  }
  if(!moving && settleWait.length){ const w = settleWait; settleWait = []; w.forEach(r => r()); }
  if(timers.length){ const done = []; timers = timers.filter(t => { t.t -= dt; if(t.t <= 0){ done.push(t.res); return false; } return true; }); done.forEach(r => r()); }
  dying = dying.filter(d => (d.t += dt) < d.d);
  fx = fx.filter(f => (f.t += dt) < (f.dur || f.d));
  texts = texts.filter(t => (t.t += dt) < t.d);
  for(const p of parts){ p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.star ? 60 : 420) * dt; p.vx *= .985; }
  parts = parts.filter(p => p.life > 0);
  shake = Math.max(0, shake - dt * 30);
  /* the hint: after 5 s with nothing happening (sooner on level 1) */
  if(!busy && !ended && !aimMode && !hint && overlayKind === '' && clock - lastAct > (lvIdx === 0 && board.turns === 0 ? 1.2 : 5)){
    const ms = board.findMoves(); if(ms.length){ ms.sort((a, b) => b.w - a.w); hint = { a:ms[0].a, b:ms[0].b }; }
  }
}
function drawSprite(img, x, y, size, alpha){
  if(alpha != null) ctx.globalAlpha = alpha;
  ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
  if(alpha != null) ctx.globalAlpha = 1;
}
function pieceImg(v){ return spr(v.k, v.k === 'c' ? 0 : v.t, v.k === 'c' ? v.hp : 0); }
function draw(){
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const sx = shake ? (Math.random() - .5) * shake : 0, sy = shake ? (Math.random() - .5) * shake : 0;
  ctx.save(); ctx.translate(sx, sy);
  if(staticLayer) ctx.drawImage(staticLayer, bx - M, by - M, cs * 8 + M * 2, cs * 8 + M * 2);
  for(let i = 0; i < 64; i++) if(board.ice[i]){ const [x, y] = cellXY(i); drawSprite(spr('ice', board.ice[i]), x, y, cs * .98); }
  if(sel >= 0 && !busy){ const [x, y] = cellXY(sel); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.roundRect(x - cs / 2 + 1, y - cs / 2 + 1, cs - 2, cs - 2, 10); ctx.fill(); }
  ctx.save(); ctx.beginPath(); ctx.rect(bx - 6, by - 4, cs * 8 + 12, cs * 8 + 10); ctx.clip();
  const hw = hint ? Math.sin(clock * 9) * .09 : 0, hc = hint ? [hint.a, hint.b] : null;
  for(const v of vis.values()){
    let x = bx + (v.x + .5) * cs, y = by + (v.y + .5) * cs, size = cs * .92 * v.s;
    if(hc){ const i = v.ty * 8 + v.tx; if(i === hc[0] || i === hc[1]){ const o = i === hc[0] ? hc[1] : hc[0]; x += ((o & 7) - v.tx) * hw * cs; y += ((o >> 3) - v.ty) * hw * cs; size *= 1 + Math.abs(hw); } }
    if(sel >= 0 && v.ty * 8 + v.tx === sel && !busy) size *= 1 + Math.sin(clock * 10) * .05 + .05;
    if(v.k === 's') size *= 1 + Math.sin(clock * 4 + v.id) * .04;
    if(v.land){ ctx.save(); ctx.translate(x, y + size * .05); ctx.scale(1.08, .9); drawSprite(pieceImg(v), 0, 0, size); ctx.restore(); }
    else drawSprite(pieceImg(v), x, y, size);
    if(v.flash){ ctx.globalAlpha = Math.min(1, v.flash * 2.2); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, size * .48, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
  }
  for(const d of dying){
    const k = d.t / d.d, x = bx + (d.x + .5) * cs;
    if(d.exit){ const y = by + (d.y + .5 + k * 1.2) * cs; drawSprite(pieceImg(d), x, y, cs * .92 * (1 - k * .3), 1 - k); }
    else drawSprite(pieceImg(d), x, by + (d.y + .5) * cs, cs * .92 * (k < .35 ? 1 + k * .6 : (1.21 * (1 - (k - .35) / .65))), 1 - k * .6);
  }
  ctx.restore();
  /* blasts */
  for(const f of fx){
    const dur = f.dur || f.d, k = f.t / dur;
    if(f.k === 'beam'){
      const w = cs * (f.w || .8) * (1 - k);
      /* one soft beam in ONE colour (no stripes) */
      ctx.globalAlpha = .75 * (1 - k * .8); ctx.fillStyle = f.col;
      if(f.d === 'h'){ const y = by + (f.r + .5) * cs; ctx.beginPath(); ctx.roundRect(bx - 8, y - w / 2, cs * 8 + 16, Math.max(1, w), w / 2); ctx.fill(); }
      else{ const x = bx + (f.c + .5) * cs; ctx.beginPath(); ctx.roundRect(x - w / 2, by - 8, Math.max(1, w), cs * 8 + 16, w / 2); ctx.fill(); }
      ctx.globalAlpha = 1;
    }else if(f.k === 'ring'){
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = f.col; ctx.lineWidth = cs * .35 * (1 - k) + 2;
      ctx.beginPath(); ctx.arc(f.x, f.y, cs * f.R * ease(Math.min(1, k * 1.3)), 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    }else if(f.k === 'rays'){
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = GOLD.b; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); for(const [x, y] of f.to){ ctx.moveTo(f.x, f.y); ctx.lineTo(lerp(f.x, x, Math.min(1, k * 2.5)), lerp(f.y, y, Math.min(1, k * 2.5))); } ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  for(const p of parts){
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max * 1.5)); ctx.fillStyle = p.col;
    if(p.star){ ctx.beginPath(); ctx.moveTo(p.x, p.y - p.r * 2); ctx.lineTo(p.x + p.r * .6, p.y); ctx.lineTo(p.x, p.y + p.r * 2); ctx.lineTo(p.x - p.r * .6, p.y); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(p.x - p.r * 2, p.y); ctx.lineTo(p.x, p.y + p.r * .6); ctx.lineTo(p.x + p.r * 2, p.y); ctx.lineTo(p.x, p.y - p.r * .6); ctx.closePath(); ctx.fill(); }
    else{ ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.font = '800 ' + Math.round(cs * .42) + 'px "Baloo Bhaijaan 2",Tajawal,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for(const t of texts){ const k = t.t / t.d, y = t.y - k * cs * .9; ctx.globalAlpha = 1 - Math.max(0, k - .6) / .4; ctx.lineWidth = 4; ctx.strokeStyle = '#c9437a'; ctx.strokeText(t.s, t.x, y); ctx.fillStyle = t.col; ctx.fillText(t.s, t.x, y); }
  ctx.globalAlpha = 1;
}
requestAnimationFrame(frame);

/* ======================================================================
   Back button, start, test hooks
   ====================================================================== */
function back(){
  if(!$('#overlay').hidden){
    if(screen === 'play' && (overlayKind === 'win' || overlayKind === 'lose')) showMap();
    else{ closeCard(); note(); }
    return;
  }
  if(screen === 'play'){ if(aimMode){ aimMode = null; refreshAim(); refreshBoost(); return; } if(!ended) openPause(); return; }
  location.href = '../';
}
window.__match = {
  get screen(){ return screen; }, get busy(){ return busy; }, get ended(){ return ended; }, get overlay(){ return overlayKind; }, get aim(){ return aimMode; },
  get board(){ return board; }, get save(){ return SAVE; }, get lv(){ return lvIdx; }, get hint(){ return hint; }, get stats(){ return STATS; },
  get layout(){ return { bx, by, cs, W, H }; }, LEVELS, back,
  start(n, seed){ startLevel(n - 1, seed); return this.idle(); },
  intro(n){ showIntro(n - 1); }, map(){ showMap(); },
  swap(a, b){ return doSwap(a, b); },
  booster(k, cell){ return (async () => { await useBooster(k); if(cell != null && aimMode === k) await applyAim(cell); await this.idle(); })(); },
  put(i, k, t, hp){ const p = board.mk(k, t); if(hp) p.hp = hp; board.cells[i] = p; sync(); },
  setAll(list){ list.forEach(([k, t], i) => { if(!board.valid[i]) return; const p = board.mk(k, t); if(k === 'c') p.hp = 1; board.cells[i] = p; }); vis.clear(); sync(); },
  async idle(){ for(let k = 0; k < 2000; k++){ if(!busy && settleWait.length === 0 && [...vis.values()].every(v => !v.tw && v.y === v.ty && v.x === v.tx)) return true; await new Promise(r => setTimeout(r, 25)); } return false; },
  async auto(max = 200){ for(let k = 0; k < max && !ended && screen === 'play'; k++){ await this.idle(); if(ended) break; const m = board.bestMove(k); if(!m) break; await doSwap(m.a, m.b); } await this.idle(); return { won:board.won(), ended, score:board.score, moves:board.moves, overlay:overlayKind }; },
  cell(i){ const [x, y] = cellXY(i); return { x, y }; }
};

/* first screen: the map (or straight back into the level you were in) */
if(window.I18N) I18N.apply();
document.title = GAME_NAME;
showMap();
const startN = parseInt(QS.get('level'), 10);
if(startN >= 1 && startN <= LEVELS.length && startN - 1 <= unlocked()) showIntro(startN - 1);
