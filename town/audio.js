/* «بلدة بوبو»: short sound effects only, made with WebAudio (no files). No music, no tunes (owner rule).
   Mute is remembered on this phone. */
export function makeAudio(){
  const get = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
  const set = (k, v) => { try{ localStorage.setItem(k, v); }catch(e){} };
  let ctx = null, master = null, noiseBuf = null;
  let muted = get('town_muted') === '1';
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
    step(){ noise(.05, .022, 900, 1.2, 'bandpass'); },
    ding(){ tone(1320, .6, 'sine', .1); },
    bell(){ tone(988, .45, 'sine', .12); tone(784, .6, 'sine', .12, .32); },                 // doorbell «ding… dong»
    door(){ noise(.18, .06, 300, 1, 'lowpass'); },
    lock(){ noise(.05, .08, 2400, 3, 'bandpass'); noise(.05, .06, 1800, 3, 'bandpass', .08); },
    horn(){ tone(330, .28, 'square', .05); tone(415, .28, 'square', .04); },
    siren(){ tone(700, .35, 'triangle', .06, 0, 1000); tone(1000, .35, 'triangle', .06, .35, 700); },
    engine(){ noise(.4, .06, 200, 1, 'lowpass', 0, 500); },
    sparkle(){ for(let i = 0; i < 5; i++) tone(1800 + i * 260, .18, 'sine', .04, i * .05); },
    whistle(){ tone(2300, .35, 'sine', .07); noise(.35, .02, 2300, 8, 'bandpass'); },
    spray(){ noise(.35, .06, 2600, .6, 'highpass'); },
    pop(){ tone(900, .06, 'sine', .07, 0, 300); },
    beep(){ tone(1900, .09, 'square', .04); },
    shutter(){ noise(.05, .1, 3000, 1, 'highpass'); noise(.06, .07, 1500, 1, 'bandpass', .06); },
    yum(){ tone(420, .12, 'sine', .07, 0, 520); tone(520, .14, 'sine', .07, .14, 380); },
    clap(){ noise(.05, .09, 1800, 1, 'bandpass'); },
    whoosh(){ noise(.6, .06, 500, .8, 'bandpass', 0, 2200); },
    ring(){ for(let i = 0; i < 4; i++) tone(1400, .05, 'square', .03, i * .08); },
    give(){ tone(660, .1, 'sine', .07); tone(990, .16, 'sine', .07, .1); },
    hi(){ tone(880, .12, 'sine', .06); },
    coin(){ tone(1568, .12, 'square', .04); tone(2093, .25, 'square', .04, .08); },
    nope(){ tone(260, .12, 'triangle', .08, 0, 200); },
    swish(){ noise(.25, .04, 1200, .7, 'bandpass', 0, 600); }
  };
  return {
    SFX, ac,
    get muted(){ return muted; },
    setMuted(v){ muted = !!v; set('town_muted', muted ? '1' : '0'); if(master) master.gain.value = muted ? 0 : 1; }
  };
}
