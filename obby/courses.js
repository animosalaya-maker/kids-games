/* «أوبي بوبو» — the 8 courses. Pure data: makeCourse(id) builds the list of blocks of one course (same on every phone:
   a seeded random, so kids running the same course online jump on the same blocks).
   Each course is a line of stages; every stage starts on a checkpoint pad with a flag and ends on the next one.
   The last pad is the trophy pad. Each course uses one or two main colours only.
   Block: { x, y, z (centre), w, h, d (size), t (type), c (colour), s (stage) } plus, by type:
     'solid'                     a plain block
     'cp'   i                    checkpoint pad i (0 = start)
     'end'                       the trophy pad
     'kill'                      a red brick: touching it sends you back to the checkpoint
     'pad'  vy                   a jump pad: landing on it throws you up
     'fall'                      a block that shakes and drops after you step on it, then comes back
     'blink' on, off, ph         a block that is there for `on` s, away for `off` s (one clock for everyone)
     'move' ax, amp, per, ph     a block sliding along axis ax ('x','y','z') by ±amp, period per s
     'spin' r, arms, sp, bh      a red bar turning around (x, z) at height y; radius r, `arms` bars, sp rad/s, bar thickness bh
   Water is at y = 0 under everything. */

export const COURSES = [
  { id:'clouds', e:'☁️', n:['درج الغيوم', 'Cloud Stairs', 'Bulut Merdiveni'], c1:'#4fb3f6', c2:'#d9f0ff', stages:25,
    sub:['اطلع الدرج لفوق الغيوم', 'Climb the stairs above the clouds', 'Bulutların üstüne merdiven çık'] },
  { id:'sea', e:'🌊', n:['بلاطات البحر', 'Sea Tiles', 'Deniz Taşları'], c1:'#13a89e', c2:'#8ff0e0', stages:25,
    sub:['نط عالبلاطات فوق البحر', 'Hop on the tiles over the sea', 'Denizin üstündeki taşlara zıpla'] },
  { id:'lava', e:'🌋', n:['أرض الحمم', 'Lava Floor', 'Lav Zemini'], c1:'#ff7a1a', c2:'#ffd23f', stages:25,
    sub:['البلوك الأحمر بيرجّعك! نط فوقه', 'Red bricks send you back! Jump over them', 'Kırmızı tuğla geri gönderir! Üstünden atla'] },
  { id:'spin', e:'🌀', n:['العصي الدوّارة', 'Spinning Bars', 'Dönen Çubuklar'], c1:'#7d4ff0', c2:'#cdb8ff', stages:20,
    sub:['نط فوق العصاية لما توصلك', 'Jump over the bar when it comes', 'Çubuk gelince üstünden atla'] },
  { id:'fall', e:'💨', n:['البلاطات الهاربة', 'Vanishing Blocks', 'Kaybolan Bloklar'], c1:'#ff5c9d', c2:'#ffc6dd', stages:25,
    sub:['بسرعة! البلاطة بتوقع بعد ما تدوس عليها', 'Quick! The blocks drop after you step on them', 'Çabuk! Bloklar basınca düşer'] },
  { id:'move', e:'🛸', n:['المنصّات الطايرة', 'Moving Platforms', 'Hareketli Platformlar'], c1:'#2fae5a', c2:'#b6efc6', stages:22,
    sub:['استنّى المنصّة واركب عليها', 'Wait for the platform and ride it', 'Platformu bekle ve bin'] },
  { id:'tower', e:'🗼', n:['برج السما', 'Sky Tower', 'Gökyüzü Kulesi'], c1:'#e8a400', c2:'#fff0b8', stages:32,
    sub:['لفّ حوالين البرج لحتى توصل للسما', 'Go round and round the tower up to the sky', 'Kulenin etrafında dönerek göğe çık'] },
  { id:'bounce', e:'🦘', n:['النطّاطات', 'Jump Pads', 'Zıplama Pedleri'], c1:'#3f5cf0', c2:'#c3ccff', stages:22,
    sub:['النطّاطة الصفرا بتطيّرك لفوق', 'The yellow pads throw you up high', 'Sarı pedler seni yükseğe fırlatır'] }
];
export const COURSE_IDS = COURSES.map(c => c.id);
export const KILL_C = 0xff3b30, PAD_C = 0xffd23f, BAR_C = 0xff4a3d;
const COLS = {
  clouds:[0xffffff, 0x8fd0ff], sea:[0x22c3b3, 0xe6fffa], lava:[0xff9a3d, 0xffd04d], spin:[0x8a5cf0, 0xe0d3ff],
  fall:[0xff6fa8, 0xffe1ee], move:[0x3fbf6a, 0xd2f7dc], tower:[0xf5b700, 0xfff4cc], bounce:[0x5571ff, 0xdbe1ff]
};

