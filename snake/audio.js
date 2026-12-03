/* «ثعابين بوبو»: short sound effects only, made with WebAudio (no files). No music, no tunes (owner rule):
   a soft «pop» when you eat a dot, a «whoosh» for the boost, a sparkle when a snake flies into dots and when you come back,
   a bell at the end of the round. Mute is remembered on this phone. */
export function makeAudio(){
  const get = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
  const set = (k, v) => { try{ localStorage.setItem(k, v); }catch(e){} };
  let ctx = null, master = null, noiseBuf = null;
  let muted = get('snake_muted') === '1';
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
  let eatT = 0, boostT = 0;
  const SFX = {
    tap(){ tone(560, .06, 'triangle', .08); },
    eat(){ const a = ac(); if(!a) return; if(a.currentTime - eatT < .07) return; eatT = a.currentTime; tone(700, .07, 'sine', .07, 0, 1100); },
    boost(){ const a = ac(); if(!a) return; if(a.currentTime - boostT < .35) return; boostT = a.currentTime; noise(.35, .06, 500, .8, 'bandpass', 0, 1600); },
    fly(){ for(let i = 0; i < 7; i++) noise(.06, .05, 4200 + i * 350, 3, 'bandpass', i * .045); noise(.4, .06, 900, .7, 'bandpass', 0, 2400); },
    respawn(){ tone(500, .22, 'sine', .08, 0, 1000); noise(.25, .03, 5000, 2, 'bandpass', .05); },
    coin(){ tone(1320, .12, 'square', .04); tone(1760, .2, 'square', .035, .08); },
    end(){ for(let i = 0; i < 10; i++) noise(.06, .05, 5000 + i * 300, 3, 'bandpass', i * .05); tone(1568, 1.2, 'sine', .1, .1); },
    nope(){ tone(260, .12, 'triangle', .08, 0, 200); },
    hi(){ tone(880, .12, 'sine', .06); }
  };
  return {
    SFX, ac,
    get muted(){ return muted; },
    setMuted(v){ muted = !!v; set('snake_muted', muted ? '1' : '0'); if(master) master.gain.value = muted ? 0 : 1; }
  };
}
