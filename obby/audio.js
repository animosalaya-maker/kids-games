/* «أوبي بوبو»: short sound effects only, made with WebAudio (no files). No music, no tunes (owner rule):
   jump, land, steps, the checkpoint «ding», a splash when you fall in the water, the jump-pad «boing», a block cracking,
   a soft «oops» when a red brick sends you back, and a sparkle + bell at the trophy. Mute is remembered on this phone. */
export function makeAudio(){
  const get = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
  const set = (k, v) => { try{ localStorage.setItem(k, v); }catch(e){} };
  let ctx = null, master = null, noiseBuf = null;
  let muted = get('obby_muted') === '1';
  function ac(){
    if(!ctx){
      try{ ctx = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ ctx = null; return null; }
      master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if(ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function env(g, t0, a, peak, dur){ g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), t0 + a); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur); }
  function tone(f, dur, type = 'sine', vol = .12, delay = 0, toF = 0){
    const a = ac(); if(!a || muted) return;
    const t0 = a.currentTime + Math.max(0, delay), o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if(toF) o.frequency.exponentialRampToValueAtTime(toF, t0 + dur);
    env(g, t0, Math.min(.02, dur * .3), vol, dur); o.connect(g).connect(master); o.start(t0); o.stop(t0 + dur + .05);
  }
  function noise(dur, vol, freq, q = 1, type = 'bandpass', delay = 0, toFreq = 0){
    const a = ac(); if(!a || muted) return;
    const t0 = a.currentTime + delay, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t0); if(toFreq) f.frequency.exponentialRampToValueAtTime(toFreq, t0 + dur); f.Q.value = q;
    env(g, t0, Math.min(.08, dur * .3), vol, dur); s.connect(f).connect(g).connect(master); s.start(t0, Math.random()); s.stop(t0 + dur + .05);
  }
  const SFX = {
    tap(){ tone(560, .06, 'triangle', .08); },
    jump(){ tone(300, .15, 'sine', .1, 0, 600); },
    land(){ noise(.08, .07, 420, 1, 'lowpass'); },
    step(){ noise(.05, .025, 900, 1.2, 'bandpass'); },
    ding(){ tone(1320, .7, 'sine', .11); tone(2640, .45, 'sine', .03); },                   // checkpoint: one bell «ding»
    splash(){ noise(.5, .14, 1200, .7, 'bandpass', 0, 300); noise(.25, .06, 3000, 1, 'highpass', .05); },
    oops(){ tone(420, .22, 'triangle', .08, 0, 220); },
    boing(){ tone(150, .45, 'sine', .14, 0, 560); },
    crack(){ noise(.12, .07, 1800, 2, 'bandpass'); },
    whoosh(){ noise(.3, .05, 600, .8, 'bandpass', 0, 1800); },
    win(){ for(let i = 0; i < 10; i++) noise(.06, .05, 5000 + i * 300, 3, 'bandpass', i * .05); tone(1568, 1.2, 'sine', .1, .1); tone(2093, 1.0, 'sine', .05, .1); },
    nope(){ tone(260, .12, 'triangle', .08, 0, 200); },
    hi(){ tone(880, .12, 'sine', .06); }
  };
  return {
    SFX, ac,
    get muted(){ return muted; },
    setMuted(v){ muted = !!v; set('obby_muted', muted ? '1' : '0'); if(master) master.gain.value = muted ? 0 : 1; }
  };
}
