/* «أطفال بوبو» sound: voice only (no instruments, no beat). Every tile is sung by a small synthesized child-like voice:
   a soft glottal-like source (two slightly detuned saw waves, gentle vibrato) through three band-pass formants that make
   an «aa» / «oo» / «ee» vowel, a slow attack and a small room. Long notes can add a second voice a third above.
   PianoAudio.sing(midi, vel, { hold, dur, vowel, third }) → voice (voice.release() ends a held note);
   .say(word, syllables, seconds) = the word spoken by the browser's Arabic voice (see below);
   .oops() = a soft «oh-oh» hum for a miss; .sfx(kind) = little sung «yay» / hums; .mute(); .suspend() / .resume(). */
(function(){
'use strict';
let ac = null, master = null, dry = null, wet = null, muted = false, voices = [];
const MAX_VOICES = 10;
/* child vowel formants: [frequency, Q, gain] */
const VOWELS = {
  aa:[[1000, 9, 1], [1550, 11, 0.55], [3200, 16, 0.22]],
  oo:[[480, 7, 1], [1000, 10, 0.4], [3000, 16, 0.12]],
  ee:[[400, 7, 0.9], [2700, 14, 0.5], [3600, 18, 0.25]],
  mm:[[300, 5, 1], [1100, 8, 0.12], [2600, 12, 0.04]]
};
function init(){
  if(ac) return ac;
  try{
    const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return null;
    ac = new AC();
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.9;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ac.destination);
    dry = ac.createGain(); dry.connect(master);
    const len = Math.floor(ac.sampleRate * 1.3), ir = ac.createBuffer(2, len, ac.sampleRate);
    for(let c = 0; c < 2; c++){ const d = ir.getChannelData(c); for(let i = 0; i < len; i++){ const k = 1 - i / len; d[i] = (Math.random() * 2 - 1) * k * k * k; } }
    const conv = ac.createConvolver(); conv.buffer = ir;
    wet = ac.createGain(); wet.gain.value = 0.18; wet.connect(conv); conv.connect(master);
  }catch(e){ ac = null; }
  return ac;
}
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
/* one sung note. o: { when, hold, dur, vowel, glide (semitones up/down over the note), vol } */
/* owner: NO music at all. Nothing pitched is played any more (no hum, no tune); only the spoken words (below) and
   a tiny un-pitched tap (filtered noise) so a kid feels the touch. voice() keeps its old shape for the game code. */
function tap(vol, ms){
  if(!ac) return;
  try{
    const t = ac.currentTime, n = Math.floor(ac.sampleRate * (ms || 40) / 1000), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for(let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = 2500; bp.Q.value = 0.7; g.gain.value = vol || 0.25;
    src.connect(bp); bp.connect(g); g.connect(dry); src.start(t);
  }catch(e){}
}
function voice(midi, vel, o){
  const silent = { t0:0, done:true, release(){} };
  return silent;
  // eslint-disable-next-line no-unreachable
  if(!ac) return null;
  o = o || {};
  const t0 = Math.max(o.when || 0, ac.currentTime), f = hz(midi), dur = o.dur || 0.35;
  const env = ac.createGain(), lp = ac.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 4200; lp.Q.value = 0.3;
  const peak = vel * (o.vol || 0.5);
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(peak, t0 + 0.06);
  if(o.hold) env.gain.setTargetAtTime(peak * 0.8, t0 + 0.08, 0.3);
  else { env.gain.setTargetAtTime(peak * 0.75, t0 + 0.08, 0.15); env.gain.setTargetAtTime(0.0001, t0 + dur, 0.09); }
  lp.connect(env); env.connect(dry); env.connect(wet);
  // formants
  const fm = VOWELS[o.vowel] || VOWELS.aa, bank = ac.createGain(); bank.gain.value = 1;
  for(const [ff, q, g] of fm){ const bp = ac.createBiquadFilter(), bg = ac.createGain(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q; bg.gain.value = g * 2.2; bank.connect(bp); bp.connect(bg); bg.connect(lp); }
  // source: two saws + a little of the plain tone, with a vibrato that starts after a moment (like a real child voice)
  const lfo = ac.createOscillator(), lg = ac.createGain();
  lfo.frequency.value = 5.4; lg.gain.setValueAtTime(0, t0); lg.gain.linearRampToValueAtTime(22, t0 + 0.35); lfo.connect(lg);
  const oscs = [lfo];
  [[0, 'sawtooth', 0.5], [7, 'sawtooth', 0.35], [0, 'sine', 0.35]].forEach(([det, type, g]) => {
    const osc = ac.createOscillator(), og = ac.createGain();
    osc.type = type; osc.frequency.setValueAtTime(f, t0); osc.detune.value = det;
    if(o.glide) osc.frequency.exponentialRampToValueAtTime(f * Math.pow(2, o.glide / 12), t0 + dur);
    lg.connect(osc.detune); og.gain.value = g; osc.connect(og); og.connect(type === 'sine' ? lp : bank); oscs.push(osc);
  });
  const end = o.hold ? t0 + 30 : t0 + dur + 0.6;
  oscs.forEach(x => { x.start(t0); x.stop(end); });
  const v = { t0, done:false,
    release(){
      if(v.done || !ac) return; v.done = true;
      const t = Math.max(ac.currentTime, v.t0 + 0.05);
      try{ env.gain.cancelScheduledValues(t); env.gain.setTargetAtTime(0.0001, t, 0.1); oscs.forEach(x => x.stop(t + 0.7)); }catch(e){}
    } };
  voices.push(v); if(voices.length > MAX_VOICES) voices.shift().release();
  return v;
}
/* ---------- words: the browser's own Arabic speech (Web Speech API, free, on the phone) ----------
   The first tile of a word says the word in a high child-like voice. Android loads its voices late, so the list is read
   again on «voiceschanged» and warmed up on the first tap. Without an Arabic voice the game keeps the hum only. */
const SS = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
let arVoice = null, warmed = false;
function pickVoice(){
  try{
    const vs = (SS && SS.getVoices()) || [], ar = vs.filter(v => /^ar/i.test(v.lang || ''));
    arVoice = ar.find(v => /SA/i.test(v.lang)) || ar.find(v => /female|zeina|hoda|laila|salma/i.test(v.name || '')) || ar[0] || null;
  }catch(e){ arVoice = null; }
  return arVoice;
}
if(SS){ pickVoice(); try{ SS.addEventListener ? SS.addEventListener('voiceschanged', pickVoice) : (SS.onvoiceschanged = pickVoice); }catch(e){} }
function warm(){
  if(!SS || warmed) return; warmed = true;
  pickVoice();
  try{ const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'ar-SA'; SS.speak(u); }catch(e){}
}
/* say one word; syl = how many notes it is sung over, secs = how long those notes last (the speed follows the tempo) */
function say(word, syl, secs){
  if(!SS || muted) return false;
  if(!arVoice) pickVoice();
  if(!arVoice) return false;
  try{
    if(SS.pending) SS.cancel();        // never let words pile up behind the music of the tiles
    const u = new SpeechSynthesisUtterance(word);
    u.lang = arVoice.lang || 'ar-SA';
    try{ u.voice = arVoice; }catch(e){}
    u.pitch = 1.5; u.volume = 1;
    u.rate = Math.max(0.8, Math.min(2, (syl || 1) / (4.2 * Math.max(0.22, (secs || 0.5) - 0.08))));
    SS.speak(u);
    return true;
  }catch(e){ return false; }
}
function hush(){ try{ if(SS) SS.cancel(); }catch(e){} }
const PianoAudio = {
  init, warm, say, hush,
  get canSpeak(){ return !!(SS && (arVoice || pickVoice())); },
  get ctx(){ return ac; },
  now(){ return ac ? ac.currentTime : 0; },
  /* a tile's note; o.third = a second voice (midi) for long notes */
  sing(midi, vel, o){
    init(); if(!ac) return null;
    o = o || {};
    tap(0.22, 35);
    const v = voice(midi, vel == null ? 0.9 : vel, { hold:o.hold, dur:o.dur, vowel:o.vowel });
    if(o.third && v){
      const v2 = voice(o.third, (vel || 0.9) * 0.55, { hold:o.hold, dur:o.dur, vowel:o.vowel, when:ac.currentTime + 0.03 });
      const r = v.release; v.release = () => { r(); if(v2) v2.release(); };
    }
    return v;
  },
  /* a missed tile: a soft «oh-oh» */
  oops(){ init(); if(!ac) return; tap(0.3, 70); return; const t = ac.currentTime; voice(64, 0.5, { vowel:'oo', dur:0.13, when:t, vol:0.35 }); voice(60, 0.5, { vowel:'oo', dur:0.2, when:t + 0.17, vol:0.35, glide:-1 }); },
  sfx(kind){
    if(!init()) return;
    if(kind === 'click') tap(0.15, 25);
    return;
    const t = ac.currentTime;
    if(kind === 'click') voice(79, 0.35, { vowel:'mm', dur:0.06, when:t, vol:0.3 });
    else if(kind === 'star') voice(76, 0.6, { vowel:'aa', dur:0.32, when:t, vol:0.4, glide:5 });                        // «yaay»
    else if(kind === 'crown'){ voice(76, 0.6, { vowel:'aa', dur:0.2, when:t, vol:0.4, glide:3 }); voice(79, 0.6, { vowel:'aa', dur:0.35, when:t + 0.22, vol:0.4, glide:5 }); }
    else if(kind === 'count') voice(72, 0.5, { vowel:'mm', dur:0.12, when:t, vol:0.35 });
    else if(kind === 'go') voice(76, 0.6, { vowel:'aa', dur:0.25, when:t, vol:0.4, glide:4 });
    else if(kind === 'win'){ voice(72, 0.6, { vowel:'aa', dur:0.6, when:t, vol:0.4, glide:7 }); voice(76, 0.45, { vowel:'aa', dur:0.6, when:t + 0.03, vol:0.35, glide:7 }); }   // a little choir «yaaay!»
    else if(kind === 'end') voice(67, 0.45, { vowel:'mm', dur:0.5, when:t, vol:0.35, glide:-3 });                     // a soft «hmm»
  },
  stopAll(){ voices.forEach(v => v.release()); voices = []; hush(); },
  mute(m){ muted = !!m; if(master) master.gain.value = muted ? 0 : 0.9; if(muted) hush(); },
  get muted(){ return muted; },
  suspend(){ hush(); if(ac && ac.state === 'running'){ try{ ac.suspend(); }catch(e){} } },
  resume(){ init(); warm(); if(ac && ac.state !== 'running'){ try{ ac.resume(); }catch(e){} } }
};
window.PianoAudio = PianoAudio;
})();
