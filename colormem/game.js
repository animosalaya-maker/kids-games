/* «لوّن من الذاكرة» (Color Memory) — look at a picture, remember its colours, paint it again.
   1) the coloured picture shows for a few seconds (shorter on later levels), 2) it turns into an outline,
   3) pick colours from a small paint box (the colours needed + 1–2 decoys) and tap the parts,
   4) ✓ checks: wrong parts shake and can be fixed. 1–3 stars by mistakes; the 💡 peek costs a star.
   «حرّ» (free) mode: no memory, all colours, no checking — for the little ones.
   40 levels on a map (levels.js). Progress on this phone (colormem_save); a few Bobo Land coins per win, capped per day.
   No flags, no rainbow, sound effects only (no music). */
import { PICS, PIC, COLORS, needed, svg } from './pics.js';
import { LEVELS } from './levels.js';

const $ = s => document.querySelector(s);
{ const md = document.querySelector('meta[name="description"]'), dl = window.I18N && md && md.getAttribute('data-' + I18N.lang); if(dl) md.setAttribute('content', dl); }
const N = n => String(n);
const rawGet = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
const rawSet = (k, v) => { try{ localStorage.setItem(k, v); }catch(e){} };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const QS = new URLSearchParams(location.search);
const SPEED = clamp(+QS.get('fast') || 1, 1, 20);
const GAME_NAME = L('لوّن من الذاكرة', 'Color Memory', 'Hafızadan Boya');
const nm = a => L(a[0], a[1], a[2]);
const ALLC = Object.keys(COLORS);

/* ---------------- sound: short soft effects only ---------------- */
const AU = (() => {
  let ctx = null, master = null, muted = rawGet('colormem_muted') === '1';
  function ac(){
    if(!ctx){ try{ ctx = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ return null; } master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination); }
    if(ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function tone(f, dur, type = 'sine', vol = .1, delay = 0, toF = 0){
    const a = ac(); if(!a || muted) return;
    const t0 = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if(toF) o.frequency.exponentialRampToValueAtTime(toF, t0 + dur);
    g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(.015, dur * .3)); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    o.connect(g).connect(master); o.start(t0); o.stop(t0 + dur + .05);
  }
  const SFX = {
    tap(){ tone(620, .05, 'triangle', .06); },
    pick(){ tone(760, .06, 'sine', .07); },
    fill(){ tone(420, .1, 'sine', .09, 0, 700); },
    nope(){ tone(300, .1, 'triangle', .07, 0, 230); tone(300, .1, 'triangle', .05, .12, 230); },
    flip(){ tone(500, .12, 'sine', .06, 0, 900); },
    peek(){ tone(880, .08, 'sine', .05); tone(660, .1, 'sine', .05, .08); },
    good(){ tone(880, .08, 'triangle', .06); tone(1320, .12, 'triangle', .05, .07); },
    win(){ tone(1046, .12, 'sine', .08); tone(1318, .12, 'sine', .07, .1); tone(1568, .5, 'sine', .07, .2); },
    star(i){ tone(1046 * Math.pow(1.26, i), .22, 'sine', .07); },
    coin(){ tone(1320, .1, 'square', .03); tone(1760, .16, 'square', .025, .08); }
  };
  return { SFX, ac, get muted(){ return muted; }, setMuted(v){ muted = !!v; rawSet('colormem_muted', muted ? '1' : '0'); if(master) master.gain.value = muted ? 0 : 1; } };
})();
const SFX = AU.SFX;

