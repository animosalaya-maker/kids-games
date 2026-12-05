/* «حلويات بوبو»: short sound effects only, made with WebAudio (no files, no music, no tunes — owner rule).
   A soft «plop» for a match (a little higher in every cascade), a whoosh for an arrow blaster, a low thump for a bomb,
   a gold twinkle for the star, a click for ice and crates, a bell when you win. Mute is remembered on this phone. */
export function makeAudio(){
  const get = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
  const set = (k, v) => { try{ localStorage.setItem(k, v); }catch(e){} };
  let ctx = null, master = null, noiseBuf = null;
  let muted = get('match_muted') === '1';
  function ac(){
    if(!ctx){
      try{ ctx = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ ctx = null; return null; }
      master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if(ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function env(g, t0, a, peak, dur){ g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), t0 + a); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur); }
  function tone(f, dur, type = 'sine', vol = .12, delay = 0, toF = 0){
    const a = ac(); if(!a || muted) return;
    const t0 = a.currentTime + Math.max(0, delay), o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if(toF) o.frequency.exponentialRampToValueAtTime(toF, t0 + dur);
    env(g, t0, Math.min(.015, dur * .3), vol, dur); o.connect(g).connect(master); o.start(t0); o.stop(t0 + dur + .05);
  }
  function noise(dur, vol, freq, q = 1, type = 'bandpass', delay = 0, toFreq = 0){
    const a = ac(); if(!a || muted) return;
    const t0 = a.currentTime + delay, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t0); if(toFreq) f.frequency.exponentialRampToValueAtTime(toFreq, t0 + dur); f.Q.value = q;
    env(g, t0, Math.min(.03, dur * .3), vol, dur); s.connect(f).connect(g).connect(master); s.start(t0, Math.random() * .5); s.stop(t0 + dur + .05);
  }
  let popT = 0;
  const SFX = {
    tap(){ tone(620, .05, 'triangle', .07); },
    swap(){ noise(.09, .05, 1800, 1.5, 'bandpass', 0, 900); },
    nope(){ tone(300, .1, 'triangle', .08, 0, 220); tone(300, .1, 'triangle', .06, .12, 220); },
    pop(n){ const a = ac(); if(!a || a.currentTime - popT < .05) return; popT = a.currentTime; const f = 520 * Math.pow(1.12, Math.min(8, (n || 1) - 1)); tone(f, .09, 'sine', .11, 0, f * 1.6); tone(f * 2, .05, 'triangle', .03, .02); },
    line(){ noise(.32, .09, 700, .9, 'bandpass', 0, 4200); },
    bomb(){ tone(140, .35, 'sine', .2, 0, 50); noise(.3, .1, 500, .7, 'lowpass', 0, 120); },
    star(){ for(let i = 0; i < 6; i++) tone(1320 + i * 190, .12, 'sine', .05, i * .05); noise(.4, .04, 6000, 2, 'bandpass'); },
    made(){ tone(880, .08, 'triangle', .07); tone(1320, .12, 'triangle', .06, .07); },
    ice(){ noise(.07, .07, 5200, 4, 'bandpass'); tone(2200, .05, 'sine', .03); },
    crate(){ tone(180, .08, 'square', .05, 0, 120); noise(.06, .07, 900, 2, 'bandpass'); },
    acorn(){ tone(400, .25, 'sine', .1, 0, 900); tone(900, .12, 'sine', .05, .2); },
    shuffle(){ for(let i = 0; i < 5; i++) noise(.06, .05, 1400 + i * 300, 2, 'bandpass', i * .06); },
    booster(){ tone(660, .1, 'triangle', .08); tone(990, .14, 'triangle', .07, .08); },
    bonus(){ tone(1046, .1, 'sine', .06); },
    win(){ for(let i = 0; i < 8; i++) noise(.06, .05, 5000 + i * 300, 3, 'bandpass', i * .05); tone(1568, 1, 'sine', .1, .1); tone(2093, .8, 'sine', .05, .25); },
    lose(){ tone(440, .25, 'sine', .08, 0, 330); tone(330, .35, 'sine', .07, .22, 260); },
    starOn(i){ tone(1046 * Math.pow(1.26, i), .25, 'sine', .09); noise(.15, .04, 6000, 2, 'bandpass'); },
    coin(){ tone(1320, .1, 'square', .035); tone(1760, .18, 'square', .03, .08); }
  };
  return {
    SFX, ac,
    get muted(){ return muted; },
    setMuted(v){ muted = !!v; set('match_muted', muted ? '1' : '0'); if(master) master.gain.value = muted ? 0 : 1; }
  };
}
