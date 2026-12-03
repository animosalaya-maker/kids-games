/* «بلدة بوبو» — our own town layout (x → east, z → south; north = −z).
   Central square with a fountain, a square ring road with four short spokes, public buildings you can walk into
   (each: merged walls + its own roof that hides when you are inside + a merged interior), 8 houses of different styles,
   a park with swings and slides, a lake with a beach in the south-east corner, an airport with a runway in the north-west.
   Colliders: axis-aligned boxes (with a bottom and a top, so you can walk under door lintels and stand on tables) and circles,
   in a spatial hash. Everything static is merged; trees and street lamps are instanced. */
export function makeTown(THREE, C, scene, T){
  const { Merge, G, MAT } = C;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const WORLD = 118;

  /* ---------- colliders ---------- */
  const CELL = 8, grid = new Map(), BOXES = [];
  const key = (i, j) => i * 92821 + j;
  function gridAdd(o, x0, x1, z0, z1){
    for(let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for(let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++){ const k = key(i, j); let a = grid.get(k); if(!a) grid.set(k, a = []); a.push(o); }
  }
  function addBox(x0, x1, y0, y1, z0, z1, tag){ const b = { x0:Math.min(x0, x1), x1:Math.max(x0, x1), y0, y1, z0:Math.min(z0, z1), z1:Math.max(z0, z1), tag }; BOXES.push(b); gridAdd(b, b.x0, b.x1, b.z0, b.z1); return b; }
  function addCirc(x, z, r, y1){ const c = { c:1, x, z, r, y0:0, y1 }; gridAdd(c, x - r, x + r, z - r, z + r); return c; }
  const EMPTY = [];
  const HOUSES = [];
  function near(x, z){
    const a = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || EMPTY;
    let extra = null;
    for(const h of HOUSES){ if(x > h.x0 - 2 && x < h.x1 + 2 && z > h.z0 - 2 && z < h.z1 + 2){ extra = extra || a.slice(); for(const b of h.dyn) extra.push(b); if(h.doorSolid) extra.push(h.doorBox); } }
    return extra || a;
  }

  /* ---------- merges ---------- */
  const SH = new Merge(), RD = new Merge(), WIN = new Merge(), LOW = new Merge();
  const box = (M, x0, x1, y0, y1, z0, z1, col, coll, tag) => { M.b((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), col); return coll ? addBox(x0, x1, y0, y1, z0, z1, tag) : null; };
  const flat = (x0, x1, z0, z1, y, col) => RD.b((x0 + x1) / 2, y / 2, (z0 + z1) / 2, x1 - x0, y, z1 - z0, col);
  const SPOTS = [];
  const spot = (k, x, y, z, f, o = {}) => { const s = Object.assign({ k, x, y, z, f }, o); SPOTS.push(s); return s; };

  /* ---------- ground, roads, plaza ---------- */
  const GRASS = 0x8fd46a;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color:GRASS }));
  ground.receiveShadow = true; scene.add(ground);
  const ROAD = '#5b6070', SIDE = '#d9dce4', DASH = '#ffffff';
  const ROADS = [];
  function road(x0, x1, z0, z1, ax){
    flat(x0, x1, z0, z1, .03, ROAD); ROADS.push({ x0, x1, z0, z1, ax });
    if(ax === 'x'){ for(let x = x0 + 2; x < x1 - 2; x += 5) flat(x, x + 2.2, (z0 + z1) / 2 - .1, (z0 + z1) / 2 + .1, .04, DASH); }
    else { for(let z = z0 + 2; z < z1 - 2; z += 5) flat((x0 + x1) / 2 - .1, (x0 + x1) / 2 + .1, z, z + 2.2, .04, DASH); }
  }
  const R = 42, RW = 4.5;
  // the ring (square loop) + sidewalks
  flat(-R - RW - 2, R + RW + 2, -R - RW - 2, -R + RW + 2, .02, SIDE); flat(-R - RW - 2, R + RW + 2, R - RW - 2, R + RW + 2, .02, SIDE);
  flat(-R - RW - 2, -R + RW + 2, -R - RW - 2, R + RW + 2, .02, SIDE); flat(R - RW - 2, R + RW + 2, -R - RW - 2, R + RW + 2, .02, SIDE);
  road(-R - RW, R + RW, -R - RW, -R + RW, 'x'); road(-R - RW, R + RW, R - RW, R + RW, 'x');
  road(-R - RW, -R + RW, -R + RW, R - RW, 'z'); road(R - RW, R + RW, -R + RW, R - RW, 'z');
  // spokes to the square
  road(-4, 4, -R + RW, -13, 'z'); road(-4, 4, 13, R - RW, 'z'); road(-R + RW, -13, -4, 4, 'x'); road(13, R - RW, -4, 4, 'x');
  // the airport road (north edge goes on to the west) and the runway
  flat(-112, -R - RW, -R - RW - 2, -R + RW + 2, .02, SIDE); road(-112, -R - RW, -R - RW, -R + RW, 'x');
  flat(-116, -40, -101, -85, .03, '#6a6f7d');
  for(let x = -110; x < -46; x += 8) flat(x, x + 4, -93.3, -92.7, .04, '#ffffff');
  for(const z of [-100, -86]) flat(-116, -40, z - .25, z + .25, .04, '#ffd23f');
  flat(-70, -64, -86, -70, .03, '#6a6f7d');   // taxiway from the terminal gate
  // the square
  RD.add(G.cyl, 0, .025, 0, 15, .05, 15, 0, 0, 0, '#ead9b8'); RD.add(G.cyl, 0, .03, 0, 12, .05, 12, 0, 0, 0, '#e2cda4');
  // house street paths
  // (each house adds its own path)

  /* ---------- lake and beach (south-east) ---------- */
  const LAKE = { x:86, z:84, r:22, wade:20.6 };
  RD.add(G.cyl, LAKE.x, .03, LAKE.z, LAKE.r + 8, .05, LAKE.r + 8, 0, 0, 0, '#f3dfa6');
  const waterU = { t:{ value:0 }, c1:{ value:new THREE.Color(0x2aa6e0) }, c2:{ value:new THREE.Color(0x7fd8ff) } };
  const waterMat = new THREE.ShaderMaterial({ uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog, waterU]), fog:true,
    vertexShader:'varying vec2 vw;\n#include <fog_pars_vertex>\nvoid main(){ vec4 w = modelMatrix * vec4(position, 1.0); vw = w.xz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader:'uniform float t; uniform vec3 c1; uniform vec3 c2; varying vec2 vw;\n#include <fog_pars_fragment>\nvoid main(){ float a = sin(vw.x * .5 + t * 1.3) * sin(vw.y * .45 - t * 1.1) + sin((vw.x + vw.y) * .3 + t * .7) * .5; vec3 c = mix(c1, c2, smoothstep(.4, 1.3, a)); c += vec3(.22) * smoothstep(1.2, 1.45, a); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n#include <fog_fragment>\n}' });
  waterU.t = waterMat.uniforms.t;
  const water = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r, 40).rotateX(-Math.PI / 2), waterMat); water.position.set(LAKE.x, .07, LAKE.z); scene.add(water);
  // a little wooden pier, umbrellas (one colour each) and towels on the beach
  box(SH, LAKE.x - 24, LAKE.x - 16, .1, .3, LAKE.z - 1.2, LAKE.z + 1.2, '#b07a50', false);
  for(const [dx, dz, c] of [[-14, -24, '#ff8a3d'], [4, -27, '#3a8fd0'], [-24, -12, '#ff8fb1']]){
    const x = LAKE.x + dx, z = LAKE.z + dz;
    SH.add(G.cyl, x, 1.3, z, .06, 2.6, .06, 0, 0, 0, '#ffffff'); SH.add(G.cone, x, 2.7, z, 1.6, .7, 1.6, 0, 0, 0, c);
    box(LOW, x + .6, x + 2.4, .04, .07, z - .5, z + .5, c, false); addCirc(x, z, .25, 2.6);
  }
  const isWater = (x, z, m = 0) => Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r - m;

  /* ---------- signs (canvas text: our own names) ---------- */
  function signTex(emoji, name, bg){
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x = cv.getContext('2d');
    x.fillStyle = bg; x.beginPath(); x.roundRect ? x.roundRect(4, 4, 504, 120, 28) : x.rect(4, 4, 504, 120); x.fill();
    x.lineWidth = 8; x.strokeStyle = '#ffffff'; x.stroke();
    x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '800 62px "Baloo Bhaijaan 2", Tajawal, system-ui, sans-serif';
    const tx = emoji + ' ' + name; let s = 62; while(x.measureText(tx).width > 470 && s > 30){ s -= 4; x.font = '800 ' + s + 'px "Baloo Bhaijaan 2", Tajawal, system-ui, sans-serif'; }
    x.direction = (window.I18N && I18N.dir) || 'rtl'; x.fillText(tx, 256, 68);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t;
  }
  const signGeo = new THREE.PlaneGeometry(4.6, 1.15);

  /* ---------- walls with door gaps and windows ---------- */
  const WT = .3;
  function wallsOf(M, x0, x1, z0, z1, h, col, doors, wins = true){
    const seg = (horiz, f, a0, a1, y0, y1) => horiz ? box(M, a0, a1, y0, y1, f - WT / 2, f + WT / 2, col, true) : box(M, f - WT / 2, f + WT / 2, y0, y1, a0, a1, col, true);
    const sides = { n:[true, z0, x0, x1], s:[true, z1, x0, x1], w:[false, x0, z0, z1], e:[false, x1, z0, z1] };
    for(const nm of Object.keys(sides)){
      const [horiz, f, a0, a1] = sides[nm], d = doors[nm];
      if(d){ seg(horiz, f, a0, d.c - d.w / 2, 0, h); seg(horiz, f, d.c + d.w / 2, a1, 0, h); seg(horiz, f, d.c - d.w / 2, d.c + d.w / 2, d.dh || 2.7, h); }
      else seg(horiz, f, a0, a1, 0, h);
      if(!wins) continue;
      const out = (nm === 'n' || nm === 'w') ? -1 : 1;
      for(let a = a0 + 2.2; a < a1 - 1.6; a += 3.6){
        if(d && Math.abs(a + .7 - d.c) < d.w / 2 + 1.3) continue;
        for(const o of [out, -out]){ const off = f + o * (WT / 2 + .02); if(horiz) box(WIN, a, a + 1.4, 1.3, 2.4, off - .02, off + .02, '#bfe6ff', false); else box(WIN, off - .02, off + .02, 1.3, 2.4, a, a + 1.4, '#bfe6ff', false); }
        if(horiz) box(M, a - .1, a + 1.5, 1.2, 1.3, f + out * .2 - .12, f + out * .2 + .12, '#ffffff', false); else box(M, f + out * .2 - .12, f + out * .2 + .12, 1.2, 1.3, a - .1, a + 1.5, '#ffffff', false);
      }
    }
  }

  /* ---------- public buildings ---------- */
  const BUILD = [];
  function building(o){
    const { x, z, w, d, h } = o, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
    const IN = new Merge(), RF = new Merge();
    wallsOf(SH, x0, x1, z0, z1, h, o.wall, o.doors);
    for(const [a0, a1, b0, b1] of [[x0 - .3, x1 + .3, z0 - .3, z0 + .15], [x0 - .3, x1 + .3, z1 - .15, z1 + .3], [x0 - .3, x0 + .15, z0, z1], [x1 - .15, x1 + .3, z0, z1]])
      box(SH, a0, a1, h - .3, h, b0, b1, o.trim, false);                         // top rim (walls side)
    box(IN, x0 + .15, x1 - .15, 0, .025, z0 + .15, z1 - .15, o.floor, false);
    // roof: slab + parapet + a few roof boxes
    box(RF, x0 - .2, x1 + .2, h, h + .35, z0 - .2, z1 + .2, o.roof, false);
    box(RF, x0 - .2, x1 + .2, h + .35, h + .8, z0 - .2, z0 + .1, o.trim, false); box(RF, x0 - .2, x1 + .2, h + .35, h + .8, z1 - .1, z1 + .2, o.trim, false);
    box(RF, x0 - .2, x0 + .1, h + .35, h + .8, z0 - .2, z1 + .2, o.trim, false); box(RF, x1 - .1, x1 + .2, h + .35, h + .8, z0 - .2, z1 + .2, o.trim, false);
    box(RF, x - 1.5, x + 1.5, h + .35, h + 1.4, z0 + 2, z0 + 4, '#c8ccd4', false);
    const B = { id:o.id, e:o.e, n:o.n, x, z, w, d, h, x0, x1, z0, z1, IN, RF, roof:null, int:null, door:null, tp:null };
    // the front door: sign above, a step, the teleport point outside
    const mainSide = o.main || Object.keys(o.doors)[0], dd = o.doors[mainSide];
    const ds = { n:[dd.c, z0, 0, -1], s:[dd.c, z1, 0, 1], w:[x0, dd.c, -1, 0], e:[x1, dd.c, 1, 0] }[mainSide];
    const dx = ds[2], dz = ds[3], sx = mainSide === 'n' || mainSide === 's' ? ds[0] : ds[0], sz = mainSide === 'n' || mainSide === 's' ? ds[1] : ds[1];
    B.tp = { x:sx + dx * 3, z:sz + dz * 3, f:Math.atan2(-dx, -dz) };
    B.door = { x:sx, z:sz };
    const sign = new THREE.Mesh(signGeo, new THREE.MeshBasicMaterial({ map:signTex(o.e, T(o.n[0], o.n[1], o.n[2]), o.sign), toneMapped:false }));
    sign.position.set(sx + dx * .2, Math.min(h - .6, 3.7), sz + dz * .2); sign.rotation.y = Math.atan2(dx, dz); scene.add(sign);
    o.inside && o.inside(B, IN, (x0_, x1_, y0, y1, z0_, z1_, col, coll = true) => box(IN, x0_, x1_, y0, y1, z0_, z1_, col, coll));
    B.int = new THREE.Mesh(IN.geometry(), MAT); B.int.receiveShadow = true; scene.add(B.int);
    B.roof = new THREE.Mesh(RF.geometry(), MAT); B.roof.castShadow = true; scene.add(B.roof);
    BUILD.push(B); return B;
  }
  function chair(ib, x, z, f, col){
    ib(x - .28, x + .28, 0, .45, z - .28, z + .28, col);
    const bx = -Math.sin(f) * .25, bz = -Math.cos(f) * .25;
    if(Math.abs(bz) > .1) ib(x - .28, x + .28, .45, 1.0, z + bz - .05, z + bz + .05, col, false); else ib(x + bx - .05, x + bx + .05, .45, 1.0, z - .28, z + .28, col, false);
    spot('sit', x, -.05, z, f);
  }
  function plant(ib, x, z){ ib(x - .3, x + .3, 0, .5, z - .3, z + .3, '#c2703a'); ib(x - .4, x + .4, .5, 1.3, z - .4, z + .4, '#4fb85a', false); }

  // Hospital ❤️
  building({ id:'hospital', e:'🏥', n:['المستشفى', 'Hospital', 'Hastane'], x:0, z:-66, w:28, d:18, h:5, wall:'#f4f7fb', trim:'#ff8fb1', roof:'#dfe6ef', floor:'#d8f4ea', sign:'#e8508a',
    doors:{ s:{ c:0, w:3.2 } }, inside(B, IN, ib){
      ib(-3, 3, 0, 1.1, -64, -62.8, '#ffffff'); ib(-3, 3, 1.1, 1.2, -64.2, -62.6, '#ff8fb1', false);
      for(let i = 0; i < 4; i++){ const x = -11 + i * 4.2;
        ib(x - .9, x + .9, 0, .55, -74.6, -72, '#ffffff'); ib(x - .85, x + .85, .55, .7, -74.5, -72.1, '#a6e3ff', false); ib(x - .7, x + .7, .7, .85, -74.4, -73.8, '#ffffff', false);
        ib(x + 1.6, x + 1.7, 0, 2.2, -74.6, -71.6, '#c9a6ff', false); spot('bed', x, .5, -73.3, 0, { b:'hospital' }); }
      for(let i = 0; i < 4; i++) chair(ib, 5 + i * 1.6, -59, Math.PI, '#5ed66a');
      ib(10, 13.6, 0, 2.2, -74.6, -74, '#ffffff'); for(let k = 0; k < 3; k++) ib(10.2, 13.4, .5 + k * .6, .56 + k * .6, -74.4, -74.0, '#e8304f', false);
      // a big heart on the back wall
      ib(-1, 1, 2.6, 4.4, -74.8, -74.75, '#ff8fb1', false); ib(-1.6, -.2, 3.4, 4.6, -74.82, -74.77, '#ff8fb1', false); ib(.2, 1.6, 3.4, 4.6, -74.82, -74.77, '#ff8fb1', false);
      plant(ib, -12.5, -58.5); plant(ib, 12.5, -58.5);
    } });
  // Fire station 🚒
  building({ id:'fire', e:'🚒', n:['مركز الإطفاء', 'Fire station', 'İtfaiye'], x:40, z:-64, w:20, d:16, h:5.4, wall:'#e8504f', trim:'#ffffff', roof:'#b83a40', floor:'#c8ccd4', sign:'#c22a40',
    doors:{ s:{ c:37, w:7, dh:4.2 } }, inside(B, IN, ib){
      ib(31.5, 33, 0, 2.2, -71.5, -66, '#e8304f');                  // lockers
      for(let i = 0; i < 4; i++) ib(31.4, 31.6, 1.6, 2.0, -71 + i * 1.3, -70.6 + i * 1.3, '#ffd23f', false);
      IN.add(G.cyl, 46, 2.7, -68, .1, 5.4, .1, 0, 0, 0, '#c8ccd4'); addCirc(46, -68, .15, 5.4);
      IN.add(G.cyl, 47.5, .8, -60, .8, .4, .8, Math.PI / 2, 0, 0, '#ffd23f'); ib(47, 48, 0, .4, -60.6, -59.4, '#3b3f4a');
      for(let i = 0; i < 3; i++) chair(ib, 44 + i * 1.3, -71, 0, '#3a8fd0');
      ib(36, 40, 0, .02, -70, -60, '#ffd23f', false);
    } });
  // Airport ✈️ (terminal; the runway is north of it)
  building({ id:'airport', e:'✈️', n:['المطار', 'Airport', 'Havalimanı'], x:-80, z:-62, w:24, d:14, h:5.4, wall:'#e9eef6', trim:'#3a8fd0', roof:'#cfd6e0', floor:'#f4f1ea', sign:'#3a8fd0',
    doors:{ s:{ c:-80, w:3.4 }, n:{ c:-67, w:3 } }, main:'s', inside(B, IN, ib){
      for(let i = 0; i < 3; i++){ const x = -88 + i * 4; ib(x - 1.2, x + 1.2, 0, 1.1, -66.5, -65.5, '#3a8fd0'); ib(x - 1.2, x + 1.2, .25, .3, -65.5, -64.6, '#3b3f4a', false); }
      ib(-91.5, -84.5, 2.8, 4.2, -68.85, -68.7, '#1d2230', false);
      for(let k = 0; k < 4; k++) ib(-91, -85, 3.0 + k * .3, 3.1 + k * .3, -68.9, -68.86, '#ffd23f', false);
      for(let r = 0; r < 2; r++) for(let i = 0; i < 5; i++) chair(ib, -78 + i * 1.3 + r * 0, -60.5 + r * 0 - r * 2.4, r ? 0 : Math.PI, '#ff8a3d');
      plant(ib, -91, -56); plant(ib, -69, -56);
      ib(-68.5, -65.5, 0, .02, -68.5, -66, '#ffd23f', false);
    } });
  // School 📚
  building({ id:'school', e:'🏫', n:['المدرسة', 'School', 'Okul'], x:70, z:-16, w:18, d:26, h:5, wall:'#ffd98a', trim:'#ff8a3d', roof:'#e8a04a', floor:'#d9b38a', sign:'#ff8a3d',
    doors:{ w:{ c:-16, w:3 } }, inside(B, IN, ib){
      ib(78.6, 78.8, 1.2, 3.4, -24, -14, '#2f6a4a', false); ib(78.5, 78.6, 1.1, 1.2, -24, -14, '#c8a070', false);
      ib(75, 77, 0, .8, -20, -17.5, '#8a5a2b'); chair(ib, 77.6, -18.7, -Math.PI / 2, '#3a8fd0');
      for(let r = 0; r < 3; r++) for(let c = 0; c < 3; c++){ const x = 66 + r * 2.6, z = -24 + c * 3; ib(x - .5, x + .5, 0, .72, z - .7, z + .7, '#c9a070'); chair(ib, x - 1.0, z, Math.PI / 2, ['#e8304f', '#3a8fd0', '#5ed66a'][c]); }
      ib(61.3, 62.4, 0, 2.2, -5, -1.5, '#8a5a2b'); for(let k = 0; k < 4; k++) ib(61.4, 62.5, .3 + k * .5, .7 + k * .5, -4.8, -1.7, '#3a8fd0', false);
      IN.add(G.sph, 76, 1.2, -6, .5, .5, .5, 0, 0, 0, '#3a8fd0'); ib(75.8, 76.2, 0, .8, -6.2, -5.8, '#8a5a2b');
    } });
  // Police station 👮
  building({ id:'police', e:'👮', n:['مركز الشرطة', 'Police station', 'Polis merkezi'], x:-70, z:-16, w:18, d:16, h:5, wall:'#cfe0ff', trim:'#2b3f8f', roof:'#9ab0d8', floor:'#e4e8f2', sign:'#2b3f8f',
    doors:{ e:{ c:-16, w:3 } }, inside(B, IN, ib){
      ib(-66, -64.8, 0, 1.1, -21, -11, '#2b3f8f'); ib(-66.2, -64.6, 1.1, 1.2, -21, -11, '#e9eef6', false);
      for(let i = 0; i < 2; i++){ const z = -20 + i * 6; ib(-76, -73.5, 0, .75, z - .8, z + .8, '#8a5a2b'); chair(ib, -77, z, Math.PI / 2, '#3b3f4a'); }
      ib(-78.8, -78.6, 1.0, 3.0, -16, -11, '#f4e1b0', false); ib(-78.8, -78.55, 1.4, 1.8, -15, -13.5, '#3a8fd0', false); ib(-78.8, -78.55, 2.1, 2.6, -13, -12, '#ff8a3d', false);
      for(let i = 0; i < 4; i++) ib(-74 + i * .9, -73.2 + i * .9, 0, 2, -23.8, -23, '#9ab0d8');
      for(let i = 0; i < 3; i++) chair(ib, -70 + i * 1.3, -9.5, Math.PI, '#3a8fd0');
      plant(ib, -78, -9);
    } });
  // Supermarket 🛒 (inside the ring, north-west)
  building({ id:'market', e:'🛒', n:['السوبرماركت', 'Supermarket', 'Süpermarket'], x:-24, z:-24, w:20, d:16, h:4.8, wall:'#bff0c8', trim:'#2f9c55', roof:'#8fd0a0', floor:'#f6f6f2', sign:'#2f9c55',
    doors:{ s:{ c:-20, w:3.4 } }, inside(B, IN, ib){
      const fam = ['#e8304f', '#ffd23f', '#5ed66a', '#3a8fd0'];
      for(let i = 0; i < 4; i++){ const x = -31 + i * 3.4; ib(x - .5, x + .5, 0, 1.8, -30, -23, '#e9eef6');
        for(let k = 0; k < 3; k++) for(let j = 0; j < 6; j++) for(const s of [-1, 1]) ib(x + s * .35 - .15, x + s * .35 + .15, .3 + k * .55, .6 + k * .55, -29.6 + j * 1.1, -29.0 + j * 1.1, fam[i], false); }
      ib(-17, -15, 0, 2.2, -31.5, -26, '#ffffff'); ib(-15.05, -14.95, .4, 2.0, -31.2, -26.3, '#bfe6ff', false);
      for(let i = 0; i < 2; i++){ const x = -28 + i * 4.5; ib(x - .5, x + .5, 0, .95, -19.6, -17.6, '#2f9c55'); ib(x - .45, x + .45, .95, 1.0, -19.6, -17.6, '#3b3f4a', false); }
      ib(-33, -32.2, 0, .9, -19, -17.4, '#c8ccd4');
    } });
  // Café ☕ (inside the ring, north-east)
  building({ id:'cafe', e:'☕', n:['المقهى', 'Café', 'Kafe'], x:24, z:-24, w:16, d:14, h:4.5, wall:'#f6d8c0', trim:'#8a5a2b', roof:'#c98a5a', floor:'#e8c9a0', sign:'#8a5a2b',
    doors:{ s:{ c:24, w:3 } }, inside(B, IN, ib){
      ib(17, 26, 0, 1.1, -30.6, -29.4, '#8a5a2b'); ib(17, 26, 1.1, 1.18, -30.7, -29.3, '#f4f1ea', false);
      ib(19, 21.5, 1.18, 1.7, -30.4, -29.6, '#cfe9ff', false); for(let k = 0; k < 3; k++) IN.add(G.cyl, 19.6 + k * .8, 1.35, -30, .25, .2, .25, 0, 0, 0, ['#ff8fb1', '#fff4e0', '#ffd23f'][k]);
      ib(23, 24, 1.18, 1.9, -30.5, -29.9, '#3b3f4a', false);
      ib(17.5, 25.5, 2.4, 3.6, -30.84, -30.8, '#5a3418', false);
      for(const [tx, tz] of [[20, -25], [28, -25], [20, -20.5], [28, -20.5]]){
        IN.add(G.cyl, tx, .72, tz, .7, .06, .7, 0, 0, 0, '#ffffff'); IN.add(G.cyl, tx, .36, tz, .08, .72, .08, 0, 0, 0, '#5a3418'); addCirc(tx, tz, .7, .75);
        chair(ib, tx - 1.2, tz, Math.PI / 2, '#ff8a3d'); chair(ib, tx + 1.2, tz, -Math.PI / 2, '#ff8a3d'); }
      plant(ib, 30.5, -30); plant(ib, 30.5, -18);
    } });

  /* ---------- the park (south-east inside the ring): swings, slides, sandbox, benches ---------- */
  const PARK = { x0:8, x1:36, z0:8, z1:36 };
  flat(PARK.x0, PARK.x1, PARK.z0, PARK.z1, .025, '#7cc45a');
  const fenceSeg = (x0, x1, z0, z1) => { box(SH, x0, x1, 0, .6, z0, z1, '#ffffff', true); };
  fenceSeg(PARK.x0, PARK.x0 + 10, PARK.z0 - .1, PARK.z0 + .1); fenceSeg(PARK.x0 + 14, PARK.x1, PARK.z0 - .1, PARK.z0 + .1);
  fenceSeg(PARK.x0 - .1, PARK.x0 + .1, PARK.z0, PARK.z0 + 10); fenceSeg(PARK.x0 - .1, PARK.x0 + .1, PARK.z0 + 14, PARK.z1);
  fenceSeg(PARK.x1 - .1, PARK.x1 + .1, PARK.z0, PARK.z1 - 14); fenceSeg(PARK.x1 - .1, PARK.x1 + .1, PARK.z1 - 10, PARK.z1);
  fenceSeg(PARK.x0, PARK.x1 - 14, PARK.z1 - .1, PARK.z1 + .1); fenceSeg(PARK.x1 - 10, PARK.x1, PARK.z1 - .1, PARK.z1 + .1);
  for(const sx of [13, 20]){
    for(const s of [-1, 1]){ SH.add(G.box, sx + s * 2.2, 1.4, 27, .18, 2.9, .18, 0, 0, s * .12, '#ff8a3d'); SH.add(G.box, sx + s * 2.2, 1.4, 29, .18, 2.9, .18, 0, 0, s * .12, '#ff8a3d'); addCirc(sx + s * 2.3, 27, .2, 2.8); addCirc(sx + s * 2.3, 29, .2, 2.8); }
    SH.add(G.box, sx, 2.8, 28, 4.8, .16, 2.3, 0, 0, 0, '#ff8a3d');
    for(const s of [-1, 1]){ const x = sx + s * 1; for(const c of [-.3, .3]) SH.add(G.box, x + c, 1.68, 28, .03, 2.2, .03, 0, 0, 0, '#c8ccd4'); SH.add(G.box, x, .55, 28, .8, .08, .45, 0, 0, 0, '#e8304f'); spot('swing', x, .05, 28, Math.PI, { pv:2.8 }); }
  }
  function slide(x, z){
    box(SH, x - .7, x + .7, 2.0, 2.15, z - 1, z + .2, '#3a8fd0', true);
    for(const s of [-1, 1]){ SH.b(x + s * .7, 1.1, z - 1, .12, 2.3, .12, '#3a8fd0'); SH.b(x + s * .7, 1.1, z + .2, .12, 2.3, .12, '#3a8fd0'); }
    for(let k = 0; k < 5; k++) SH.b(x, .35 + k * .4, z - 1.1, 1.3, .06, .1, '#ffd23f');
    SH.add(G.box, x, 1.15, z + 1.85, 1.1, .1, 3.6, Math.atan2(1.85, 3.2), 0, 0, '#ffd23f');
    for(const s of [-1, 1]) SH.add(G.box, x + s * .55, 1.3, z + 1.85, .08, .3, 3.6, Math.atan2(1.85, 3.2), 0, 0, '#ffd23f');
    addBox(x - .75, x + .75, 0, 2.0, z - 1.05, z + .25);
    spot('slide', x, 0, z - 1.8, 0, { top:{ x, y:2.15, z:z - .3 }, end:{ x, y:0, z:z + 3.9 } });
  }
  slide(30, 14); slide(30, 24);
  box(SH, 11, 17, 0, .3, 11, 11.3, '#c98a5a', true); box(SH, 11, 17, 0, .3, 16.7, 17, '#c98a5a', true); box(SH, 11, 11.3, 0, .3, 11, 17, '#c98a5a', true); box(SH, 16.7, 17, 0, .3, 11, 17, '#c98a5a', true);
  flat(11.3, 16.7, 11.3, 16.7, .1, '#f3dfa6');
  function bench(x, z, f){
    const c = Math.abs(Math.sin(f)) > .5;
    if(!c){ box(SH, x - 1, x + 1, 0, .45, z - .3, z + .3, '#b07a50', true); const bz = z - Math.cos(f) * .3; box(SH, x - 1, x + 1, .45, .95, bz - .05, bz + .05, '#b07a50', false); spot('sit', x - .5, -.05, z, f); spot('sit', x + .5, -.05, z, f); }
    else { box(SH, x - .3, x + .3, 0, .45, z - 1, z + 1, '#b07a50', true); const bx = x - Math.sin(f) * .3; box(SH, bx - .05, bx + .05, .45, .95, z - 1, z + 1, '#b07a50', false); spot('sit', x, -.05, z - .5, f); spot('sit', x, -.05, z + .5, f); }
  }
  bench(22, 12, 0); bench(22, 33, Math.PI); bench(11, 22, Math.PI / 2);
  for(const [x, z, c] of [[24, 20, '#ff8fb1'], [18, 20, '#ffd23f']]){ box(SH, x - 1.4, x + 1.4, 0, .35, z - 1.4, z + 1.4, '#c98a5a', true); for(let i = 0; i < 6; i++) LOW.add(G.sph, x - .8 + (i % 3) * .8, .5, z - .4 + Math.floor(i / 3) * .8, .3, .25, .3, 0, 0, 0, c); }

  /* ---------- the square: fountain and benches ---------- */
  SH.add(G.cyl, 0, .35, 0, 4.2, .7, 4.2, 0, 0, 0, '#e9eef6'); addCirc(0, 0, 4.2, .7);
  RD.add(G.cyl, 0, .66, 0, 3.8, .04, 3.8, 0, 0, 0, '#6fd2ff');
  SH.add(G.cyl, 0, 1.3, 0, .5, 2, .5, 0, 0, 0, '#e9eef6'); SH.add(G.cyl, 0, 2.3, 0, 1.5, .25, 1.5, 0, 0, 0, '#e9eef6'); SH.add(G.cyl, 0, 2.45, 0, 1.3, .04, 1.3, 0, 0, 0, '#6fd2ff');
  for(let i = 0; i < 4; i++){ const a = i * Math.PI / 2 + Math.PI / 4, x = Math.sin(a) * 9, z = Math.cos(a) * 9; const f = Math.atan2(-x, -z); bench(x, z, Math.abs(Math.sin(f)) > .5 ? Math.sign(-x) * Math.PI / 2 : (-z > 0 ? 0 : Math.PI)); }
  const fountainJet = new THREE.Mesh(new THREE.ConeGeometry(.55, 1.4, 10, 1, true), new THREE.MeshLambertMaterial({ color:0xbfeaff, transparent:true, opacity:.7, emissive:0x2a6a8a }));
  fountainJet.position.set(0, 3.1, 0); scene.add(fountainJet);

  /* ---------- the town garden (south-west inside the ring): bus stop, picnic tables, flowers ---------- */
  flat(-36, -8, 8, 36, .025, '#86cf62');
  box(SH, -30, -24, 2.6, 2.75, 36.8, 38.6, '#3a8fd0', false); for(const x of [-29.8, -24.2]) box(SH, x - .08, x + .08, 0, 2.6, 38.2, 38.4, '#c8ccd4', true);
  box(SH, -30, -24, 0, 2.5, 38.45, 38.55, '#cfe9ff', true); bench(-27, 37.6, 0);
  for(const [x, z] of [[-28, 18], [-17, 26]]){ box(SH, x - 1.2, x + 1.2, .7, .8, z - .6, z + .6, '#b07a50', true); box(SH, x - 1.1, x - .9, 0, .7, z - .1, z + .1, '#8a5a2b', false); box(SH, x + .9, x + 1.1, 0, .7, z - .1, z + .1, '#8a5a2b', false);
    for(const s of [-1, 1]){ box(SH, x - 1.2, x + 1.2, 0, .45, z + s * 1 - .2, z + s * 1 + .2, '#b07a50', true); spot('sit', x - .5, -.05, z + s * 1, s > 0 ? Math.PI : 0); spot('sit', x + .5, -.05, z + s * 1, s > 0 ? Math.PI : 0); } }
  for(const [x, z, c] of [[-14, 14, '#ff8fb1'], [-30, 30, '#ffd23f'], [-22, 12, '#e8304f']]){ box(SH, x - 1.2, x + 1.2, 0, .35, z - 1.2, z + 1.2, '#c98a5a', true); for(let i = 0; i < 4; i++) LOW.add(G.sph, x - .45 + (i % 2) * .9, .5, z - .45 + Math.floor(i / 2) * .9, .3, .25, .3, 0, 0, 0, c); }

  /* ---------- houses (8, different styles); the walls are their own mesh so they can be painted ---------- */
  const PAINT = ['#f6e7c8', '#ffd0dc', '#cfe9ff', '#d6f5c8', '#fff3a6', '#e6d4ff', '#ffd2a6', '#ffffff', '#c8ccd4', '#a6e3ff'];
  const HDEF = [
    { x:-84, z:60, face:'n', st:0 }, { x:-60, z:60, face:'n', st:1 }, { x:-36, z:60, face:'n', st:2 }, { x:-12, z:60, face:'n', st:3 },
    { x:12, z:60, face:'n', st:4 }, { x:36, z:60, face:'n', st:5 }, { x:-68, z:16, face:'e', st:6 }, { x:-68, z:36, face:'e', st:7 }
  ];
  const ROOFC = ['#c2502a', '#3b3f4a', '#2f78b4', '#8a5a2b', '#2f9c55', '#e8504f', '#7d5cff', '#ff8a3d'];
  const HNAME = [['بيت التوت', 'Berry House', 'Dut Evi'], ['البيت الحديث', 'Modern House', 'Modern Ev'], ['بيت البرندة', 'Porch House', 'Verandalı Ev'], ['البيت الطويل', 'Tall House', 'Uzun Ev'],
    ['البيت العريض', 'Wide House', 'Geniş Ev'], ['بيت الشبابيك', 'Window House', 'Pencereli Ev'], ['بيت المزرعة', 'Farm House', 'Çiftlik Evi'], ['بيت البرج', 'Tower House', 'Kule Ev']];
  HDEF.forEach((hd, i) => {
    const w = hd.st === 4 ? 13 : hd.st === 3 ? 9 : 11, d = 10, h = hd.st === 3 ? 4.2 : 3.6;
    const W2 = hd.face === 'n' ? w : d, D2 = hd.face === 'n' ? d : w;
    const x0 = hd.x - W2 / 2, x1 = hd.x + W2 / 2, z0 = hd.z - D2 / 2, z1 = hd.z + D2 / 2;
    const WM = new Merge(), RF = new Merge(), IN = new Merge();
    const side = hd.face, dc = side === 'n' ? hd.x : hd.z;
    wallsOf(WM, x0, x1, z0, z1, h, '#ffffff', { [side]:{ c:dc, w:1.6, dh:2.5 } });
    box(IN, x0 + .15, x1 - .15, 0, .03, z0 + .15, z1 - .15, ['#d9b38a', '#e9eef6', '#c98a5a', '#f4e1b0'][i % 4], false);
    const rc = ROOFC[i], cx = hd.x, cz = hd.z;
    // roofs by style
    if(hd.st === 1){ box(RF, x0 - .3, x1 + .3, h, h + .3, z0 - .3, z1 + .3, '#ffffff', false); box(RF, x0, x0 + 4, h + .3, h + 1.6, z0, z0 + 4, '#3b3f4a', false); }
    else if(hd.st === 5 || hd.st === 7){
      RF.add(G.cone, cx, h + 1.4, cz, Math.max(W2, D2) * .78, 2.8, Math.max(W2, D2) * .78, 0, Math.PI / 4, 0, rc);
      if(hd.st === 7){ RF.add(G.cyl, x1 - 1.5, h + 1.8, z0 + 1.5, 1.4, 3.6, 1.4, 0, 0, 0, '#f4f1ea'); RF.add(G.cone, x1 - 1.5, h + 4.4, z0 + 1.5, 1.8, 1.8, 1.8, 0, 0, 0, rc); }
    } else {
      const along = hd.face === 'n' ? 'x' : 'z', span = along === 'x' ? D2 : W2, len = (along === 'x' ? W2 : D2) + .8, pitch = hd.st === 3 ? .9 : hd.st === 6 ? .75 : .55;
      const half = span / 2 + .4, sl = half / Math.cos(pitch), rh = Math.tan(pitch) * half;
      for(const s of [-1, 1]){
        if(along === 'x') RF.add(G.box, cx, h + rh / 2, cz + s * half / 2, len, .22, sl, s * pitch, 0, 0, rc);
        else RF.add(G.box, cx + s * half / 2, h + rh / 2, cz, sl, .22, len, 0, 0, -s * pitch, rc);
      }
      // gable ends
      for(const s of [-1, 1]){ for(let k = 0; k < 5; k++){ const f = (k + .5) / 5, ww = span * (1 - f), yy = h + rh * f * .9;
        if(along === 'x') RF.b(cx + s * (W2 / 2 - .1), yy, cz, .2, rh * .2, ww, '#ffffff'); else RF.b(cx, yy, cz + s * (D2 / 2 - .1), ww, rh * .2, .2, '#ffffff'); } }
      if(hd.st === 0 || hd.st === 6){ RF.b(x0 + 2, h + rh * .8, cz - 1, .7, 1.8, .7, '#a85a3a'); }
    }
    box(RF, x0 - .1, x1 + .1, h - .05, h + .05, z0 - .1, z1 + .1, '#ffffff', false);
    // porch / path to the street
    if(side === 'n'){ flat(dc - 1, dc + 1, z0 - 8.5, z0, .035, '#e2cda4'); if(hd.st === 2){ box(SH, dc - 3, dc + 3, 0, .2, z0 - 2.4, z0, '#c98a5a', false); for(const s of [-1, 1]) box(SH, dc + s * 2.8 - .1, dc + s * 2.8 + .1, 0, 2.6, z0 - 2.3, z0 - 2.1, '#ffffff', true); box(SH, dc - 3.1, dc + 3.1, 2.6, 2.8, z0 - 2.5, z0, '#ffffff', false); } }
    else { flat(x1, x1 + 6, dc - 1, dc + 1, .035, '#e2cda4'); flat(x1 + 6, -R - RW, dc - 1, dc + 1, .035, '#e2cda4'); }
    // fence posts at the yard corners, a small bush pair by the door
    const out = side === 'n' ? [0, -1] : [1, 0], dX = side === 'n' ? dc : x1, dZ = side === 'n' ? z0 : dc;
    for(const s of [-1, 1]){ const bx = dX + (side === 'n' ? s * 1.8 : .9), bz = dZ + (side === 'n' ? -.9 : s * 1.8); LOW.add(G.sph, bx, .45, bz, .6, .5, .6, 0, 0, 0, '#4fb85a'); addCirc(bx, bz, .5, .8); }
    const H = { i, st:hd.st, n:HNAME[i], x0, x1, z0, z1, h, cx, cz, face:side, dc,
      wallMat:new THREE.MeshLambertMaterial({ vertexColors:true, color:PAINT[i % PAINT.length] }), defC:i % PAINT.length, dyn:[], fspots:[], doorSolid:false,
      ix0:x0 + .5, ix1:x1 - .5, iz0:z0 + .5, iz1:z1 - .5 };
    H.walls = new THREE.Mesh(WM.geometry(), H.wallMat); H.walls.castShadow = true; H.walls.receiveShadow = true; scene.add(H.walls);
    H.roof = new THREE.Mesh(RF.geometry(), MAT); H.roof.castShadow = true; scene.add(H.roof);
    H.int = new THREE.Mesh(IN.geometry(), MAT); scene.add(H.int);
    // the door (on a hinge): closed when locked
    const hinge = new THREE.Group(), dm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.5, .12), new THREE.MeshLambertMaterial({ color:0x8a5a2b }));
    const knob = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshLambertMaterial({ color:0xffd23f }));
    if(side === 'n'){ hinge.position.set(dc - .8, 0, z0); dm.position.set(.8, 1.25, 0); knob.position.set(1.4, 1.2, -.1); }
    else { hinge.position.set(x1, 0, dc - .8); dm.rotation.y = Math.PI / 2; dm.position.set(0, 1.25, .8); knob.position.set(.1, 1.2, 1.4); }
    hinge.add(dm); hinge.add(knob); scene.add(hinge); H.hinge = hinge;
    H.doorBox = side === 'n' ? { x0:dc - .8, x1:dc + .8, y0:0, y1:2.5, z0:z0 - .15, z1:z0 + .15 } : { x0:x1 - .15, x1:x1 + .15, y0:0, y1:2.5, z0:dc - .8, z1:dc + .8 };
    H.door = side === 'n' ? { x:dc, z:z0 - 1.4, f:0 } : { x:x1 + 1.4, z:dc, f:-Math.PI / 2 };
    H.tp = side === 'n' ? { x:dc, z:z0 - 4, f:0 } : { x:x1 + 4, z:dc, f:-Math.PI / 2 };
    H.inPt = side === 'n' ? { x:dc, z:z0 + 2, f:Math.PI } : { x:x1 - 2, z:dc, f:-Math.PI / 2 };
    // mailbox with a small bell button
    const mbx = side === 'n' ? dc + 2.6 : x1 + 2.6, mbz = side === 'n' ? z0 - 2.6 : dc + 2.6;
    SH.b(mbx, .6, mbz, .1, 1.2, .1, '#ffffff'); SH.b(mbx, 1.3, mbz, .4, .3, .5, ROOFC[i]); addCirc(mbx, mbz, .25, 1.4);
    H.furn = null; H.fItems = [];
    HOUSES.push(H);
  });

  /* ---------- furniture catalogue (for my house) ---------- */
  const FURN = [
    { id:'bed', e:'🛏️', n:['تخت', 'Bed', 'Yatak'], w:1.6, d:2.2, h:.6, sit:'bed' },
    { id:'sofa', e:'🛋️', n:['كنباية', 'Sofa', 'Kanepe'], w:2, d:.9, h:.5, sit:'sit' },
    { id:'chair', e:'🪑', n:['كرسي', 'Chair', 'Sandalye'], w:.6, d:.6, h:.45, sit:'sit' },
    { id:'table', e:'🍽️', n:['طاولة', 'Table', 'Masa'], w:1.4, d:1, h:.8 },
    { id:'lamp', e:'💡', n:['لمبة', 'Lamp', 'Lamba'], w:.4, d:.4, h:1.7 },
    { id:'plant', e:'🪴', n:['نبتة', 'Plant', 'Bitki'], w:.6, d:.6, h:1.2 },
    { id:'tv', e:'📺', n:['تلفزيون', 'TV', 'Televizyon'], w:1.5, d:.5, h:1.3 },
    { id:'shelf', e:'📚', n:['مكتبة', 'Bookshelf', 'Kitaplık'], w:1.4, d:.4, h:1.8 },
    { id:'rug', e:'🧶', n:['سجّادة', 'Rug', 'Halı'], w:2.2, d:1.5, h:.03, flat:1 },
    { id:'toybox', e:'🧸', n:['صندوق ألعاب', 'Toy box', 'Oyuncak sandığı'], w:.9, d:.6, h:.6 },
    { id:'fridge', e:'🧊', n:['براد', 'Fridge', 'Buzdolabı'], w:.8, d:.7, h:1.8 },
    { id:'desk', e:'✏️', n:['مكتب', 'Desk', 'Çalışma masası'], w:1.3, d:.7, h:.75 }
  ];
  function furnGeo(M, k, x, z, r){
    const F = FURN[k], rot = r * Math.PI / 2, cs = Math.cos(rot), sn = Math.sin(rot);
    const P = (lx, ly, lz, sx, sy, sz, col) => { const wx = x + lx * cs + lz * sn, wz = z - lx * sn + lz * cs; M.add(G.box, wx, ly, wz, sx, sy, sz, 0, rot, 0, col); };
    switch(F.id){
      case 'bed': P(0, .25, 0, 1.6, .5, 2.2, '#c98a5a'); P(0, .55, .05, 1.5, .1, 2.0, '#cfe9ff'); P(0, .66, -.75, 1.1, .12, .4, '#ffffff'); P(0, .6, .5, 1.52, .12, 1.0, '#ff8fb1'); P(0, .8, -1.08, 1.6, .9, .1, '#c98a5a'); break;
      case 'sofa': P(0, .25, 0, 2, .5, .9, '#3a8fd0'); P(0, .7, -.35, 2, .5, .2, '#3a8fd0'); P(-.9, .55, 0, .2, .3, .9, '#2f78b4'); P(.9, .55, 0, .2, .3, .9, '#2f78b4'); break;
      case 'chair': P(0, .42, 0, .55, .06, .55, '#c98a5a'); for(const a of [-1, 1]) for(const b of [-1, 1]) P(a * .22, .2, b * .22, .06, .4, .06, '#8a5a2b'); P(0, .75, -.25, .55, .6, .06, '#c98a5a'); break;
      case 'table': P(0, .76, 0, 1.4, .08, 1, '#c98a5a'); for(const a of [-1, 1]) for(const b of [-1, 1]) P(a * .6, .38, b * .4, .08, .76, .08, '#8a5a2b'); break;
      case 'lamp': P(0, .05, 0, .4, .1, .4, '#3b3f4a'); P(0, .8, 0, .06, 1.5, .06, '#3b3f4a'); P(0, 1.55, 0, .45, .35, .45, '#fff3a6'); break;
      case 'plant': P(0, .25, 0, .5, .5, .5, '#c2703a'); P(0, .8, 0, .6, .7, .6, '#4fb85a'); break;
      case 'tv': P(0, .3, 0, 1.4, .6, .5, '#8a5a2b'); P(0, .95, -.05, 1.3, .7, .08, '#1d2230'); P(0, .95, .0, 1.2, .6, .02, '#3a8fd0'); break;
      case 'shelf': P(0, .9, 0, 1.4, 1.8, .4, '#8a5a2b'); for(let i = 0; i < 3; i++) P(0, .4 + i * .55, .05, 1.2, .3, .3, ['#e8304f', '#3a8fd0', '#5ed66a'][i]); break;
      case 'rug': P(0, .015, 0, 2.2, .03, 1.5, '#c77dff'); break;
      case 'toybox': P(0, .3, 0, .9, .6, .6, '#ffd23f'); P(0, .62, 0, .92, .06, .62, '#ff8a3d'); break;
      case 'fridge': P(0, .9, 0, .8, 1.8, .7, '#f4f7fb'); P(.3, 1.2, .36, .05, .4, .04, '#9aa0aa'); break;
      case 'desk': P(0, .72, 0, 1.3, .06, .7, '#ffffff'); P(-.55, .36, 0, .1, .72, .66, '#ffffff'); P(.55, .36, 0, .1, .72, .66, '#ffffff'); P(.3, .9, -.1, .3, .3, .2, '#ff8a3d'); break;
    }
  }
  /* rebuild one house's furniture mesh, colliders and seats. items: [[k, x, z, r], ...] (already validated) */
  function setFurniture(H, items){
    if(H.furn){ scene.remove(H.furn); H.furn.geometry.dispose(); H.furn = null; }
    H.dyn = []; H.fspots = []; H.fItems = items.slice();
    if(!items.length) return;
    const M = new Merge();
    for(const [k, x, z, r] of items){
      furnGeo(M, k, x, z, r); const F = FURN[k];
      const ww = r % 2 ? F.d : F.w, dd = r % 2 ? F.w : F.d;
      if(!F.flat) H.dyn.push({ x0:x - ww / 2, x1:x + ww / 2, y0:0, y1:F.h, z0:z - dd / 2, z1:z + dd / 2 });
      if(F.sit){ const rot = r * Math.PI / 2; H.fspots.push({ k:F.sit, x, y:F.sit === 'bed' ? F.h - .15 : F.h - .5, z, f:rot, house:H.i }); }
    }
    H.furn = new THREE.Mesh(M.geometry(), MAT); H.furn.castShadow = true; scene.add(H.furn);
  }
  function validFurn(H, k, x, z, r){
    const F = FURN[k]; if(!F) return false;
    const ww = (r % 2 ? F.d : F.w) / 2, dd = (r % 2 ? F.w : F.d) / 2;
    return x - ww >= H.ix0 - .3 && x + ww <= H.ix1 + .3 && z - dd >= H.iz0 - .3 && z + dd <= H.iz1 + .3;
  }

  /* ---------- trees (instanced) ---------- */
  const ROADPAD = 3;
  const blocked = (x, z, pad) => {
    if(Math.abs(x) > WORLD - 2 || Math.abs(z) > WORLD - 2) return true;
    if(Math.hypot(x, z) < 16 + pad) return true;
    if(Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 9 + pad) return true;
    for(const r of ROADS) if(x > r.x0 - ROADPAD - pad && x < r.x1 + ROADPAD + pad && z > r.z0 - ROADPAD - pad && z < r.z1 + ROADPAD + pad) return true;
    if(x > -118 && x < -38 && z > -103 && z < -82) return true;
    for(const b of BUILD) if(x > b.x0 - 3 - pad && x < b.x1 + 3 + pad && z > b.z0 - 3 - pad && z < b.z1 + 3 + pad) return true;
    for(const h of HOUSES) if(x > h.x0 - 3 - pad && x < h.x1 + 3 + pad && z > h.z0 - 9 - pad && z < h.z1 + 3 + pad) return true;
    if(x > PARK.x0 - 1 && x < PARK.x1 + 1 && z > PARK.z0 - 1 && z < PARK.z1 + 1 && !(x > 30 || z > 30 || x < 12)) return true;
    if(x > -36 && x < -8 && z > 8 && z < 40 && !(Math.abs(x + 22) > 10 || z > 30)) return true;
    return false;
  };
  const TREES = [];
  for(let n = 0; n < 2400 && TREES.length < 150; n++){
    const x = (rnd() * 2 - 1) * (WORLD - 4), z = (rnd() * 2 - 1) * (WORLD - 4);
    if(blocked(x, z, 0)) continue;
    if(TREES.some(t => Math.hypot(t[0] - x, t[1] - z) < 4.5)) continue;
    TREES.push([x, z, .8 + rnd() * .6, rnd() < .3 ? 1 : 0]);
  }
  for(const [x, z] of [[26, 34], [10, 32], [34, 10], [-34, 34], [-10, 34]]) TREES.push([x, z, 1, 0]);
  const trunkM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.22, .3, 1, 6).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color:0x8a5a2b }), TREES.length);
  const crownM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color:0xffffff }), TREES.length);
  const UPV = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
  TREES.forEach(([x, z, s, pine], i) => {
    trunkM.setMatrixAt(i, _m.compose(_v.set(x, 0, z), _q.identity(), _s.set(s, 2.2 * s, s)));
    crownM.setMatrixAt(i, _m.compose(_v.set(x, 2.2 * s + 1.1 * s, z), _q.setFromAxisAngle(UPV, x * 1.7), _s.set(1.5 * s, (pine ? 2.2 : 1.4) * s, 1.5 * s)));
    crownM.setColorAt(i, _c.set(pine ? 0x3f9e4a : [0x5cc45a, 0x4fb85a, 0x6fd06a][i % 3]));
    addCirc(x, z, .35 * s, 3);
  });
  trunkM.castShadow = crownM.castShadow = true; scene.add(trunkM); scene.add(crownM);
  // a soft hedge of big round bushes along the edge of the world
  const EDGE = [];
  for(let a = -WORLD; a <= WORLD; a += 7) for(const [x, z] of [[a, -WORLD - 3], [a, WORLD + 3], [-WORLD - 3, a], [WORLD + 3, a]]) EDGE.push([x, z]);
  const edgeM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color:0x4fa84a }), EDGE.length);
  EDGE.forEach(([x, z], i) => edgeM.setMatrixAt(i, _m.compose(_v.set(x, 1.2, z), _q.identity(), _s.set(4.2, 2.8 + (i % 3) * .6, 4.2))));
  scene.add(edgeM);

  /* ---------- street lamps (instanced poles + heads, glow points at night) ---------- */
  const LAMPS = [];
  for(let a = -R - 2; a <= R + 2; a += 14){ for(const s of [-1, 1]){ LAMPS.push([a, s * (R + RW + 1.2)]); LAMPS.push([s * (R + RW + 1.2), a]); LAMPS.push([a + 7, s * (R - RW - 1.2)]); LAMPS.push([s * (R - RW - 1.2), a + 7]); } }
  for(let i = 0; i < 6; i++){ const a = i / 6 * Math.PI * 2; LAMPS.push([Math.sin(a) * 13.5, Math.cos(a) * 13.5]); }
  for(let x = -108; x < -R - RW; x += 14) LAMPS.push([x, -R - RW - 1.2]);
  const LAMPF = LAMPS.filter(([x, z]) => !HOUSES.some(h => Math.hypot(h.door.x - x, h.door.z - z) < 12 && (Math.abs(h.door.x - x) < 2.6 || Math.abs(h.door.z - z) < 2.6)) && !(Math.abs(x) < 5.5 && Math.abs(z) > 10 && Math.abs(z) < 40) && !(Math.abs(z) < 5.5 && Math.abs(x) > 10 && Math.abs(x) < 40));
  const poleM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.09, .12, 4, 6).translate(0, 2, 0), new THREE.MeshLambertMaterial({ color:0x3b3f4a }), LAMPF.length);
  const lampMat = new THREE.MeshLambertMaterial({ color:0xfff7d6, emissive:0xffe9a0, emissiveIntensity:.1 });
  const headM = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, .3, .5), lampMat, LAMPF.length);
  const glowPos = [];
  LAMPF.forEach(([x, z], i) => { poleM.setMatrixAt(i, _m.makeTranslation(x, 0, z)); headM.setMatrixAt(i, _m.makeTranslation(x, 4.1, z)); addCirc(x, z, .2, 4); glowPos.push(x, 4.0, z); });
  scene.add(poleM); scene.add(headM);
  const glowTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,240,190,1)'); g.addColorStop(.35, 'rgba(255,225,150,.5)'); g.addColorStop(1, 'rgba(255,220,140,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(cv); return t; })();
  const glowG = new THREE.BufferGeometry(); glowG.setAttribute('position', new THREE.Float32BufferAttribute(glowPos, 3));
  const glow = new THREE.Points(glowG, new THREE.PointsMaterial({ map:glowTex, size:5, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, opacity:0 }));
  glow.visible = false; scene.add(glow);
  // ground pools of lamp light (one instanced flat mesh)
  const poolM = new THREE.InstancedMesh(new THREE.CircleGeometry(3.2, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map:glowTex, transparent:true, depthWrite:false, opacity:.55, blending:THREE.AdditiveBlending }), LAMPF.length);
  LAMPF.forEach(([x, z], i) => poolM.setMatrixAt(i, _m.makeTranslation(x, .08, z))); poolM.visible = false; scene.add(poolM);

  /* ---------- bake the merged meshes ---------- */
  const mk = (M, mat, cast, recv) => { const m = new THREE.Mesh(M.geometry(), mat); m.castShadow = !!cast; m.receiveShadow = !!recv; scene.add(m); return m; };
  mk(RD, MAT, false, true);
  mk(SH, MAT, true, true);
  mk(LOW, MAT, false, true);
  const winMat = new THREE.MeshLambertMaterial({ vertexColors:true, emissive:0xffd890, emissiveIntensity:0 });
  mk(WIN, winMat, false, false);

  /* ---------- places (map teleports) ---------- */
  const bOf = id => BUILD.find(b => b.id === id);
  const PLACES = [
    { id:'square', e:'⛲', n:['الساحة', 'Town square', 'Meydan'], x:0, z:9, f:Math.PI },
    ...BUILD.map(b => ({ id:b.id, e:b.e, n:b.n, x:b.tp.x, z:b.tp.z, f:b.tp.f })),
    { id:'park', e:'🛝', n:['الحديقة', 'Park', 'Park'], x:20, z:20, f:0 },
    { id:'beach', e:'🏖️', n:['البحيرة والشط', 'Lake beach', 'Göl plajı'], x:LAKE.x - 24, z:LAKE.z - 12, f:Math.PI * .7 },
    { id:'garden', e:'🌷', n:['الجنينة', 'Garden', 'Bahçe'], x:-22, z:22, f:0 }
  ];
  const VISIT = BUILD.map(b => b.id).concat(['park']);

  /* where to put a spawned vehicle: the nearest road point (heading along the road) */
  function nearestRoad(x, z){
    let best = null, bd = 1e9;
    for(const r of ROADS){
      const ax = r.ax === 'x', cx = ax ? clamp(x, r.x0 + 3, r.x1 - 3) : (r.x0 + r.x1) / 2 + ((r.x1 - r.x0) > 7 ? 2.2 : 0);
      const cz = ax ? (r.z0 + r.z1) / 2 + ((r.z1 - r.z0) > 7 ? 2.2 : 0) : clamp(z, r.z0 + 3, r.z1 - 3);
      const d = Math.hypot(cx - x, cz - z); if(d < bd){ bd = d; best = { x:cx, z:cz, h:ax ? Math.PI / 2 : 0, d }; }
    }
    return best;
  }
  const inRect = (r, x, z, m = 0) => x > r.x0 + m && x < r.x1 - m && z > r.z0 + m && z < r.z1 - m;
  function whereAmI(x, z){
    for(const b of BUILD) if(inRect(b, x, z, .1)) return { k:'b', b };
    for(const h of HOUSES) if(inRect(h, x, z, .1)) return { k:'h', h };
    if(inRect(PARK, x, z)) return { k:'park' };
    return null;
  }

  /* ---------- the big map picture (2 px per metre) ---------- */
  function drawMap(ctx, W){
    const s = W / (WORLD * 2 + 8), P = v => (v + WORLD + 4) * s;
    ctx.fillStyle = '#8fd46a'; ctx.fillRect(0, 0, W, W);
    const rect = (x0, x1, z0, z1, c) => { ctx.fillStyle = c; ctx.fillRect(P(x0), P(z0), (x1 - x0) * s, (z1 - z0) * s); };
    rect(-116, -40, -101, -85, '#6a6f7d');
    ctx.fillStyle = '#f3dfa6'; ctx.beginPath(); ctx.arc(P(LAKE.x), P(LAKE.z), (LAKE.r + 8) * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#3aa6e0'; ctx.beginPath(); ctx.arc(P(LAKE.x), P(LAKE.z), LAKE.r * s, 0, 7); ctx.fill();
    rect(PARK.x0, PARK.x1, PARK.z0, PARK.z1, '#6fbe50');
    for(const r of ROADS) rect(r.x0, r.x1, r.z0, r.z1, '#5b6070');
    ctx.fillStyle = '#ead9b8'; ctx.beginPath(); ctx.arc(P(0), P(0), 14 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#6fd2ff'; ctx.beginPath(); ctx.arc(P(0), P(0), 4 * s, 0, 7); ctx.fill();
    for(const b of BUILD) rect(b.x0, b.x1, b.z0, b.z1, '#ffffff');
    for(const h of HOUSES) rect(h.x0, h.x1, h.z0, h.z1, '#ffe3b0');
    ctx.fillStyle = '#3f9e4a'; for(const [x, z] of TREES){ ctx.beginPath(); ctx.arc(P(x), P(z), 1.4 * s, 0, 7); ctx.fill(); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = Math.round(9 * s) + 'px system-ui, sans-serif';
    for(const b of BUILD) ctx.fillText(b.e, P(b.x), P(b.z));
    ctx.fillText('🛝', P(22), P(22)); ctx.fillText('🛩️', P(-78), P(-93)); ctx.fillText('🚤', P(LAKE.x), P(LAKE.z));
  }
  const toMap = (W, x, z) => { const s = W / (WORLD * 2 + 8); return [(x + WORLD + 4) * s, (z + WORLD + 4) * s]; };

  /* ---------- NPC walking loops ---------- */
  const sq = r => [[-r, -r], [r, -r], [r, r], [-r, r]];
  const circ = (cx, cz, r, n = 12) => Array.from({ length:n }, (_, i) => [cx + Math.sin(i / n * Math.PI * 2) * r, cz + Math.cos(i / n * Math.PI * 2) * r]);
  const NPC_PATHS = [circ(0, 0, 11.5), sq(R - RW - .6), sq(R + RW + .6), [[9.5, 22], [9.5, 34.5], [26, 34.5], [34, 31], [34, 11], [24, 9.5], [9.5, 9.5]], [[-33, 10.5], [-10.5, 10.5], [-10.5, 34], [-33, 34]], circ(LAKE.x, LAKE.z, LAKE.r + 2.5, 16)];

  /* ---------- per frame: roofs, interiors, night ---------- */
  let night = 0;
  function update(px, py, pz, camX, camZ, t){
    waterU.t.value = t; fountainJet.scale.y = 1 + Math.sin(t * 3) * .08;
    for(const b of BUILD){
      const inside = inRect(b, px, pz, -.2) && py < b.h;
      b.roof.visible = !inside;
      const dd = Math.hypot(b.x - camX, b.z - camZ);
      b.int.visible = dd < 70;
    }
    for(const h of HOUSES){
      const inside = inRect(h, px, pz, -.2) && py < h.h;
      h.roof.visible = !inside;
      const dd = Math.hypot(h.cx - camX, h.cz - camZ);
      h.int.visible = dd < 60; if(h.furn) h.furn.visible = dd < 60;
    }
  }
  function setNight(k){
    night = k;
    lampMat.emissiveIntensity = .1 + k * 1.6; winMat.emissiveIntensity = k * .9;
    glow.visible = k > .05; glow.material.opacity = k; poolM.visible = k > .05; poolM.material.opacity = .55 * k;
  }
  return { WORLD, BOXES, near, BUILD, HOUSES, PAINT, FURN, setFurniture, validFurn, SPOTS, LAKE, isWater, PLACES, VISIT, nearestRoad, whereAmI, inRect, drawMap, toMap,
    NPC_PATHS, update, setNight, ROADS, PARK, fountain:{ x:0, z:0, r:4.2 } };
}