/* ---------------- save (this phone) ---------------- */
const SAVE_KEY = 'colormem_save', SAVE_V = 1, COIN_CAP = 40;
const freshSave = () => ({ v:SAVE_V, stars:[], free:false, cd:{ d:'', n:0 } });
function loadSave(){
  try{
    const v = JSON.parse(rawGet(SAVE_KEY));
    if(v && typeof v === 'object' && v.v === SAVE_V){
      const s = Object.assign(freshSave(), v);
      s.stars = Array.isArray(s.stars) ? s.stars.slice(0, LEVELS.length).map(x => clamp(x | 0, 0, 3)) : [];
      s.free = !!s.free;
      if(!s.cd || typeof s.cd !== 'object') s.cd = { d:'', n:0 };
      return s;
    }
  }catch(e){}
  return null;
}
let SAVE = loadSave() || freshSave();
const persist = () => rawSet(SAVE_KEY, JSON.stringify(SAVE));
function worldCoins(n){
  if(SAVE.cd.d !== today()) SAVE.cd = { d:today(), n:0 };
  const k = Math.max(0, Math.min(n, COIN_CAP - SAVE.cd.n));
  if(k > 0){ SAVE.cd.n += k; try{ if(window.World) World.addCoins(k, L('للتلوين من الذاكرة', 'for Color Memory', 'Hafızadan Boya için')); }catch(e){} }
  persist(); return k;
}
const unlocked = () => { let k = 0; while(k < LEVELS.length && SAVE.stars[k] > 0) k++; return Math.min(LEVELS.length - 1, k); };
const totalStars = () => SAVE.stars.reduce((a, b) => a + (b | 0), 0);

/* ---------------- paint box order ----------------
   Shuffled; never 3 colour-wheel neighbours in a row going the same way (so the dots never line up like a spectrum). */
function shuffle(a){ a = a.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function spectrumRun(list){
  for(let i = 0; i + 2 < list.length; i++){
    const h = [0, 1, 2].map(j => COLORS[list[i + j]].h);
    if(h.every(x => x >= 0) && ((h[0] < h[1] && h[1] < h[2]) || (h[0] > h[1] && h[1] > h[2]))) return true;
  }
  return false;
}
function arrange(keys){ let best = shuffle(keys); for(let t = 0; t < 400 && spectrumRun(best); t++) best = shuffle(keys); return best; }
const FREE_PAL = ['red', 'white', 'green', 'brown', 'blue', 'yellow', 'black', 'pink', 'sky', 'gray', 'orange', 'purple'];

/* ---------------- state ---------------- */
let screen = 'map', lvIdx = 0, pic = null, lvl = null, free = false, phase = 'none';
let paint = [], pal = [], sel = null, mistakes = 0, hints = 0, peeking = false, timer = 0, overlayKind = null, firstWin = false;

/* ---------------- small UI helpers ---------------- */
let toastT = 0;
function toast(t, ms = 1800){ const el = $('#toast'); el.textContent = t; el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, ms); }
function openCard(kind, html){ overlayKind = kind; $('#card').innerHTML = html; $('#overlay').hidden = false; if(window.I18N) I18N.apply($('#card')); }
function closeCard(){ overlayKind = null; $('#overlay').hidden = true; $('#card').innerHTML = ''; }
function sparkles(el, n = 26){
  const r = (el || $('#stage')).getBoundingClientRect(), st = $('#stage');
  for(let i = 0; i < n; i++){
    const s = document.createElement('span'); s.className = 'spark'; s.textContent = i % 3 ? '✦' : '✧';
    const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * Math.min(r.width, r.height) * .55;
    s.style.left = (r.left + r.width / 2) + 'px'; s.style.top = (r.top + r.height / 2) + 'px';
    s.style.setProperty('--dx', (Math.cos(a) * d).toFixed(0) + 'px'); s.style.setProperty('--dy', (Math.sin(a) * d).toFixed(0) + 'px');
    s.style.animationDelay = (Math.random() * .25).toFixed(2) + 's'; s.style.fontSize = (14 + Math.random() * 18).toFixed(0) + 'px';
    st.appendChild(s); setTimeout(() => s.remove(), 1500);
  }
}

