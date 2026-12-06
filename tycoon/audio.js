/* «بوبو المشهور»: short sound effects only, made with WebAudio (no files). No music, no tunes (owner rule):
   a soft camera «click» when Bobo films, a «tink» when coins land, a «ka-ching» for a new thing, a little voice for each pet,
   a sparkle and a bell for a new trophy, a «pop» for the gift box. Mute is remembered on this phone. */
export function makeAudio(){
  const get = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
  const set = (k, v) => { try{ localStorage.setItem(k, v); }catch(e){} };
  let ctx = null, master = null, noiseBuf = null;
  let muted = get('tycoon_muted') === '1';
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
  let tapT = 0, coinT = 0;
  const SFX = {
    tap(){ tone(560, .06, 'triangle', .07); },
    film(){ const a = ac(); if(!a) return; if(a.currentTime - tapT < .06) return; tapT = a.currentTime; noise(.05, .08, 3200, 2, 'bandpass'); noise(.04, .05, 1800, 2, 'bandpass', .05); },
    coin(){ const a = ac(); if(!a) return; if(a.currentTime - coinT < .09) return; coinT = a.currentTime; tone(1480, .09, 'square', .025); },
    buy(){ tone(1320, .12, 'square', .04); tone(1760, .22, 'square', .035, .08); noise(.3, .03, 5200, 2, 'bandpass', .05); },
    nope(){ tone(260, .12, 'triangle', .08, 0, 200); },
    cat(){ tone(780, .28, 'sine', .07, 0, 520); },
    dog(){ noise(.12, .08, 500, 1.2); tone(320, .12, 'triangle', .07, 0, 210); },
    parrot(){ tone(1500, .07, 'sine', .06, 0, 2300); tone(1600, .07, 'sine', .06, .1, 2400); },
    turtle(){ tone(380, .16, 'sine', .07, 0, 620); },
    rabbit(){ tone(900, .08, 'sine', .06, 0, 1300); tone(1000, .08, 'sine', .05, .1, 1400); },
    pony(){ noise(.18, .06, 700, 1.5, 'bandpass', 0, 400); tone(520, .2, 'triangle', .06, 0, 380); },
    panda(){ tone(300, .2, 'sine', .08, 0, 420); },
    friend(){ tone(660, .1, 'sine', .06, 0, 900); },
    topic(){ noise(.35, .05, 500, .8, 'bandpass', 0, 1800); for(let i = 0; i < 5; i++) noise(.06, .04, 4200 + i * 400, 3, 'bandpass', .1 + i * .05); },
    star(){ for(let i = 0; i < 10; i++) noise(.06, .05, 5000 + i * 300, 3, 'bandpass', i * .05); tone(1568, 1.2, 'sine', .1, .1); },
    gift(){ noise(.12, .1, 900, 1, 'bandpass', 0, 300); for(let i = 0; i < 7; i++) noise(.06, .05, 4200 + i * 350, 3, 'bandpass', .1 + i * .045); },
    whoosh(){ noise(.3, .05, 600, .8, 'bandpass', 0, 2000); }
  };
  return {
    SFX, ac,
    get muted(){ return muted; },
    setMuted(v){ muted = !!v; set('tycoon_muted', muted ? '1' : '0'); if(master) master.gain.value = muted ? 0 : 1; }
  };
}
