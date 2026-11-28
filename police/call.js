/* «اتصال من الشرطي»: start screen -> (optional delay) -> incoming call -> video call -> back to start.
   Nothing leaves the device: no camera, no mic, no network. The officer speaks Arabic with speechSynthesis. */
(function(){
'use strict';
const $ = s => document.querySelector(s);
const store = {
  get(k, d){ try{ const v = localStorage.getItem('police_' + k); return v == null ? d : JSON.parse(v); }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem('police_' + k, JSON.stringify(v)); }catch(e){} }
};

/* ---------- topics ---------- */
const TOPICS = [
  { id:'eat',    e:'🍽️', ar:'كُل أكلك',              en:'Eat your food',        tr:'Yemeğini ye',          c:['#ff9f43','#e8730f'] },
  { id:'sleep',  e:'🛏️', ar:'نام بكّير',             en:'Sleep early',          tr:'Erken uyu',            c:['#6c7bff','#4150d8'] },
  { id:'listen', e:'👂', ar:'اسمع كلام ماما وبابا',  en:'Listen to Mom & Dad',  tr:'Anne babanı dinle',    c:['#ff6fa3','#d9437c'] },
  { id:'room',   e:'🧸', ar:'رتّب غرفتك',            en:'Tidy your room',       tr:'Odanı topla',          c:['#2ec4b6','#159488'] },
  { id:'study',  e:'📚', ar:'ادرس وحلّ واجباتك',     en:'Study & homework',     tr:'Ders ve ödev',         c:['#4aa3ff','#1f74d1'] },
  { id:'pray',   e:'🤲', ar:'صلّي',                  en:'Pray',                 tr:'Namaz kıl',            c:['#3fbf7f','#22915a'] },
  { id:'hit',    e:'🤝', ar:'ما تضرب أخوك/أختك',     en:"Don't hit siblings",   tr:'Kardeşine vurma',      c:['#ff7262','#d8463a'] },
  { id:'screen', e:'📱', ar:'خفّف من الشاشة',        en:'Less screen time',     tr:'Ekranı azalt',         c:['#a06bff','#7442d6'] },
  { id:'teeth',  e:'🪥', ar:'نظّف أسنانك',           en:'Brush your teeth',     tr:'Dişlerini fırçala',    c:['#38c8f0','#1699c2'] },
  { id:'praise', e:'⭐', ar:'شطور!',                 en:'Well done!',           tr:'Aferin!',              c:['#ffc93c','#e09a00'] },
  { id:'surprise', e:'🎁', ar:'مكالمة مفاجأة',       en:'Surprise call',        tr:'Sürpriz arama',        c:['#ff5fa2','#7b5cff'], wide:true }
];

/* ---------- state ---------- */
let gender = store.get('gender', 'm') === 'f' ? 'f' : 'm';
let delay = [0, 10, 30, 60].includes(store.get('delay', 0)) ? store.get('delay', 0) : 0;
let childName = cleanName(store.get('name', ''));
let timers = [], callId = 0;

function cleanName(s){ return String(s || '').replace(/[^\p{L}]/gu, '').slice(0, 12); }
function later(fn, ms){ const t = setTimeout(fn, ms); timers.push(t); return t; }
function clearTimers(){ timers.forEach(t => { clearTimeout(t); clearInterval(t); }); timers = []; }
function show(id){ ['home', 'wait', 'ring', 'call'].forEach(s => { $('#' + s).hidden = s !== id; }); }
const officerWord = () => gender === 'f' ? L('الشرطيّة', 'Policewoman', 'Polis Abla') : L('الشرطي', 'Policeman', 'Polis Amca');

/* ---------- start screen ---------- */
function drawHero(){
  $('#heroPic').innerHTML = Officer.svg(gender);
  $('#heroPic svg').classList.add('salute');
}
function buildHome(){
  const box = $('#topics');
  TOPICS.forEach(t => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'topic' + (t.wide ? ' wide' : ''); b.dataset.topic = t.id;
    b.style.background = `linear-gradient(160deg,${t.c[0]},${t.c[1]})`;
    b.innerHTML = '<i></i><span></span>';
    b.querySelector('i').textContent = t.e;
    b.querySelector('span').textContent = L(t.ar, t.en, t.tr);
    b.addEventListener('click', () => begin(t.id));
    box.appendChild(b);
  });
  document.querySelectorAll('#gender button').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.g === gender));
    b.addEventListener('click', () => {
      gender = b.dataset.g; store.set('gender', gender);
      document.querySelectorAll('#gender button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      drawHero();
    });
  });
  document.querySelectorAll('#delay button').forEach(b => {
    b.setAttribute('aria-pressed', String(+b.dataset.d === delay));
    b.addEventListener('click', () => {
      delay = +b.dataset.d; store.set('delay', delay);
      document.querySelectorAll('#delay button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    });
  });
  const inp = $('#name');
  inp.value = childName;
  inp.addEventListener('input', () => {
    const v = cleanName(inp.value);
    if(v !== inp.value) inp.value = v;
    childName = v; store.set('name', v);
  });
  drawHero();
}

/* ---------- keep the screen on ---------- */
let lock = null, wantLock = false;
async function wake(on){
  wantLock = on;
  try{
    if(on && !lock && navigator.wakeLock){ lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
    if(!on && lock){ const l = lock; lock = null; await l.release(); }
  }catch(e){ lock = null; }
}
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible' && wantLock) wake(true); });

/* ---------- ring: plain phone beeps (no melody) ---------- */
let ac = null;
function audio(){
  try{
    if(!ac){ const C = window.AudioContext || window.webkitAudioContext; if(C) ac = new C(); }
    if(ac && ac.state === 'suspended') ac.resume();
  }catch(e){ ac = null; }
  return ac;
}
function beep(t0, dur){
  const a = ac; if(!a) return;
  const g = a.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(0.14, t0 + 0.02);
  g.gain.setValueAtTime(0.14, t0 + dur - 0.03);
  g.gain.linearRampToValueAtTime(0, t0 + dur);
  g.connect(a.destination);
  [440, 480].forEach(f => { const o = a.createOscillator(); o.frequency.value = f; o.connect(g); o.start(t0); o.stop(t0 + dur + 0.02); });
}
function ringOnce(){
  if(ac){ const t = ac.currentTime + 0.05; beep(t, 0.4); beep(t + 0.6, 0.4); }
  try{ if(navigator.vibrate) navigator.vibrate([400, 200, 400]); }catch(e){}
}
function stopVibe(){ try{ if(navigator.vibrate) navigator.vibrate(0); }catch(e){} }

/* ---------- flow ---------- */
let topic = 'surprise';
function begin(id){
  topic = id;
  audio(); // unlock sound on the parent's tap
  wake(true);
  if(delay > 0){
    let left = delay;
    const draw = () => { $('#waitClock').textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); };
    draw(); show('wait');
    const iv = setInterval(() => { left--; draw(); if(left <= 0){ clearTimers(); incoming(); } }, 1000);
    timers.push(iv);
  } else incoming();
}

function incoming(){
  show('ring');
  $('#ringAva').innerHTML = Officer.svg(gender, { crop:true });
  $('#ringTitle').textContent = (gender === 'f' ? '👮‍♀️ ' : '👮 ') + L(gender === 'f' ? 'الشرطيّة عم تتّصل…' : 'الشرطي عم يتّصل…', officerWord() + ' is calling…', officerWord() + ' arıyor…');
  const sv = $('#ringAva svg');
  timers.push(setInterval(() => blinkOnce(sv), 2600));
  ringOnce();
  timers.push(setInterval(ringOnce, 2600));
}

function home(){
  callId++; stopRec();
  clearTimers(); stopVibe();
  try{ if(window.speechSynthesis) speechSynthesis.cancel(); }catch(e){}
  wake(false);
  show('home');
}

/* ---------- voice ---------- */
let voices = [];
function loadVoices(){ try{ voices = (window.speechSynthesis && speechSynthesis.getVoices()) || []; }catch(e){ voices = []; } }
loadVoices();
try{ if(window.speechSynthesis) speechSynthesis.addEventListener('voiceschanged', loadVoices); }catch(e){}
function arVoice(){ loadVoices(); return voices.find(v => /^ar[-_]?/i.test(v.lang || '')) || null; }

function speak(text, done){
  let finished = false, guard = null;
  const finish = () => { if(finished) return; finished = true; clearTimeout(guard); done(); };
  const est = 1400 + text.length * 90;
  const canSpeak = 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function' && (voices.length === 0 || arVoice());
  if(!canSpeak){ guard = later(finish, est); return; }
  try{
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ar-SA';
    const v = arVoice(); if(v){ try{ u.voice = v; u.lang = v.lang; }catch(e){} }
    u.pitch = gender === 'f' ? 1.35 : 0.7;
    u.rate = 0.88;
    u.onend = finish; u.onerror = finish;
    speechSynthesis.speak(u);
    guard = later(finish, est * 2.5 + 4000); // in case the engine never reports the end
  }catch(e){ guard = later(finish, est); }
}

/* ---------- officer face animation ---------- */
function blinkOnce(sv){ if(!sv) return; sv.classList.add('blink'); setTimeout(() => sv.classList.remove('blink'), 140); }
let mouthIv = null;
function talking(sv, on){
  clearInterval(mouthIv); mouthIv = null;
  if(sv) sv.classList.remove('mo');
  if(on && sv) mouthIv = setInterval(() => sv.classList.toggle('mo', Math.random() < 0.62), 120);
}

/* ---------- the call ---------- */
function answer(){
  clearTimers(); stopVibe();
  const id = ++callId;
  show('call');
  $('#ended').hidden = true;
  $('#callName').textContent = (gender === 'f' ? '👮‍♀️ ' : '👮 ') + officerWord();
  $('#callPic').innerHTML = Officer.svg(gender);
  const sv = $('#callPic svg');
  $('#subs').textContent = '';
  $('#noVoice').hidden = !(voices.length > 0 && !arVoice()) && ('speechSynthesis' in window);
  const t0 = Date.now();
  const tick = () => { const s = Math.floor((Date.now() - t0) / 1000); $('#callTime').textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  tick(); timers.push(setInterval(tick, 500));
  timers.push(setInterval(() => blinkOnce(sv), 3100));
  try{ if(window.speechSynthesis) speechSynthesis.cancel(); }catch(e){}

  const call = PoliceLines.build(topic, gender, childName);
  // a real recorded voice (works on every phone); the phone's own voice is only a fallback
  if(playRecorded(id, sv, call.topic)) return;
  let i = 0;
  const next = () => {
    if(id !== callId) return;
    if(i >= call.lines.length){ return finale(id, sv); }
    const line = call.lines[i++];
    $('#subs').textContent = line;
    talking(sv, true);
    speak(line, () => { if(id !== callId) return; talking(sv, false); later(next, 450); });
  };
  later(next, 900);
}

let rec = null;
function stopRec(){ if(rec){ try{ rec.pause(); rec.src = ''; }catch(e){} rec = null; } }
function playRecorded(id, sv, tp){
  if(typeof Audio !== 'function' || !PoliceLines.recorded) return false;
  const lines = PoliceLines.recorded(tp, gender);
  const a = new Audio('voice/' + (gender === 'f' ? 'f' : 'm') + '_' + tp + '.mp3');
  stopRec(); rec = a;
  let started = false, failed = false;
  const fallback = () => {          // file missing/blocked: use the phone's voice like before
    if(failed || id !== callId) return; failed = true; stopRec();
    const call = PoliceLines.build(tp, gender, childName); let i = 0;
    const next = () => { if(id !== callId) return; if(i >= call.lines.length) return finale(id, sv);
      const line = call.lines[i++]; $('#subs').textContent = line; talking(sv, true);
      speak(line, () => { if(id !== callId) return; talking(sv, false); later(next, 450); }); };
    next();
  };
  const total = lines.reduce((n, l) => n + l.length, 0);
  const subs = () => {               // subtitles follow the recording (by text length)
    if(id !== callId || !rec) return;
    const d = a.duration || 20, t = a.currentTime / d * total;
    let acc = 0, cur = lines[lines.length - 1];
    for(const l of lines){ acc += l.length; if(t <= acc){ cur = l; break; } }
    if($('#subs').textContent !== cur) $('#subs').textContent = cur;
  };
  a.addEventListener('playing', () => { started = true; $('#noVoice').hidden = true; talking(sv, true); });
  a.addEventListener('timeupdate', subs);
  a.addEventListener('ended', () => { if(id !== callId) return; talking(sv, false); stopRec(); finale(id, sv); });
  a.addEventListener('error', fallback);
  later(() => { if(!started) fallback(); }, 6000);
  $('#subs').textContent = lines[0];
  later(() => { if(id !== callId || failed) return; const p = a.play(); if(p && p.catch) p.catch(fallback); }, 700);
  return true;
}

function finale(id, sv){
  sv.classList.add('salute');
  later(() => {
    if(id !== callId) return;
    $('#subs').textContent = '';
    $('#ended').hidden = false;
    later(() => { if(id === callId) home(); }, 1600);
  }, 2200);
}

function endCall(){
  talking(null, false); stopRec();
  try{ if(window.speechSynthesis) speechSynthesis.cancel(); }catch(e){}
  home();
}

$('#btnAnswer').addEventListener('click', () => { audio(); answer(); });
$('#btnDecline').addEventListener('click', home);
$('#btnEnd').addEventListener('click', endCall);
$('#waitCancel').addEventListener('click', home);

buildHome();
if('serviceWorker' in navigator && location.protocol === 'https:'){
  navigator.serviceWorker.register('../sw.js').catch(() => {});
}
})();