/* ======================= map ======================= */
function showMap(){
  screen = 'map'; phase = 'none'; clearTimeout(timer); closeCard();
  $('#play').hidden = true; $('#map').hidden = false;
  refreshMapTop(); buildMap();
  if(window.BoboBack) BoboBack.refresh();
}
function refreshMapTop(){
  $('#mStars').textContent = '⭐ ' + N(totalStars()) + '/' + N(LEVELS.length * 3);
  $('#mSnd').textContent = AU.muted ? '🔇' : '🔊';
  $('#mFree').classList.toggle('on', SAVE.free); $('#mFree').setAttribute('aria-pressed', SAVE.free ? 'true' : 'false');
  $('#mSub').textContent = SAVE.free
    ? L('تلوين حرّ: لوّن بالألوان اللي بتحبها، بدون حفظ 🖍️', 'Free colouring: use any colours you like, nothing to remember 🖍️', 'Serbest boyama: istediğin renkleri kullan, hatırlamak yok 🖍️')
    : L('شوف الصورة، احفظ ألوانها، ولوّنها متلها!', 'Look, remember the colours, paint it again!', 'Bak, renkleri hatırla, aynısını boya!');
}
function buildMap(){
  const box = $('#mapIn'), sc = $('#mapScroll');
  const w = Math.min(520, sc.clientWidth || innerWidth), gap = 112, pad = 70, n = LEVELS.length;
  const H = pad * 2 + (n - 1) * gap;
  box.style.width = w + 'px'; box.style.height = H + 'px';
  const pts = LEVELS.map((_, k) => [w / 2 + Math.sin(k * .9) * w * .28, pad + k * gap]);
  let d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
  for(let k = 1; k < n; k++){ const [x0, y0] = pts[k - 1], [x1, y1] = pts[k]; const my = (y0 + y1) / 2; d += ` C${x0.toFixed(1)} ${my.toFixed(1)} ${x1.toFixed(1)} ${my.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`; }
  const cur = SAVE.free ? -1 : unlocked();
  let html = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" aria-hidden="true"><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="24" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#b9cfe6" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 16"/></svg>`;
  pts.forEach(([x, y], k) => {
    const lv = LEVELS[k], p = PIC[lv.pic], st = SAVE.stars[k] | 0, locked = !SAVE.free && k > cur;
    const cls = locked ? 'lock' : k === cur ? 'cur' : '';
    const inner = locked ? '🔒' : svg(p, st > 0 ? 'color' : 'blank', { flip:lv.flip, sw:6, blank:'#fff' });
    const stars = !SAVE.free && !locked && st ? `<span class="st">${[0, 1, 2].map(j => `<i class="${j < st ? 'on' : ''}">⭐</i>`).join('')}</span>` : '';
    html += `<button class="node ${cls}" data-k="${k}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px" aria-label="${L('المرحلة', 'Level', 'Bölüm')} ${k + 1}">${inner}<span class="num">${N(k + 1)}</span>${stars}</button>`;
  });
  box.innerHTML = html;
  box.querySelectorAll('.node').forEach(b => b.addEventListener('click', () => {
    AU.ac(); const k = +b.dataset.k;
    if(!SAVE.free && k > unlocked()){ SFX.nope(); toast(L('خلّص المرحلة اللي قبلها لتفتح هي 🔒', 'Finish the level before to open this one 🔒', 'Bunu açmak için önceki bölümü bitir 🔒')); return; }
    SFX.tap(); startLevel(k);
  }));
  const focus = cur >= 0 ? cur : 0;
  requestAnimationFrame(() => { sc.scrollTop = clamp(pts[focus][1] - sc.clientHeight * .45, 0, H); });
}
$('#mSnd').addEventListener('click', () => { AU.setMuted(!AU.muted); AU.ac(); SFX.tap(); refreshMapTop(); });
$('#mFree').addEventListener('click', () => { AU.ac(); SFX.tap(); SAVE.free = !SAVE.free; persist(); refreshMapTop(); buildMap(); });