function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = s => { let h = 2166136261; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
// heading 0 = -z (forward), 1 = +x (right), 2 = +z, 3 = -x
const FW = [[0, -1], [1, 0], [0, 1], [-1, 0]], RT = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export function makeCourse(id){
  const C = COURSES.find(c => c.id === id) || COURSES[0];
  const R = rng(hash('bobo-obby-' + C.id)), rr = (a, b) => a + (b - a) * R(), pick = a => a[Math.floor(R() * a.length)];
  const [CA, CB] = COLS[C.id];
  const blocks = [], cps = [], deco = [];
  let x = 0, y = 3, z = 0, h = 0, stage = 0, alt = 0;
  // local (forward f, right r) → world offset
  const wx = (f, r) => FW[h][0] * f + RT[h][0] * r, wz = (f, r) => FW[h][1] * f + RT[h][1] * r;
  // a block whose near edge is `gap` ahead of the cursor (the far edge of the last block), centred `lat` to the right, top at y + dy
  function put(gap, dy, lat, sf, sr, th, o){
    const cf = gap + sf / 2, top = y + dy;
    const b = Object.assign({ x:x + wx(cf, lat), y:top - th / 2, z:z + wz(cf, lat), w:h % 2 ? sf : sr, h:th, d:h % 2 ? sr : sf, t:'solid', c:(alt++ % 2) ? CB : CA, s:stage }, o || {});
    blocks.push(b);
    return b;
  }
  // move the cursor to the far edge of a block
  function past(b, extra = 0){ const sf = h % 2 ? b.w : b.d; x = b.x + FW[h][0] * (sf / 2 + extra); z = b.z + FW[h][1] * (sf / 2 + extra); y = b.y + b.h / 2; }
  // a block placed and walked past (the path goes on from its far edge; the line follows its centre)
  function step(gap, dy, lat, sf, sr, o, th = .8){ const b = put(gap, dy, lat, sf, sr, th, o); past(b); return b; }
  // checkpoint pad (4×4) with its flag; turn = new heading after the pad
  function pad(gap, dy, turn, end){
    const size = end ? 7 : 4;
    const b = put(gap, dy, 0, size, size, 1.2, { t:end ? 'end' : 'cp', i:cps.length, c:end ? 0xffd23f : 0xf4f6fb });
    cps.push({ x:b.x, y:b.y + b.h / 2, z:b.z, h, i:cps.length, b });
    const cx = b.x, cz = b.z; y = b.y + b.h / 2;
    if(turn != null) h = turn;
    x = cx + FW[h][0] * size / 2; z = cz + FW[h][1] * size / 2;
    return b;
  }

  /* ---------- the stage makers (d = 0..1 difficulty) ---------- */
  const SEG = {
    clouds(d, s){
      const n = 4 + (s % 3);
      if(s % 5 === 4 && d > .2){ step(1.6, .6, 0, 5, Math.max(.7, 1.1 - d * .3)); step(1.4 + d, .6, 0, 2, 2); return; }
      for(let i = 0; i < n; i++){
        const lat = (i % 2 ? 1 : -1) * rr(.3, .5 + d * 1.1);
        step(rr(1.1, 1.5) + d * 1.1, rr(.45, .75) + d * .25, lat, Math.max(1.2, 2.2 - d * .9), Math.max(1.2, 2.6 - d * 1.2));
      }
    },
    sea(d, s){
      const n = 5 + (s % 3), base = 2.2;
      for(let i = 0; i < n; i++){
        const want = base + Math.sin((s * 7 + i) * .9) * .9, dy = Math.max(-.7, Math.min(.7, want - y));
        const sz = Math.max(1.2, 1.9 - d * .7), blink = d > .25 && i > 0 && R() < .25 + d * .35;
        step(rr(1.2, 1.8) + d * .9, dy, (i % 2 ? 1 : -1) * rr(.4, 1.2 + d), sz, sz, blink ? { t:'blink', on:2.6 - d * .6, off:1.3, ph:rr(0, 3), c:0x7ee8de } : null, .6);
      }
    },
    lava(d, s){
      if(s % 2 === 0){
        // a long floor with red bricks across it: jump over each one
        const n = 2 + Math.floor(d * 2.5), len = Math.round((9 + Math.floor(d * 4)) * 1.3), wid = 4.2 - d * .6, fl = step(1.4, .3, 0, len, wid, null, 1);
        const deep = .65 + d * .45;   // a little more room between the red strips than before
        for(let i = 0; i < n; i++){
          const f = (i + 1) * len / (n + 1) - len / 2;
          blocks.push({ x:fl.x + wx(f, 0), y:fl.y + fl.h / 2 + .15, z:fl.z + wz(f, 0), w:h % 2 ? deep : wid, h:.3, d:h % 2 ? wid : deep, t:'kill', c:KILL_C, s:stage });
        }
      } else {
        // stepping stones over a red floor
        const n = 4 + Math.floor(d * 3), floorTop = y - .4;
        const x0 = x, z0 = z, y0 = y; let total = 0; const stones = [];
        for(let i = 0; i < n; i++){ const g = rr(.85, 1.3) + d * .5, sz = Math.max(1.25, 1.8 - d * .45); stones.push([g, sz, (i % 2 ? 1 : -1) * rr(.2, .9 + d)]); total += g + sz; }
        total += 1.2;
        blocks.push({ x:x0 + wx(total / 2, 0), y:floorTop - .3, z:z0 + wz(total / 2, 0), w:h % 2 ? total : 4.6, h:.6, d:h % 2 ? 4.6 : total, t:'kill', c:KILL_C, s:stage });
        stones.forEach(([g, sz, lat], i) => step(g, y0 + Math.sin(i * 1.7) * .25 - y, lat, sz, sz, null, 1.2));
      }
    },
    spin(d, s){
      const big = 7.2, p = step(1.6, .4, 0, big, big, null, 1);
      const arms = d < .35 ? 1 : 2, sp = (1.1 + d * 1.1) * (s % 2 ? 1 : -1);
      blocks.push({ x:p.x, y:p.y + p.h / 2 + .6, z:p.z, w:.9, h:1.2, d:.9, t:'solid', c:CA, s:stage });            // the post in the middle
      blocks.push({ x:p.x, y:p.y + p.h / 2 + .5, z:p.z, w:0, h:0, d:0, t:'spin', r:3.5, arms, sp, bh:.32, ph:rr(0, 6.28), c:BAR_C, s:stage });
      if(s % 3 === 2) step(1.2, 0, 0, 3.2, Math.max(.8, 1.3 - d * .4));
    },
    fall(d, s){
      const n = 5 + (s % 3) + Math.floor(d * 2), sz = Math.max(1.3, 1.9 - d * .5);
      for(let i = 0; i < n; i++) step(rr(.5, .9) + d * .7, rr(-.15, .35), (i % 2 ? 1 : -1) * rr(.2, .6 + d * .8), sz, sz, { t:'fall' }, .5);
    },
    move(d, s){
      const kind = s % 3, per = 4.6 - d * 1.2;
      if(kind === 0){
        // a gap with a platform sliding forward and back across it
        const gap = 5.5 + d * 2, sz = Math.max(1.8, 2.6 - d * .6), dy = rr(0, .4);
        const b = put(0, dy, 0, sz, sz, .6, { t:'move', ax:h % 2 ? 'x' : 'z', amp:(gap - sz) / 2, per, ph:rr(0, 6.28) });
        // centre of its motion in the middle of the gap
        b.x += wx(gap / 2 - sz / 2, 0); b.z += wz(gap / 2 - sz / 2, 0);
        x += wx(gap, 0); z += wz(gap, 0); y += dy;
        step(0, 0, 0, 2.2, 2.2);
      } else if(kind === 1){
        // platforms sliding left and right in a line
        const n = 2 + Math.floor(d * 2);
        for(let i = 0; i < n; i++) step(rr(1, 1.5) + d * .5, rr(0, .3), 0, 2.2, 2.2 - d * .4, { t:'move', ax:h % 2 ? 'z' : 'x', amp:1.6 + d * 1.2, per:per + i * .4, ph:rr(0, 6.28) }, .6);
        step(1.2, 0, 0, 2.2, 2.2);
      } else {
        // a lift going up and down to a higher shelf
        const sz = 2.4 - d * .4, rise = 2.6 + d * .8;
        step(1.4, rise / 2, 0, sz, sz, { t:'move', ax:'y', amp:rise / 2, per:per + .8, ph:rr(0, 6.28) }, .6);
        step(1.3, rise / 2, 0, 3, 3);
      }
    },
    tower(d, s){
      // fixed length on every side of the square (13 m from pad edge to pad edge): 4 gaps of ~1.2 and 3 blocks of ~2.6 + a 1.5 end gap
      const kinds = ['solid', 'solid', d > .2 ? 'kill' : 'solid', d > .35 ? 'move' : 'solid', d > .5 ? 'fall' : 'solid', d > .6 ? 'blink' : 'solid'];
      for(let i = 0; i < 3; i++){
        const k = pick(kinds), dy = .6 + d * .3, wid = Math.max(1.1, 2.4 - d * 1.1);
        if(k === 'kill'){ const b = step(1.3, dy, 0, 2.6, 2.4, null, .8); const ks = .7; blocks.push({ x:b.x, y:b.y + b.h / 2 + .15, z:b.z, w:h % 2 ? ks : 2.4, h:.3, d:h % 2 ? 2.4 : ks, t:'kill', c:KILL_C, s:stage }); }
        else if(k === 'move') step(1.3, dy, 0, 2.6, wid, { t:'move', ax:h % 2 ? 'z' : 'x', amp:1.1, per:3.6, ph:rr(0, 6.28) }, .6);
        else if(k === 'fall') step(1.3, dy, 0, 2.6, 2.2, { t:'fall' }, .5);
        else if(k === 'blink') step(1.3, dy, 0, 2.6, 2.2, { t:'blink', on:2.4, off:1.2, ph:rr(0, 3), c:0xffe28a }, .6);
        else step(1.3, dy, 0, 2.6, wid, null, .8);
      }
    },
    bounce(d, s){
      const n = 1 + (s % 2) + Math.floor(d * 1.5);
      for(let i = 0; i < n; i++){
        step(rr(1, 1.6), rr(0, .3), 0, 1.8, 1.8, { t:'pad', vy:16, c:PAD_C }, .5);
        const rise = rr(2, 2.8) + d * .6, sz = Math.max(1.6, 2.6 - d * .8);
        step(rr(2.4, 3.2) + d * 1.2, rise, (i % 2 ? 1 : -1) * rr(0, .8), sz, sz);
      }
    }
  };

  /* ---------- build ---------- */
  pad(0, 0, null);                                         // the start pad (checkpoint 0)
  const N = C.stages;
  for(stage = 0; stage < N; stage++){
    const d = N > 1 ? stage / (N - 1) : 0;
    SEG[C.id](d, stage);
    let turn = null;
    if(C.id === 'tower') turn = (h + 1) % 4;               // a square spiral round the tower
    else if(stage % 4 === 3) turn = h === 0 ? pick([1, 3]) : 0;   // sideways now and then, never back
    const last = stage === N - 1;
    if(C.id === 'tower') pad(1.5, .5, last ? null : turn, last);
    else pad(1.4, C.id === 'sea' ? Math.max(-.5, Math.min(.5, 2.2 - y)) : .3, last ? null : turn, last);
  }
  // decoration: the tower's big column; clouds around the course
  if(C.id === 'tower'){
    const c0 = cps[0], side = Math.abs(cps[1].z - cps[0].z);
    const tx = c0.x + side / 2, tz = c0.z - side / 2, top = cps[cps.length - 1].y;
    deco.push({ k:'column', x:tx, z:tz, r:side / 2 - 5, top:top + 6, c:0xfff4cc });
  }
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y1 = 0;
  for(const b of blocks){ x0 = Math.min(x0, b.x - b.w / 2); x1 = Math.max(x1, b.x + b.w / 2); z0 = Math.min(z0, b.z - b.d / 2); z1 = Math.max(z1, b.z + b.d / 2); y1 = Math.max(y1, b.y + b.h / 2); }
  for(let i = 0; i < 40; i++){
    const cx = rr(x0 - 25, x1 + 25), cz = rr(z0 - 25, z1 + 25), cy = rr(-2, y1 + 12);
    // keep clouds off the path
    if(blocks.some(b => Math.abs(b.x - cx) < 9 && Math.abs(b.z - cz) < 9 && Math.abs(b.y - cy) < 6)) continue;
    deco.push({ k:'cloud', x:cx, y:Math.max(1.5, cy), z:cz, s:rr(1.6, 3.6) });
  }
  return { id:C.id, def:C, blocks, cps, deco, total:N, bounds:{ x0, x1, z0, z1, y1 }, colors:[CA, CB] };
}