/* ======================= play ======================= */
function fitBoard(){
  const b = $('#board'), f = $('#frame'); if(!b || screen !== 'play') return;
  const s = Math.max(120, Math.min(b.clientWidth, b.clientHeight));
  f.style.width = s + 'px'; f.style.height = s + 'px';
}
addEventListener('resize', () => { fitBoard(); if(screen === 'map') buildMap(); });

function startLevel(k){
  closeCard(); clearTimeout(timer);
  lvIdx = k; lvl = LEVELS[k]; pic = PIC[lvl.pic]; free = SAVE.free;
  paint = pic.r.map(() => null); mistakes = 0; hints = 0; peeking = false; sel = null;
  screen = 'play'; $('#map').hidden = true; $('#play').hidden = false;
  $('#pLv').innerHTML = `${N(k + 1)} · <span>${nm(pic.n)}</span>`;
  $('#pHint').hidden = free; if(window.I18N) $('#pLv').dir = I18N.dir;
  fitBoard();
  if(free){ toPaint(); }
  else { showPreview(); }
  refreshStars();
  if(window.BoboBack) BoboBack.refresh();
}
function drawPic(mode){
  $('#pic').innerHTML = svg(pic, mode, { flip:lvl.flip });
  const f = $('#frame'); f.classList.remove('show'); void f.offsetWidth; f.classList.add('show');
}
function showPreview(){
  phase = 'preview'; drawPic('color'); $('#pHint').disabled = true;
  $('#pBanner').hidden = false; $('#pTools').hidden = true;
  $('#pSee').textContent = L('احفظ الألوان! 👀', 'Remember the colours! 👀', 'Renkleri hatırla! 👀');
  const ms = lvl.see * 1000 / SPEED, t0 = performance.now(), bar = $('#pBar');
  const tick = () => {
    if(phase !== 'preview') return;
    const left = Math.max(0, 1 - (performance.now() - t0) / ms);
    bar.style.width = (left * 100).toFixed(1) + '%';
    if(left <= 0){ toPaint(); return; }
    requestAnimationFrame(tick);
  };
  bar.style.width = '100%'; requestAnimationFrame(tick);
}
$('#pReady').addEventListener('click', () => { AU.ac(); if(phase === 'preview'){ SFX.tap(); toPaint(); } });

function toPaint(){
  phase = 'paint'; drawPic(paint); $('#pHint').disabled = false;
  if(!free) SFX.flip();
  $('#pBanner').hidden = true; $('#pTools').hidden = false;
  if(free) pal = FREE_PAL.slice();
  else {
    const need = needed(pic), rest = shuffle(ALLC.filter(c => !need.includes(c)));
    pal = arrange(need.concat(rest.slice(0, lvl.decoys)));
  }
  sel = pal[0]; drawPal();
  if(!free) toast(L('يلّا لوّن! 🖍️', 'Now paint it! 🖍️', 'Şimdi boya! 🖍️'), 1200);
}
function drawPal(){
  $('#pal').innerHTML = pal.map(c => `<button class="dot${c === sel ? ' sel' : ''}${c === 'white' ? ' w' : ''}" data-c="${c}" style="background:${COLORS[c].c}" aria-label="${nm(COLORS[c].n)}" title="${nm(COLORS[c].n)}"></button>`).join('');
}
$('#pal').addEventListener('click', e => {
  const b = e.target.closest('.dot'); if(!b) return;
  AU.ac(); sel = b.dataset.c; SFX.pick();
  $('#pal').querySelectorAll('.dot').forEach(d => d.classList.toggle('sel', d === b));
});
function fillRegion(i, c){
  if(phase !== 'paint' || peeking || i < 0 || i >= paint.length || !COLORS[c]) return false;
  paint[i] = c;
  const g = $('#pic').querySelector(`.rg[data-i="${i}"]`);
  if(g){ g.setAttribute('fill', COLORS[c].c); g.classList.remove('pop', 'shake', 'need'); void g.getBBox(); g.classList.add('pop'); }
  return true;
}
$('#pic').addEventListener('pointerdown', e => {
  const g = e.target.closest && e.target.closest('.rg'); if(!g || !sel) return;
  AU.ac(); const i = +g.dataset.i;
  if(paint[i] === sel) return;
  if(fillRegion(i, sel)) SFX.fill();
});

function baseStars(){ return mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1; }
function starsNow(){ return Math.max(1, baseStars() - hints); }
function refreshStars(){
  const el = $('#pStars');
  if(free){ el.innerHTML = '🖍️'; return; }
  const s = starsNow(); el.innerHTML = [0, 1, 2].map(j => `<i class="${j < s ? '' : 'off'}">⭐</i>`).join('');
}
function check(){
  if(phase !== 'paint' || peeking) return;
  AU.ac();
  if(free){
    if(paint.every(x => !x)){ SFX.nope(); toast(L('لوّن شي قطعة أول 🖍️', 'Paint something first 🖍️', 'Önce bir yeri boya 🖍️')); return; }
    win(); return;
  }
  const blank = paint.map((x, i) => x ? -1 : i).filter(i => i >= 0);
  if(blank.length){
    SFX.nope(); toast(L('في قطع لسّا بيضا… لوّنها كلها', 'Some parts are still empty. Paint them all', 'Bazı yerler hâlâ boş. Hepsini boya'));
    blank.forEach(i => { const g = $('#pic').querySelector(`.rg[data-i="${i}"]`); if(g){ g.classList.remove('need'); void g.getBBox(); g.classList.add('need'); } });
    return;
  }
  const wrong = paint.map((x, i) => x === pic.r[i][0] ? -1 : i).filter(i => i >= 0);
  if(!wrong.length){ win(); return; }
  mistakes += wrong.length; refreshStars(); SFX.nope();
  toast(L('القطع اللي عم تهز غلط… جرّب لون تاني', 'The shaking parts are wrong. Try another colour', 'Sallanan yerler yanlış. Başka renk dene'));
  wrong.forEach(i => { const g = $('#pic').querySelector(`.rg[data-i="${i}"]`); if(g){ g.classList.remove('shake', 'pop'); void g.getBBox(); g.classList.add('shake'); } });
  setTimeout(() => {
    if(phase !== 'paint') return;
    wrong.forEach(i => { paint[i] = null; const g = $('#pic').querySelector(`.rg[data-i="${i}"]`); if(g) g.setAttribute('fill', 'url(#cmBlank)'); });
  }, 650);
}
$('#pOk').addEventListener('click', check);

function peek(){
  if(phase !== 'paint' || peeking || free) return;
  AU.ac(); SFX.peek(); hints++; peeking = true; refreshStars();
  if(hints === 1 && baseStars() > 1) toast(L('النظرة بتكلّف نجمة ⭐', 'A peek costs one star ⭐', 'Bir bakış bir yıldıza mal olur ⭐'), 1400);
  const d = document.createElement('div'); d.className = 'peek'; d.innerHTML = svg(pic, 'color', { flip:lvl.flip });
  $('#frame').appendChild(d);
  timer = setTimeout(() => { d.remove(); peeking = false; }, 1600 / SPEED);
}
$('#pHint').addEventListener('click', peek);

function win(){
  phase = 'done'; SFX.win();
  sparkles($('#frame'), 30);
  if(free){
    setTimeout(() => {
      openCard('win', `<h2>${L('لوحة حلوة! 🖍️', 'Lovely painting! 🖍️', 'Ne güzel boyadın! 🖍️')}</h2>
        <div class="pics"><div>${svg(pic, paint, { flip:lvl.flip, blank:'#fff' })}</div></div>
        <div class="row"><button class="big-btn" id="wNext">${L('التالية ▶', 'Next ▶', 'Sonraki ▶')}</button>
        <button class="ghost-btn" id="wAgain">🔁</button><button class="ghost-btn" id="wMap">🗺️</button></div>`);
      wire(lvIdx < LEVELS.length - 1);
    }, 700 / SPEED);
    return;
  }
  const stars = starsNow(), old = SAVE.stars[lvIdx] | 0;
  firstWin = old === 0;
  SAVE.stars[lvIdx] = Math.max(old, stars); persist();
  const coins = worldCoins(firstWin ? 3 + stars : stars === 3 && old < 3 ? 2 : 1);
  const word = stars === 3 ? L('ذاكرة ممتازة!', 'Super memory!', 'Süper hafıza!') : stars === 2 ? L('شاطر!', 'Great job!', 'Harika!') : L('خلصتها!', 'You did it!', 'Başardın!');
  setTimeout(() => {
    openCard('win', `<h2>${word}</h2>
      <div class="stars">${[0, 1, 2].map(j => `<i class="${j < stars ? 'on' : ''}" style="animation-delay:${(.15 + j * .2).toFixed(2)}s">⭐</i>`).join('')}</div>
      <div class="pics"><div>${svg(pic, 'color', { flip:lvl.flip })}<small>${nm(pic.n)}</small></div></div>
      ${coins ? `<div class="row"><span class="tag">+${N(coins)} 🪙</span></div>` : ''}
      <div class="row">${lvIdx < LEVELS.length - 1 ? `<button class="big-btn" id="wNext">${L('التالية ▶', 'Next ▶', 'Sonraki ▶')}</button>` : ''}
      <button class="ghost-btn" id="wAgain">🔁 ${L('كمان مرة', 'Again', 'Tekrar')}</button><button class="ghost-btn" id="wMap">🗺️ ${L('الخريطة', 'Map', 'Harita')}</button></div>`);
    for(let j = 0; j < stars; j++) setTimeout(() => SFX.star(j), (150 + j * 200) / SPEED);
    if(coins) setTimeout(() => SFX.coin(), 900 / SPEED);
    sparkles($('#card'), 18);
    wire(lvIdx < LEVELS.length - 1);
  }, 700 / SPEED);
}
function wire(hasNext){
  if(hasNext && $('#wNext')) $('#wNext').onclick = () => { SFX.tap(); startLevel(lvIdx + 1); };
  $('#wAgain').onclick = () => { SFX.tap(); startLevel(lvIdx); };
  $('#wMap').onclick = () => { SFX.tap(); showMap(); };
}

function back(){
  if(overlayKind){ closeCard(); showMap(); return; }
  if(screen === 'play'){ showMap(); return; }
  location.href = '../';
}

/* test hooks */
window.__colormem = {
  get screen(){ return screen; }, get phase(){ return phase; }, get lv(){ return lvIdx; }, get overlay(){ return overlayKind; },
  get paint(){ return paint.slice(); }, get pal(){ return pal.slice(); }, get pic(){ return pic && pic.id; }, get answer(){ return pic ? pic.r.map(r => r[0]) : []; },
  get save(){ return SAVE; }, get mistakes(){ return mistakes; }, get hints(){ return hints; }, get stars(){ return starsNow(); },
  LEVELS, PICS, back, check, peek,
  start(n){ startLevel(n - 1); }, ready(){ if(phase === 'preview') toPaint(); }, map(){ showMap(); },
  fill(i, c){ return fillRegion(i, c); }, solve(){ pic.r.forEach((r, i) => fillRegion(i, r[0])); }
};

if(window.I18N) I18N.apply();
document.title = GAME_NAME;
$('#mTitle').textContent = GAME_NAME + ' 🖍️';
showMap();
const startN = parseInt(QS.get('level'), 10);
if(startN >= 1 && startN <= LEVELS.length && (SAVE.free || startN - 1 <= unlocked())) startLevel(startN - 1);
