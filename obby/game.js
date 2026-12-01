/* «أوبي بوبو» (Bobo Obby) — eight 3D obstacle courses in the sky, for kids. Our own courses (./courses.js), our own characters.
   The hero is one of our 7 characters or the kid's own 'me' avatar (../worlds/kit.js). Run, jump from block to block over the sea,
   touch the checkpoint flags (falling in the water or touching a red brick brings you back to the last flag — no harm, just «oops»),
   and reach the trophy at the end: a few Bobo Land coins (capped per day) and your best time, saved on this phone.
   Top bar: «stage/total (%)». Each course is also its own link: obby/?c=<id>.
   Online, by default: every course has its own PUBLIC shards (Realtime channels `bobo-obby-<course>-pub-<n>`, up to 16 kids each),
   so kids running the same course see each other run and jump. Names come only from the server (BoboRT.who → Friends.names);
   nothing a kid types travels. No chat, no bots. «👫 العب مع أصحابك» (?host / ?join / ?room / ?invite): a private room for up to
   4 friends (`bobo-obby-<room>`); everyone follows the host's course. No music (owner rule): short sound effects only. */
import * as THREE from '../adventure3d/three.module.min.js';
import { makeKit } from '../worlds/kit.js';
import { makeAudio } from './audio.js';
import { COURSES, COURSE_IDS, makeCourse, KILL_C } from './courses.js';

const $ = s => document.querySelector(s);
{ const md = document.querySelector('meta[name="description"]'), dl = window.I18N && md && md.getAttribute('data-' + I18N.lang); if(dl) md.setAttribute('content', dl); }
const N = n => String(n);
const rawGet = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
const rawSet = (k, v) => { try{ localStorage.setItem(k, v); }catch(e){} };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = a - b; while(d > Math.PI) d -= Math.PI * 2; while(d < -Math.PI) d += Math.PI * 2; return d; };
const QS = new URLSearchParams(location.search);
const MP_LOCAL = QS.get('mp') === 'local';
const CAP = clamp(parseInt(QS.get('cap'), 10) || 16, 1, 16), SHARDS = 20;
const AU = makeAudio(), SFX = AU.SFX;
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const K = makeKit(THREE);
const { HEROES, HERO_IDS, HERO_NAME, HERO_COLOR, poseHero } = K;
const ALL_HEROES = HERO_IDS.slice();
const heroName = id => HERO_NAME[id] || HERO_NAME.sara;
const heroCol = id => HERO_COLOR[id] || '#9c7be3';
const GAME_NAME = L('أوبي بوبو', 'Bobo Obby', 'Bobo Obby');
const CDEF = id => COURSES.find(c => c.id === id) || COURSES[0];
const cName = id => { const n = CDEF(id).n; return L(n[0], n[1], n[2]); };
const cSub = id => { const n = CDEF(id).sub; return L(n[0], n[1], n[2]); };
const fmtT = s => { s = Math.max(0, s | 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
// one clock for everyone (moving platforms, spinning bars and blinking tiles are in the same place on every phone)
const clock = () => Date.now() / 1000 - 1.8e9;

/* ======================================================================
   Save (this phone)
   ====================================================================== */
const SAVE_KEY = 'obby_save' + (MP_LOCAL && /^[a-z]$/.test(QS.get('slot') || '') ? '_' + QS.get('slot') : ''), SAVE_V = 1, COIN_CAP = 40;
function freshSave(){ return { v:SAVE_V, hero:'sara', last:'clouds', coins:0, cd:{ d:'', n:0 }, c:{} }; }
function loadSave(){
  try{
    const v = JSON.parse(rawGet(SAVE_KEY));
    if(v && typeof v === 'object' && v.v === SAVE_V){
      const s = Object.assign(freshSave(), v);
      if(!s.c || typeof s.c !== 'object') s.c = {};
      for(const id of Object.keys(s.c)){ const r = s.c[id]; if(!COURSE_IDS.includes(id) || !r || typeof r !== 'object'){ delete s.c[id]; continue; } r.cp = clamp(r.cp | 0, 0, 99); r.t = clamp(+r.t || 0, 0, 1e6); r.wins = clamp(r.wins | 0, 0, 1e6); r.best = r.best > 0 ? +r.best : 0; }
      if(!COURSE_IDS.includes(s.last)) s.last = 'clouds';
      if(!s.cd || typeof s.cd !== 'object') s.cd = { d:'', n:0 };
      s.coins = clamp(s.coins | 0, 0, 1e7);
      return s;
    }
  }catch(e){}
  return null;
}
let SAVE = loadSave() || freshSave();
let saveTO = 0;
function persist(now){ clearTimeout(saveTO); if(now) rawSet(SAVE_KEY, JSON.stringify(SAVE)); else saveTO = setTimeout(() => rawSet(SAVE_KEY, JSON.stringify(SAVE)), 400); }
addEventListener('pagehide', () => persist(true));
const rec = id => SAVE.c[id] || (SAVE.c[id] = { cp:0, t:0, best:0, wins:0 });
let heroId = ALL_HEROES.includes(QS.get('hero')) ? QS.get('hero') : ALL_HEROES.includes(SAVE.hero) ? SAVE.hero : 'sara';
function worldCoins(n, why){
  if(SAVE.cd.d !== today()) SAVE.cd = { d:today(), n:0 };
  SAVE.coins += n;
  const k = Math.min(n, COIN_CAP - SAVE.cd.n);
  if(k > 0){ SAVE.cd.n += k; try{ if(window.World) World.addCoins(k, why); }catch(e){} }
  persist(); return Math.max(0, k);
}

/* ======================================================================
   Always-landscape stage (rotated layer when the phone is held upright)
   ====================================================================== */
const stage = $('#stage'), saProbe = $('#saProbe');
let ROT = false, VW = innerWidth, SW = innerWidth, SH = innerHeight, SAL = 0, SAB = 0;
function layout(){
  VW = innerWidth; const vh = innerHeight; ROT = vh > VW;
  SW = ROT ? vh : VW; SH = ROT ? VW : vh;
  const st = stage.style;
  st.width = SW + 'px'; st.height = SH + 'px';
  st.transform = ROT ? `translateX(${VW}px) rotate(90deg)` : 'none';
  st.setProperty('--sw', SW + 'px'); st.setProperty('--sh', SH + 'px');
  stage.classList.toggle('rot', ROT); stage.classList.toggle('short', SH <= 520);
  SAL = saProbe.offsetWidth; SAB = saProbe.offsetHeight;
}
function toLayer(cx, cy){ return ROT ? { x:cy, y:VW - cx } : { x:cx, y:cy }; }
layout();

/* ======================================================================
   Renderer, camera, sky, sea, lights
   ====================================================================== */
const canvas = $('#cv');
let renderer;
try{ renderer = new THREE.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' }); }
catch(e){ $('#nogl').hidden = false; $('#overlay').hidden = true; throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = window.BoboGfx && BoboGfx.weak(renderer) ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
const MAXDPR = (window.BoboGfx ? BoboGfx.dpr(1.5, renderer) : Math.min(window.devicePixelRatio || 1, 1.5));
let quality = QS.get('q') != null ? clamp(+QS.get('q') | 0, 0, 2) : (window.BoboGfx && BoboGfx.weak(renderer) ? 1 : 2);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, .2, 700);
const hemi = new THREE.HemisphereLight(0xffffff, 0x7fb4d8, 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff4e0, 1.7);
sun.castShadow = true; sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
Object.assign(sun.shadow.camera, { left:-18, right:18, top:18, bottom:-18, near:1, far:120 }); sun.shadow.camera.updateProjectionMatrix();
scene.add(sun); scene.add(sun.target);
function applyQuality(){
  const d = quality === 2 ? MAXDPR : quality === 1 ? Math.min(MAXDPR, 1.1) : .85;
  renderer.setPixelRatio(d);
  renderer.shadowMap.enabled = quality > 0; sun.castShadow = quality > 0;
  const ms = window.BoboGfx ? BoboGfx.shadow(quality === 2 ? 2048 : 1024, renderer) : (quality === 2 ? 2048 : 1024);
  sun.shadow.mapSize.set(ms, ms);
  if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map = null; }
  scene.traverse(o => { if(o.material && o.material.needsUpdate !== undefined) o.material.needsUpdate = true; });
  resize();
}
function resize(){
  layout();
  renderer.setSize(SW, SH, false);
  camera.aspect = SW / SH; camera.updateProjectionMatrix();
  placeJoyHome();
}
addEventListener('resize', () => resize());
addEventListener('orientationchange', () => setTimeout(resize, 120));
const _v = new THREE.Vector3(), _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler();

/* sky dome: a soft blue gradient */
const skyU = { top:{ value:new THREE.Color(0x3d9be6) }, hor:{ value:new THREE.Color(0xd6eeff) }, low:{ value:new THREE.Color(0x7cc4ec) } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 12), new THREE.ShaderMaterial({ side:THREE.BackSide, depthWrite:false, fog:false, uniforms:skyU,
  vertexShader:'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader:'uniform vec3 top; uniform vec3 hor; uniform vec3 low; varying vec3 vp; void main(){ float h = vp.y; vec3 c = h > 0.0 ? mix(hor, top, pow(clamp(h * 1.5, 0.0, 1.0), 0.8)) : mix(hor, low, clamp(-h * 5.0, 0.0, 1.0)); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}' }));
sky.renderOrder = -10; scene.add(sky);
scene.fog = new THREE.Fog(0xd6eeff, 70, 320);
/* the sea: one big plane with gentle moving sparkles (a tiny shader) */
const seaU = { t:{ value:0 }, c1:{ value:new THREE.Color(0x2aa6e0) }, c2:{ value:new THREE.Color(0x6fd2ff) } };
const seaMat = new THREE.ShaderMaterial({ uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog, seaU]), fog:true,
  vertexShader:'varying vec2 vw;\n#include <fog_pars_vertex>\nvoid main(){ vec4 w = modelMatrix * vec4(position, 1.0); vw = w.xz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
  fragmentShader:'uniform float t; uniform vec3 c1; uniform vec3 c2; varying vec2 vw;\n#include <fog_pars_fragment>\nvoid main(){ float a = sin(vw.x * .35 + t * 1.3) * sin(vw.y * .3 - t * 1.1) + sin((vw.x + vw.y) * .22 + t * .7) * .5; vec3 c = mix(c1, c2, smoothstep(.4, 1.3, a)); c += vec3(.25) * smoothstep(1.15, 1.45, a); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n#include <fog_fragment>\n}' });
seaU.t = seaMat.uniforms.t;
const sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), seaMat); sea.position.y = 0; scene.add(sea);
const blobTex = K.blobTex;
const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map:blobTex, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-6 }));
blob.renderOrder = 6; scene.add(blob);

/* ---------- particles: confetti, splashes, sparkles ---------- */
const PMAX = 260, parts = [], pMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.08, 0), new THREE.MeshBasicMaterial(), PMAX);
pMesh.frustumCulled = false; scene.add(pMesh);
for(let i = 0; i < PMAX; i++){ parts.push({ life:0 }); pMesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); pMesh.setColorAt(i, _c.set(0xffffff)); }
let pNext = 0;
function burst(x, y, z, n, colors, speed = 3, size = 1, grav = 6, up = 2, life = .7){
  for(let k = 0; k < n; k++){ const p = parts[pNext], i = pNext; pNext = (pNext + 1) % PMAX; const a = Math.random() * 6.283, s = speed * (.4 + Math.random() * .6);
    Object.assign(p, { life, max:life, x, y, z, vx:Math.cos(a) * s, vz:Math.sin(a) * s, vy:up + Math.random() * up, s:size * (.6 + Math.random() * .6), g:grav }); pMesh.setColorAt(i, _c.set(colors[k % colors.length])); }
  pMesh.instanceColor.needsUpdate = true;
}
function updateParts(dt){
  for(let i = 0; i < PMAX; i++){ const p = parts[i]; if(p.life <= 0) continue; p.life -= dt;
    if(p.life <= 0){ pMesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
    p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - 1.5 * dt; p.vz *= 1 - 1.5 * dt;
    const s = p.s * Math.min(1, p.life / p.max * 2); pMesh.setMatrixAt(i, _m.compose(_v.set(p.x, p.y, p.z), _q.identity(), _s.set(s, s, s))); }
  pMesh.instanceMatrix.needsUpdate = true;
}
const SPLASH = [0xffffff, 0xbfe9ff, 0x7fd2ff], SPARK = [0xffd23f, 0xfff3a0, 0xffffff], WHITE = [0xffffff, 0xeef6ff];

/* ======================================================================
   The course: static blocks merged (one draw call per kind), moving ones instanced
   ====================================================================== */
const matSolid = new THREE.MeshLambertMaterial({ vertexColors:true });
const matKill = new THREE.MeshLambertMaterial({ vertexColors:true, emissive:0xff2a10, emissiveIntensity:.35 });
const matPad = new THREE.MeshLambertMaterial({ vertexColors:true, emissive:0xffb000, emissiveIntensity:.2 });
const matDyn = new THREE.MeshLambertMaterial({ color:0xffffff });
const matFlag = new THREE.MeshLambertMaterial({ color:0xffffff, side:THREE.DoubleSide });
const matCloud = new THREE.MeshLambertMaterial({ color:0xffffff, emissive:0xffffff, emissiveIntensity:.25 });
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const flagGeo = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1.4, -.42, 0, 0, -.84, 0], 3)); g.computeVertexNormals(); return g; })();
const cupGeo = (() => { const M = new K.Merge(), G = K.G, Y = 0xffc61a, D = 0xe09a00;
  M.add(G.box, 0, .15, 0, 1.1, .3, 1.1, 0, 0, 0, 0x6a4fd0); M.add(G.cyl, 0, .45, 0, .14, .4, .14, 0, 0, 0, D); M.add(G.cyl, 0, .75, 0, .3, .18, .3, 0, 0, 0, Y);
  M.add(new THREE.CylinderGeometry(1, .55, 1, 20), 0, 1.2, 0, .55, .8, .55, 0, 0, 0, Y);
  for(const s of [-1, 1]) M.add(G.torus, s * .58, 1.25, 0, .22, .22, .22, 0, Math.PI / 2, 0, D);
  M.add(K.starGeo, 0, 1.25, .5, .18, .18, .1, 0, 0, 0, 0xffffff); return M.geometry(); })();
const shade = (hex, k) => _c.set(hex).multiplyScalar(k).getHex();
const tint = (hex, k) => _c.set(hex).lerp(new THREE.Color(0xffffff), k).getHex();

let booted = false, CRS = null;          // the built course: { id, def, blocks, cps, total, group, dyn, spins, grid, flags… }
let COURSE = COURSE_IDS.includes(QS.get('c')) ? QS.get('c') : SAVE.last;
const GRID = 6;
const gkey = (ix, iz) => ix * 73856093 ^ iz * 19349663;
function gridAdd(grid, b, x0, x1, z0, z1){
  for(let ix = Math.floor(x0 / GRID); ix <= Math.floor(x1 / GRID); ix++) for(let iz = Math.floor(z0 / GRID); iz <= Math.floor(z1 / GRID); iz++){
    const k = gkey(ix, iz); let a = grid.get(k); if(!a) grid.set(k, a = []); a.push(b);
  }
}
const EMPTY = [];
const cellAt = (x, z) => (CRS && CRS.grid.get(gkey(Math.floor(x / GRID), Math.floor(z / GRID)))) || EMPTY;

function buildCourse(id){
  if(CRS){ scene.remove(CRS.group); CRS.group.traverse(o => { if(o.geometry && o.geometry !== unitBox && o.geometry !== flagGeo && o.geometry !== cupGeo) o.geometry.dispose(); }); }
  const C = makeCourse(id), group = new THREE.Group();
  const MS = new K.Merge(), MK = new K.Merge(), MP = new K.Merge(), dyn = [], spins = [], grid = new Map();
  const [CA] = C.colors;
  for(const b of C.blocks){
    if(b.t === 'blink'){ b.onT = b.on; b.offT = b.off; }
    b.cx = b.x; b.cy = b.y; b.cz = b.z; b.dx = b.dy = b.dz = 0; b.on = true; b.st = 0; b.tm = 0; b.drop = 0; b.back = 1;
    if(b.t === 'spin'){ spins.push(b); gridAdd(grid, b, b.x - b.r - .6, b.x + b.r + .6, b.z - b.r - .6, b.z + b.r + .6); continue; }
    let x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2;
    if(b.t === 'move'){ if(b.ax === 'x'){ x0 -= b.amp; x1 += b.amp; } else if(b.ax === 'z'){ z0 -= b.amp; z1 += b.amp; } }
    gridAdd(grid, b, x0 - .6, x1 + .6, z0 - .6, z1 + .6);
    if(b.t === 'move' || b.t === 'fall' || b.t === 'blink'){ b.dyn = true; dyn.push(b); continue; }
    if(b.t === 'kill'){ MK.add(unitBox, b.x, b.y, b.z, b.w, b.h, b.d, 0, 0, 0, b.c); continue; }
    if(b.t === 'pad'){ MP.add(unitBox, b.x, b.y - .1, b.z, b.w, b.h - .2, b.d, 0, 0, 0, 0x5a6aa0); MP.add(unitBox, b.x, b.y + b.h / 2 - .1, b.z, b.w * .9, .2, b.d * .9, 0, 0, 0, b.c); continue; }
    // a plain block: body + a lighter top
    const top = b.t === 'cp' ? CA : b.t === 'end' ? 0xffd23f : tint(b.c, .35);
    MS.add(unitBox, b.x, b.y - .04, b.z, b.w, b.h - .08, b.d, 0, 0, 0, b.t === 'cp' || b.t === 'end' ? 0xf4f6fb : b.c);
    MS.add(unitBox, b.x, b.y + b.h / 2 - .04, b.z, b.w - .02, .08, b.d - .02, 0, 0, 0, top);
    if(b.t === 'cp' && b.i > 0){ for(const sx of [-1, 1]) for(const sz of [-1, 1]) MS.add(unitBox, b.x + sx * (b.w / 2 - .25), b.y + b.h / 2 + .01, b.z + sz * (b.d / 2 - .25), .5, .04, .5, 0, 0, 0, 0xffffff); }
  }
  // the flags on the checkpoint pads (pole merged; the cloth instanced so it can turn gold when reached)
  const flagM = new THREE.InstancedMesh(flagGeo, matFlag, C.cps.length);
  C.cps.forEach((cp, i) => {
    const b = cp.b, fx = b.x - (b.w / 2 - .4), fz = b.z - (b.d / 2 - .4);
    cp.fx = fx; cp.fz = fz;
    if(b.t !== 'end'){ MS.add(K.G.cyl8, fx, cp.y + 1.3, fz, .06, 2.6, .06, 0, 0, 0, 0xffffff); MS.add(K.G.sm, fx, cp.y + 2.62, fz, .1, .1, .1, 0, 0, 0, 0xffd23f); }
    flagM.setMatrixAt(i, _m.compose(_v.set(fx, cp.y + 2.55, fz), _q.identity(), _s.set(1, 1, 1)));
    flagM.setColorAt(i, _c.set(C.def.c1));
    if(b.t === 'end') flagM.setMatrixAt(i, _m.makeScale(0, 0, 0));
  });
  flagM.instanceMatrix.needsUpdate = true; flagM.instanceColor.needsUpdate = true; flagM.castShadow = true; flagM.frustumCulled = false;
  const mk = (M, mat, sh) => { if(M.empty) return null; const m = new THREE.Mesh(M.geometry(), mat); m.receiveShadow = true; m.castShadow = !!sh; group.add(m); return m; };
  mk(MS, matSolid, true); mk(MK, matKill, false); mk(MP, matPad, true);
  group.add(flagM);
  // moving / falling / blinking blocks
  let dynM = null;
  if(dyn.length){ dynM = new THREE.InstancedMesh(unitBox, matDyn, dyn.length); dynM.receiveShadow = true; dynM.castShadow = true; dynM.frustumCulled = false; dyn.forEach((b, i) => dynM.setColorAt(i, _c.set(b.c))); dynM.instanceColor.needsUpdate = true; group.add(dynM); }
  // spinning bars (one instance per arm) and their hub caps
  let barM = null; const nArms = spins.reduce((n, s) => n + s.arms, 0);
  if(nArms){ barM = new THREE.InstancedMesh(unitBox, new THREE.MeshLambertMaterial({ color:0xffffff, emissive:0xff2a10, emissiveIntensity:.3 }), nArms); barM.frustumCulled = false; barM.castShadow = true;
    for(let i = 0; i < nArms; i++) barM.setColorAt(i, _c.set(0xff4a3d)); barM.instanceColor.needsUpdate = true; group.add(barM); }
  // the trophy
  const end = C.cps[C.cps.length - 1];
  const cup = new THREE.Mesh(cupGeo, new THREE.MeshLambertMaterial({ vertexColors:true, emissive:0x7a5200, emissiveIntensity:.35 })); cup.scale.setScalar(1.5); cup.position.set(end.x, end.y, end.z - 0); cup.castShadow = true; group.add(cup);
  // clouds around, and the sky tower's column
  const puffs = [];
  for(const d of C.deco){
    if(d.k === 'cloud') for(let k = 0; k < 4; k++) puffs.push([d.x + (k - 1.5) * d.s * .8, d.y + (k % 2) * d.s * .25, d.z + ((k * 7) % 3 - 1) * d.s * .3, d.s * (k === 1 || k === 2 ? 1 : .75)]);
    if(d.k === 'column'){
      const col = new THREE.Mesh(new THREE.CylinderGeometry(d.r, d.r * 1.05, d.top, 24, 1), new THREE.MeshLambertMaterial({ color:d.c })); col.position.set(d.x, d.top / 2 - 1, d.z); col.receiveShadow = true; group.add(col);
      const RM = new K.Merge(); for(let y = 6; y < d.top; y += 9) RM.add(K.G.cyl, d.x, y, d.z, d.r + .15, .5, d.r + .15, 0, 0, 0, 0xf5b700);
      RM.add(K.G.cone, d.x, d.top + 1.5, d.z, d.r * .8, 5, d.r * .8, 0, 0, 0, 0xf5b700);
      group.add(new THREE.Mesh(RM.geometry(), matSolid));
    }
  }
  if(puffs.length){ const pm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), matCloud, puffs.length); puffs.forEach((p, i) => pm.setMatrixAt(i, _m.compose(_v.set(p[0], p[1], p[2]), _q.identity(), _s.set(p[3] * 1.3, p[3] * .8, p[3])))); pm.instanceMatrix.needsUpdate = true; pm.frustumCulled = false; group.add(pm); }
  scene.add(group);
  CRS = { id:C.id, def:C.def, blocks:C.blocks, cps:C.cps, total:C.total, group, dyn, dynM, spins, barM, nArms, grid, flagM, cup, colors:C.colors };
  // the progress bar wears the course's colours
  const pr = $('#prog'); pr.style.setProperty('--pa', C.def.c2); pr.style.setProperty('--pb', C.def.c1);
  stepWorld(0, true);
  return CRS;
}
/* moving blocks: where every block is now (one clock for all phones), what is solid, and how far it moved (to carry the hero) */
let wT = 0;
function stepWorld(dt, init){
  if(!CRS) return;
  const t = clock(); wT += dt;
  const D = CRS.dyn, M = CRS.dynM;
  for(let i = 0; i < D.length; i++){
    const b = D[i], ox = b.cx, oy = b.cy, oz = b.cz;
    let sx = 1, sy = 1, sz = 1, show = true, shake = 0;
    if(b.t === 'move'){
      const o = Math.sin((t / b.per) * Math.PI * 2 + b.ph) * b.amp;
      b.cx = b.x + (b.ax === 'x' ? o : 0); b.cy = b.y + (b.ax === 'y' ? o : 0); b.cz = b.z + (b.ax === 'z' ? o : 0);
    } else if(b.t === 'blink'){
      const per = b.onT + b.offT, k = ((t + b.ph) % per + per) % per;
      b.on = k < b.onT;
      const left = b.onT - k;
      if(b.on && left < .7) shake = Math.sin(t * 40) > 0 ? 1 : 0;      // flashing before it goes
      if(!b.on){ const g = Math.min(1, (k - b.onT) / .2); sx = sz = sy = 1 - g; show = g < 1; }
      else { const g = Math.min(1, k / .25); sx = sz = sy = g; }
    } else if(b.t === 'fall'){
      // 0 waiting · 1 shaking (stepped on) · 2 gone · back after a while
      if(b.st === 1){ b.tm -= dt; shake = 1; if(b.tm <= 0){ b.st = 2; b.tm = 3.2; b.drop = 0; SFX.crack(); } }
      else if(b.st === 2){ b.tm -= dt; b.drop += dt; if(b.tm <= 0){ b.st = 0; b.drop = 0; b.back = 0; } }
      b.on = b.st !== 2;
      const fall = b.st === 2 ? Math.min(30, b.drop * b.drop * 9) : 0;
      b.cy = b.y - fall; show = b.st !== 2 || b.drop < 1.4;
      b.cx = b.x + (b.st === 1 ? Math.sin(wT * 60) * .05 : 0);
      if(b.st === 0 && b.back < .3){ b.back += dt; const g = Math.min(1, b.back / .3); sx = sy = sz = g; }
    }
    b.dx = init ? 0 : b.cx - ox; b.dy = init ? 0 : b.cy - oy; b.dz = init ? 0 : b.cz - oz;
    if(M){
      if(!show) M.setMatrixAt(i, _m.makeScale(0, 0, 0));
      else M.setMatrixAt(i, _m.compose(_v.set(b.cx, b.cy, b.cz), _q.identity(), _s.set(b.w * sx, b.h * sy, b.d * sz)));
      if(b.t !== 'move'){ const want = shake ? 1 : 0; if(b.sh !== want){ b.sh = want; M.setColorAt(i, _c.set(want ? 0xffffff : b.c)); M.instanceColor.needsUpdate = true; } }
    }
  }
  if(M) M.instanceMatrix.needsUpdate = true;
  // spinning bars
  if(CRS.barM){
    let k = 0;
    for(const s of CRS.spins){
      s.a = t * s.sp + s.ph;
      for(let j = 0; j < s.arms; j++){
        const a = s.a + j * Math.PI * 2 / s.arms, cx = s.x + Math.cos(a) * s.r / 2, cz = s.z - Math.sin(a) * s.r / 2;
        CRS.barM.setMatrixAt(k++, _m.compose(_v.set(cx, s.y, cz), _q.setFromEuler(_e.set(0, a, 0)), _s.set(s.r, s.bh, s.bh)));
      }
    }
    CRS.barM.instanceMatrix.needsUpdate = true;
  }
  matKill.emissiveIntensity = .3 + Math.sin(wT * 4) * .15;
  if(CRS.cup){ CRS.cup.rotation.y = wT * 1.2; }
  seaU.t.value = wT;
}

/* ======================================================================
   Characters
   ====================================================================== */
const myAv = () => { try{ return window.Avatar ? Avatar.load() : null; }catch(e){ return null; } };
function makeHero(id, av){
  let h; try{ h = HEROES[id](id === 'me' ? (av || myAv()) : undefined); }catch(e){ h = HEROES.sara(); }
  K.shadowHero(h);
  const root = new THREE.Group(); root.add(h.grp);
  return { grp:root, kit:h };
}
function drawChar(h, s, x, y, z, f){
  h.grp.position.set(x, y, z); h.grp.rotation.set(0, f, 0);
  poseHero(h.kit, { t:s.t, dt:s.dt, run:s.run, grounded:!s.air, vy:s.vy || 0, sq:s.sq || 0, flip:0 });
  if(s.cheer) h.kit.arms.forEach((a, i) => { a.rotation.x = -.3; a.rotation.z = -a.userData.side * (2.4 + Math.sin(s.t * 12 + i) * .3); });
}
const P = { x:0, y:3, z:0, vx:0, vz:0, vy:0, f:0, gr:true, on:null, jumpT:-9, coyote:0, stepT:0, cp:0, dead:0, runT:0, won:0, sq:0, lastGr:0 };
const RUN = 6.2, JUMP = 8.7, GRAV = 24, R = .34, STEP = .28, HEAD = 1.25;
let hero = null;
function setHero(id){
  heroId = ALL_HEROES.includes(id) ? id : 'sara';
  if(hero) scene.remove(hero.grp);
  hero = makeHero(heroId); scene.add(hero.grp);
  if(typeof mpTrack === 'function') try{ mpTrack(); }catch(e){}
}

/* ======================================================================
   Input: joystick (left), camera drag (right), jump, keyboard
   ====================================================================== */
const touch = $('#touch'), joyEl = $('#joy'), knob = $('#knob'), aBtn = $('#btnA');
const joy = { id:null, x:0, y:0, ox:0, oy:0 }, look = { id:null, x:0, y:0 };
const keys = {};
let joyHome = [90, 0];
function placeJoyHome(){ joyHome = [Math.max(90, SAL + 84), SH - Math.max(96, SH * .2) - SAB * .5]; if(joy.id == null) setJoy(joyHome[0], joyHome[1]); }
function setJoy(x, y){ joyEl.style.left = x + 'px'; joyEl.style.top = y + 'px'; }
touch.addEventListener('pointerdown', e => {
  e.preventDefault(); AU.ac();
  const p = toLayer(e.clientX, e.clientY);
  if(state !== 'play') return;
  if(p.x < SW * .42 && joy.id == null){
    joy.id = e.pointerId; joy.ox = clamp(p.x, Math.max(70, SAL + 64), SW * .42); joy.oy = clamp(p.y, 140, SH - 70);
    setJoy(joy.ox, joy.oy); joyEl.classList.add('on'); moveJoy(p.x, p.y);
  } else if(look.id == null){ look.id = e.pointerId; look.x = p.x; look.y = p.y; }
  try{ touch.setPointerCapture(e.pointerId); }catch(err){}
});
function moveJoy(x, y){
  let dx = x - joy.ox, dy = y - joy.oy; const d = Math.hypot(dx, dy), m = 52;
  if(d > m){ dx *= m / d; dy *= m / d; }
  knob.style.transform = `translate(${dx}px,${dy}px)`;
  joy.x = dx / m; joy.y = dy / m;
}
touch.addEventListener('pointermove', e => {
  const p = toLayer(e.clientX, e.clientY);
  if(e.pointerId === joy.id) moveJoy(p.x, p.y);
  else if(e.pointerId === look.id && state === 'play'){ cam.yaw -= (p.x - look.x) * .0075; cam.pAdj = clamp(cam.pAdj + (p.y - look.y) * .004, -.3, .7); look.x = p.x; look.y = p.y; cam.lookT = performance.now(); }
});
function endPtr(e){
  if(e.pointerId === joy.id){ joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; joyEl.classList.remove('on'); setJoy(...joyHome); }
  if(e.pointerId === look.id){ look.id = null; cam.lookT = performance.now(); }
}
touch.addEventListener('pointerup', endPtr); touch.addEventListener('pointercancel', endPtr);
const pressA = () => { if(state === 'play') P.jumpT = simT; };
aBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); AU.ac(); aBtn.classList.add('on'); pressA(); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => aBtn.addEventListener(t, () => aBtn.classList.remove('on')));
const KEYMAP = { KeyW:'f', ArrowUp:'f', KeyS:'b', ArrowDown:'b', KeyA:'l', ArrowLeft:'l', KeyD:'r', ArrowRight:'r', KeyQ:'cl', KeyE:'cr' };
addEventListener('keydown', e => {
  if(KEYMAP[e.code]){ keys[KEYMAP[e.code]] = true; if(state === 'play') e.preventDefault(); }
  if(state === 'play' && !e.repeat && (e.code === 'Space' || e.code === 'KeyJ')){ pressA(); e.preventDefault(); }
  if((e.code === 'Escape' || e.code === 'KeyP') && state === 'play') showPause();
});
addEventListener('keyup', e => { if(KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });
addEventListener('blur', () => { for(const k in keys) keys[k] = false; });
function clearInput(){ joy.id = null; joy.x = joy.y = 0; look.id = null; knob.style.transform = ''; joyEl.classList.remove('on'); for(const k in keys) keys[k] = false; }
const inp = { x:0, z:0, m:0 };
let testInput = null, simT = 0;
function readInput(dt){
  let ix = joy.x + (keys.r ? 1 : 0) - (keys.l ? 1 : 0), iy = joy.y + (keys.b ? 1 : 0) - (keys.f ? 1 : 0);
  if(testInput){ ix = testInput.x; iy = testInput.y; }
  let m = Math.hypot(ix, iy); if(m > 1){ ix /= m; iy /= m; m = 1; } if(m < .12){ ix = iy = 0; m = 0; }
  if(keys.cl) cam.yaw += 2.2 * dt; if(keys.cr) cam.yaw -= 2.2 * dt;
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  inp.x = rx * ix - fx * iy; inp.z = rz * ix - fz * iy; inp.m = m;
}

/* ======================================================================
   Camera
   ====================================================================== */
const cam = { yaw:0, pAdj:0, dist:6.6, lookT:0, snap:true, x:0, y:2, z:0, tx:0, ty:1, tz:0 };
function updateCamera(dt){
  if(state === 'menu' || state === 'mp' || state === 'select'){
    const c0 = CRS ? CRS.cps[Math.min(CRS.cps.length - 1, 1)] : { x:0, y:3, z:0 }, a = cam.yaw;
    camera.position.set(c0.x + Math.sin(a) * 17, c0.y + 8, c0.z + Math.cos(a) * 17); camera.lookAt(c0.x, c0.y + 1, c0.z); cam.snap = true; return;
  }
  const moving = inp.m > .2;
  if(moving && performance.now() - cam.lookT > 1400) cam.yaw += angDiff(P.f + Math.PI, cam.yaw) * Math.min(1, dt * 1.4 * inp.m);
  const pitch = .4 + cam.pAdj, dist = cam.dist;
  const k = cam.snap ? 1 : 1 - Math.exp(-10 * dt), ky = cam.snap ? 1 : 1 - Math.exp(-5 * dt);
  cam.tx = lerp(cam.tx, P.x, k); cam.ty = lerp(cam.ty, P.y + 1.1, ky); cam.tz = lerp(cam.tz, P.z, k);
  const sx = Math.sin(cam.yaw) * Math.cos(pitch), sz = Math.cos(cam.yaw) * Math.cos(pitch);
  const cx = cam.tx + sx * dist, cy = cam.ty + Math.sin(pitch) * dist, cz = cam.tz + sz * dist;
  const k2 = cam.snap ? 1 : 1 - Math.exp(-12 * dt);
  cam.x = lerp(cam.x, cx, k2); cam.y = lerp(cam.y, Math.max(cy, .8), k2); cam.z = lerp(cam.z, cz, k2); cam.snap = false;
  camera.position.set(cam.x, cam.y, cam.z); camera.lookAt(cam.tx, cam.ty, cam.tz);
}

/* ======================================================================
   The hero: run, jump, land on blocks, checkpoints, back to the flag
   ====================================================================== */
const solidNow = b => b.t !== 'spin' && b.on !== false;
function cpPos(i){ const c = CRS.cps[clamp(i, 0, CRS.cps.length - 1)]; return { x:c.x, y:c.y, z:c.z, h:c.h }; }
function placeAtCp(i){
  const c = cpPos(i), f = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][c.h] || Math.PI;
  Object.assign(P, { x:c.x, y:c.y + .02, z:c.z, vx:0, vz:0, vy:0, f, gr:true, on:null, dead:0 });
  cam.yaw = f + Math.PI; cam.pAdj = 0; cam.snap = true;
}
function respawn(why){
  if(P.dead || P.won) return;
  P.dead = .75;
  if(why === 'water'){ SFX.splash(); burst(P.x, .2, P.z, 22, SPLASH, 3, 1.3, 8, 4, .9); popText('💦 ' + L('أوبس!', 'Oops!', 'Hoppala!')); }
  else { SFX.oops(); burst(P.x, P.y + .6, P.z, 14, WHITE, 2.4, 1, 3, 2, .7); popText('🙈 ' + L('أوبس! ارجع للعلم', 'Oops! Back to the flag', 'Hoppala! Bayrağa dön')); }
  $('#fade').classList.add('on');
  stats.falls++;
}
function reachCp(i){
  if(i <= P.cp || !CRS) return;
  P.cp = i; const r = rec(COURSE); r.cp = i; persist();
  CRS.flagM.setColorAt(i, _c.set(0xffc23d)); CRS.flagM.instanceColor.needsUpdate = true;
  const c = CRS.cps[i];
  if(i >= CRS.total){ finish(); return; }
  SFX.ding(); burst(c.fx, c.y + 2.4, c.fz, 18, SPARK, 2.4, 1, 4, 2.4, .9);
  popText('🚩 ' + N(i) + '/' + N(CRS.total));
  hudKey = '';
}
function colorFlags(){ if(!CRS) return; for(let i = 0; i < CRS.cps.length; i++) CRS.flagM.setColorAt(i, _c.set(i <= P.cp && i > 0 ? 0xffc23d : CRS.def.c1)); CRS.flagM.instanceColor.needsUpdate = true; }
function onLand(b, vyIn){
  if(b.t === 'kill'){ respawn('kill'); return; }
  if(b.t === 'pad'){ P.vy = b.vy; P.gr = false; P.on = null; P.sq = -.25; SFX.boing(); burst(P.x, P.y, P.z, 8, SPARK, 2, .8, 6, 1.5, .5); return; }
  if(b.t === 'fall' && b.st === 0){ b.st = 1; b.tm = .55; }
  if(b.t === 'cp' || b.t === 'end') reachCp(b.i);
  if(vyIn < -6){ SFX.land(); P.sq = .18; }
}
function hitSpin(x, y, z){
  for(const s of cellAt(x, z)){
    if(s.t !== 'spin') continue;
    if(y + HEAD < s.y - s.bh / 2 || y > s.y + s.bh / 2) continue;
    for(let j = 0; j < s.arms; j++){
      const a = s.a + j * Math.PI * 2 / s.arms, ux = Math.cos(a), uz = -Math.sin(a);
      const px = x - s.x, pz = z - s.z, t = clamp(px * ux + pz * uz, 0, s.r);
      if(Math.hypot(px - ux * t, pz - uz * t) < R + s.bh / 2) return true;
    }
  }
  return false;
}
function stepHero(dt){
  simT += dt;
  readInput(dt);
  P.sq *= Math.exp(-10 * dt);
  if(P.dead){ P.dead -= dt; P.vx = P.vz = 0; if(P.dead <= 0){ placeAtCp(P.cp); $('#fade').classList.remove('on'); } return; }
  if(P.won) { P.vx *= .9; P.vz *= .9; }
  else P.runT += dt;
  // ride a moving block
  if(P.on && P.on.dyn){ P.x += P.on.dx; P.y += P.on.dy; P.z += P.on.dz; }
  const want = P.won ? 0 : RUN * inp.m, acc = P.gr ? 22 : 11;
  P.vx += clamp(inp.x * want - P.vx, -acc * dt, acc * dt); P.vz += clamp(inp.z * want - P.vz, -acc * dt, acc * dt);
  if(inp.m > .1) P.f += angDiff(Math.atan2(inp.x, inp.z), P.f) * Math.min(1, dt * 14);
  // jump (buffered a little, and a short moment after walking off an edge)
  P.coyote = P.gr ? .1 : Math.max(0, P.coyote - dt);
  if(simT - P.jumpT < .15 && (P.gr || P.coyote > 0) && P.vy <= .5 && !P.won){ P.vy = JUMP; P.gr = false; P.on = null; P.coyote = 0; P.jumpT = -9; SFX.jump(); P.sq = -.15; }
  // sideways: push out of blocks
  let nx = P.x + P.vx * dt, nz = P.z + P.vz * dt;
  const list = cellAt(nx, nz);
  for(const b of list){
    if(!solidNow(b)) continue;
    const top = b.cy + b.h / 2, bot = b.cy - b.h / 2;
    if(top <= P.y + STEP || bot >= P.y + HEAD) continue;
    const hx = b.w / 2, hz = b.d / 2, qx = clamp(nx, b.cx - hx, b.cx + hx), qz = clamp(nz, b.cz - hz, b.cz + hz);
    let dx = nx - qx, dz = nz - qz; const d2 = dx * dx + dz * dz;
    if(d2 >= R * R) continue;
    if(b.t === 'kill'){ respawn('kill'); return; }
    if(d2 > 1e-8){ const d = Math.sqrt(d2); nx = qx + dx / d * R; nz = qz + dz / d * R; }
    else { // inside: out by the nearest side
      const l = nx - (b.cx - hx), r = b.cx + hx - nx, f = nz - (b.cz - hz), k = b.cz + hz - nz, m = Math.min(l, r, f, k);
      if(m === l) nx = b.cx - hx - R; else if(m === r) nx = b.cx + hx + R; else if(m === f) nz = b.cz - hz - R; else nz = b.cz + hz + R;
    }
  }
  P.x = nx; P.z = nz;
  // up and down
  const vyIn = P.vy;
  P.vy -= GRAV * dt; if(P.vy < -30) P.vy = -30;
  let ny = P.y + P.vy * dt, ground = -1e9, gb = null;
  const fr = R * .75;
  for(const b of list){
    if(!solidNow(b)) continue;
    if(Math.abs(P.x - b.cx) > b.w / 2 + fr || Math.abs(P.z - b.cz) > b.d / 2 + fr) continue;
    const top = b.cy + b.h / 2, bot = b.cy - b.h / 2;
    if(top <= P.y + STEP && top > ground){ ground = top; gb = b; }
    // bump the head
    if(P.vy > 0 && bot >= P.y + HEAD - .05 && ny + HEAD > bot){ ny = bot - HEAD; P.vy = 0; }
  }
  const wasGr = P.gr;
  const landed = gb && P.vy <= 0 && (ny <= ground || (wasGr && ground > P.y - .35));
  P.y = ny;
  if(landed){ const prev = P.on; P.y = ground; P.vy = 0; P.gr = true; P.on = gb; if(!wasGr || prev !== gb) onLand(gb, vyIn); }
  else { P.gr = false; P.on = null; }
  if(P.gr && P.on && P.on.t === 'fall' && P.on.st === 0){ P.on.st = 1; P.on.tm = .55; }
  if(P.dead) return;
  if(hitSpin(P.x, P.y, P.z)){ respawn('kill'); return; }
  if(P.y < -.4){ respawn('water'); return; }
  if(P.gr && inp.m > .3){ P.stepT -= dt * inp.m; if(P.stepT <= 0){ P.stepT = .28; SFX.step(); } }
}

/* ======================================================================
   HUD
   ====================================================================== */
const hudEl = $('#hud'), labelsEl = $('#labels'), progEl = $('#prog'), chipEl = $('#roomChip');
let hudKey = '', state = 'menu';
function setPlayUI(on){ hudEl.hidden = !on; joyEl.hidden = !on; aBtn.hidden = !on; progEl.hidden = !on; chipEl.hidden = !on; hudKey = ''; }
function hudFrame(){
  const tk = [P.cp, CRS && CRS.total, Math.floor(P.runT), modeText()].join('|');
  if(tk === hudKey) return;
  hudKey = tk;
  const tot = CRS ? CRS.total : 1, pct = Math.round(P.cp / tot * 100);
  $('#progTxt').textContent = N(P.cp) + '/' + N(tot) + ' (' + N(pct) + '%)';
  $('#progFill').style.width = 'calc((100% - 6px) * ' + (P.cp / tot) + ')';
  $('#hudTime').textContent = '⏱ ' + fmtT(P.runT);
  $('#hudName').textContent = CDEF(COURSE).e + ' ' + cName(COURSE);
  chipEl.textContent = modeText();
}
function popText(text){ const box = $('#pops'); while(box.children.length > 1) box.firstChild.remove(); const d = document.createElement('div'); d.className = 'pop'; d.textContent = text; box.appendChild(d); setTimeout(() => d.remove(), 1700); }
let toastTO = 0;
function toast(text, ms = 3500){ const el = $('#toast'); el.textContent = text; el.hidden = false; clearTimeout(toastTO); toastTO = setTimeout(() => { el.hidden = true; }, ms); }
function project(el, x, y, z, on){
  if(on){ _v.set(x, y, z).project(camera); if(_v.z > 1 || Math.abs(_v.x) > 1.15 || Math.abs(_v.y) > 1.15) on = false; }
  if(el.hidden !== !on) el.hidden = !on;
  if(on) el.style.transform = `translate(${(_v.x * SW / 2 + SW / 2).toFixed(1)}px,${(-_v.y * SH / 2 + SH / 2).toFixed(1)}px) translate(-50%,-100%)`;
  return on;
}

/* ======================================================================
   Cards: hub (the 8 courses), hero picker, pause, trophy
   ====================================================================== */
const overlay = $('#overlay'), card = $('#card');
function showOverlay(cls){ overlay.hidden = false; overlay.className = 'overlay ' + (cls || ''); }
function hideOverlay(){ overlay.hidden = true; }
const charImg = id => '../worlds/chars/' + (HEROES[id] ? id : 'sara') + '.png';
function myHeroBtn(id = 'bMyHero'){ return `<button class="hero-btn" id="${id}" style="--c:${heroCol(heroId)}"><img src="${charImg(heroId)}" alt=""><span>${heroName(heroId)}</span> 🔄</button>`; }
function sndBtn(){ return `<button class="icon-btn sndbtn" id="bSnd" aria-label="${L('الصوت', 'Sound', 'Ses')}">${AU.muted ? '🔇' : '🔊'}</button>`; }
function wireSnd(){ const b = $('#bSnd'); if(b) b.onclick = () => { AU.setMuted(!AU.muted); b.textContent = AU.muted ? '🔇' : '🔊'; if(!AU.muted) SFX.tap(); }; }
function tileInfo(id){
  const r = SAVE.c[id], tot = CDEF(id).stages;
  if(r && r.wins) return '🏆 ' + (r.best ? fmtT(r.best) : '');
  return N(r ? Math.min(r.cp, tot) : 0) + '/' + N(tot);
}
function showTitle(){
  if(!MP.pub && (MP.t || MP.screen !== 'off')) coStop();
  if(MP.screen === 'off' && booted) mpCourseChanged();
  state = 'menu'; setPlayUI(false); clearInput();
  showOverlay('clear'); card.className = 'card bare';
  card.innerHTML = `${sndBtn()}<div class="hub">
    <div class="top"><span class="logo">🧗</span><h1>${GAME_NAME}</h1></div>
    <div class="courses">${COURSES.map(c => `<button class="crs" data-c="${c.id}" style="--a:${c.c1};--b:${c.c2}">${SAVE.c[c.id] && SAVE.c[c.id].wins ? '<span class="cup">🏆</span>' : ''}<i>${c.e}</i><b>${L(c.n[0], c.n[1], c.n[2])}</b><small>${tileInfo(c.id)}</small></button>`).join('')}</div>
    <div class="row">${myHeroBtn()}<button class="big-btn pink" id="bMP">👫 ${L('العب مع أصحابك', 'Play with friends', 'Arkadaşlarla oyna')}</button></div></div>`;
  wireSnd();
  card.querySelectorAll('.crs').forEach(b => b.onclick = () => { AU.ac(); SFX.tap(); startCourse(b.dataset.c); });
  $('#bMP').onclick = () => { AU.ac(); SFX.tap(); mpMenu(); };
  $('#bMyHero').onclick = () => { SFX.tap(); showSelect('menu'); };
}
let selFrom = 'menu';
function showSelect(from){
  selFrom = from || 'menu'; state = 'select';
  showOverlay('dim'); card.className = 'card wide';
  card.innerHTML = `<h2>🧗 ${L('مين بدو يلعب؟', 'Who will play?', 'Kim oynayacak?')}</h2>
    <div class="heroes">${ALL_HEROES.map(id => `<button class="hero${id === heroId ? ' on' : ''}" data-h="${id}" style="--c:${heroCol(id)}"><img src="${charImg(id)}" alt=""><b>${heroName(id)}</b></button>`).join('')}</div>
    <div class="row"><button class="big-btn" id="bOk">✅ ${L('تمام', 'OK', 'Tamam')}</button></div>`;
  card.querySelectorAll('.hero').forEach(b => b.onclick = () => { SAVE.hero = b.dataset.h; persist(); setHero(b.dataset.h); SFX.tap(); card.querySelectorAll('.hero').forEach(x => x.classList.toggle('on', x === b)); });
  $('#bOk').onclick = () => { SFX.tap(); backFromSelect(); };
}
function backFromSelect(){ if(selFrom === 'pause') showPause(true); else if(selFrom === 'mp'){ if(mpActive() && MP.screen === 'lobby') mpLobby(); else mpMenu(); } else showTitle(); }
function showPause(force){
  if(state !== 'play' && !force) return;
  state = 'pause'; clearInput();
  showOverlay('dim'); card.className = 'card wide';
  const r = rec(COURSE);
  card.innerHTML = `${sndBtn()}<h2>⏸️ ${L('استراحة', 'Paused', 'Mola')}</h2>
    <p>${CDEF(COURSE).e} ${cName(COURSE)} · ${modeText()}</p>
    <div class="row"><span class="tag" style="--rc:#ffe27a">🚩 ${N(P.cp)}/${N(CRS.total)}</span><span class="tag" style="--rc:#cfe9ff">⏱ ${fmtT(P.runT)}</span>${r.best ? `<span class="tag" style="--rc:#ffe9b0">🏆 ${fmtT(r.best)}</span>` : ''}</div>
    <div class="row"><button class="big-btn mint" id="bResume">▶️ ${L('كمّل', 'Continue', 'Devam')}</button>${myHeroBtn()}</div>
    <div class="row"><button class="ghost-btn" id="bRestart">🔁 ${L('من الأول', 'Start over', 'Baştan başla')}</button><button class="ghost-btn" id="bMenu">🗺️ ${L('كل الدروب', 'All courses', 'Tüm parkurlar')}</button></div>
    <button class="exit-btn" id="bExit">🚪 ${L('اطلع من اللعبة', 'Leave the game', 'Oyundan çık')}</button>`;
  wireSnd();
  $('#bResume').onclick = () => { SFX.tap(); resume(); };
  $('#bMyHero').onclick = () => { SFX.tap(); showSelect('pause'); };
  $('#bRestart').onclick = () => { SFX.tap(); restartCourse(); resume(); };
  $('#bMenu').onclick = () => { SFX.tap(); saveRun(); persist(true); goHub(); };
  $('#bExit').onclick = () => { saveRun(); persist(true); try{ coStop(); }catch(e){} location.href = '../'; };
}
function resume(){ hideOverlay(); state = 'play'; setPlayUI(true); hudKey = ''; last = performance.now(); }
$('#btnPause').onclick = () => { SFX.tap(); showPause(); };
function saveRun(){ if(!CRS) return; const r = rec(COURSE); r.cp = P.won ? 0 : P.cp; r.t = P.won ? 0 : P.runT; }
/* the hub: in a private room the others stay with me; in the public course I keep my shard (the others see I'm away) */
function goHub(){ state = 'menu'; showTitle(); }

/* ---------- start a course ---------- */
function startCourse(id, opt = {}){
  if(!COURSE_IDS.includes(id)) id = 'clouds';
  if(CRS && COURSE !== id) saveRun();
  const changed = !CRS || CRS.id !== id;
  COURSE = id; SAVE.last = id; persist();
  if(changed) buildCourse(id);
  const r = rec(id);
  P.cp = clamp(r.cp, 0, CRS.total - 1); P.runT = r.t || 0; P.won = 0; P.dead = 0;
  colorFlags(); placeAtCp(P.cp);
  $('#fade').classList.remove('on');
  hideOverlay(); state = 'play'; setPlayUI(true); hudKey = '';
  if(changed || opt.rejoin || MP.screen === 'off') mpCourseChanged();
  if(!opt.quiet) toast(CDEF(id).e + ' ' + cName(id) + ' — ' + cSub(id), 2800);
  try{ if(window.World && World.track) World.track('play', 'obby'); }catch(e){}
}
function restartCourse(){ const r = rec(COURSE); r.cp = 0; r.t = 0; P.cp = 0; P.runT = 0; P.won = 0; colorFlags(); placeAtCp(0); hudKey = ''; persist(); }
function finish(){
  if(P.won) return;
  P.won = 1; const tm = P.runT, r = rec(COURSE), first = !r.wins;
  r.wins++; const best = !r.best || tm < r.best; if(best) r.best = Math.round(tm * 10) / 10;
  r.cp = 0; r.t = 0; persist(true);
  SFX.win();
  const c = CRS.cps[CRS.cps.length - 1];
  for(let i = 0; i < 4; i++) setTimeout(() => burst(c.x, c.y + 2, c.z, 30, SPARK.concat(WHITE), 5, 1.2, 6, 4, 1.4), i * 250);
  const coins = worldCoins(first ? 15 : 8, L('لأوبي بوبو', 'for Bobo Obby', 'Bobo Obby için'));
  hudKey = '';
  mpSend('win', {});
  setTimeout(() => {
    if(state !== 'play') return;
    state = 'done'; setPlayUI(false); clearInput();
    showOverlay('dim'); card.className = 'card';
    const nx = COURSE_IDS[(COURSE_IDS.indexOf(COURSE) + 1) % COURSE_IDS.length];
    card.innerHTML = `<div class="bigstar">🏆</div><h2>${L('وصلت للكاس!', 'You reached the trophy!', 'Kupaya ulaştın!')}</h2>
      <p>${CDEF(COURSE).e} ${cName(COURSE)}</p>
      <div class="row"><span class="tag" style="--rc:#cfe9ff">⏱ ${fmtT(tm)}</span><span class="tag" style="--rc:#ffe9b0">${best ? '⭐ ' + L('أحسن وقت!', 'Best time!', 'En iyi süre!') : '🏆 ' + fmtT(r.best)}</span>${coins ? `<span class="tag" style="--rc:#ffe27a">+${N(coins)} 🪙</span>` : ''}</div>
      <div class="row"><button class="big-btn mint" id="bNext">${CDEF(nx).e} ${cName(nx)} ▶️</button></div>
      <div class="row"><button class="ghost-btn" id="bAgain">🔁 ${L('مرة كمان', 'Again', 'Tekrar')}</button><button class="ghost-btn" id="bHub">🗺️ ${L('كل الدروب', 'All courses', 'Tüm parkurlar')}</button></div>`;
    $('#bNext').onclick = () => { SFX.tap(); startCourse(nx); };
    $('#bAgain').onclick = () => { SFX.tap(); startCourse(COURSE); };
    $('#bHub').onclick = () => { SFX.tap(); goHub(); };
  }, 1800);
}

/* ======================================================================
   Main loop / auto quality
   ====================================================================== */
const stats = { falls:0 };
let last = performance.now(), fpsT = 0, fpsN = 0, lowT = 0, frozen = false, lastFps = 0;
function frame(now){
  requestAnimationFrame(frame);
  if(frozen) return;
  const rdt = Math.min(.5, Math.max(0, (now - last) / 1000)); let dt = Math.min(.05, rdt); last = now;
  const t = now / 1000;
  stepWorld(dt);
  if(state === 'play' || state === 'done'){ const n = dt > 1 / 50 ? 2 : 1; for(let i = 0; i < n; i++){ stepHero(dt / n); if(i < n - 1) for(const b of CRS.dyn){ b.dx = b.dy = b.dz = 0; } } }
  if(state === 'play') hudFrame();
  mpFrame(dt); stepRemotes(dt);
  if(state === 'menu' || state === 'mp' || state === 'select') cam.yaw += dt * .08;
  const air = !P.gr;
  drawChar(hero, { t, dt, run:clamp(Math.hypot(P.vx, P.vz) / RUN, 0, 1), air, vy:P.vy, sq:P.sq, cheer:P.won && P.gr }, P.x, P.y, P.z, P.f);
  hero.grp.visible = state !== 'menu' && state !== 'mp' && state !== 'select' && !(P.dead && P.dead < .45);
  // the soft shadow under the hero: on the block below
  let g = -1e9; for(const b of cellAt(P.x, P.z)){ if(!solidNow(b) || Math.abs(P.x - b.cx) > b.w / 2 || Math.abs(P.z - b.cz) > b.d / 2) continue; const tp = b.cy + b.h / 2; if(tp <= P.y + .05 && tp > g) g = tp; }
  blob.visible = hero.grp.visible && g > -1e8; if(blob.visible){ blob.position.set(P.x, g + .03, P.z); const bs = clamp(1 - (P.y - g) * .15, .35, 1); blob.scale.set(bs, 1, bs); }
  updateCamera(dt); updateParts(dt);
  sun.position.set(P.x + 22, P.y + 40, P.z + 14); sun.target.position.set(P.x, P.y, P.z);
  sky.position.copy(camera.position); sea.position.x = Math.round(camera.position.x / 50) * 50; sea.position.z = Math.round(camera.position.z / 50) * 50;
  placeRemoteLabels();
  renderer.render(scene, camera);
  fpsT += rdt; fpsN++;
  if(fpsT > 2){ const fps = fpsN / fpsT; lastFps = fps; fpsT = 0; fpsN = 0; if(fps < 42 && state === 'play' && quality > 0 && QS.get('q') == null){ lowT++; if(lowT >= 2){ quality--; lowT = 0; applyQuality(); } } else lowT = 0; }
}

/* ======================================================================
   Online: public shards per course + private rooms. Only positions travel ('pos' ~7×/s; 'hi' asks the others to
   send theirs now; 'win' = I reached the trophy). Names never travel: only the friend code (presence 'fc').
   ====================================================================== */
const MP_URL = 'https://vgpwtrzplggvlsuvqsas.supabase.co', MP_KEY = 'sb_publishable_D9thEhZlZnfn0t06j8h1Rw_H-LVF786';
const MP_EVENTS = ['pos', 'hi', 'win'];
const MP_MAX = 4;
/* public: `bobo-obby-<course>-pub-<n>`; a private room: `bobo-obby-<room>` (one room for all the courses) */
const topicOf = code => 'bobo-obby-' + (/^pub-/.test(code) ? COURSE + '-' : '') + code;
function loadSupabase(){
  if(window.supabase && window.supabase.createClient) return Promise.resolve();
  if(loadSupabase.p) return loadSupabase.p;
  return (loadSupabase.p = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = '../supabase.js';
    s.onload = () => (window.supabase && window.supabase.createClient) ? res() : rej(new Error('no client'));
    s.onerror = () => { loadSupabase.p = null; s.remove(); rej(new Error('load')); };
    document.head.appendChild(s);
  }));
}
class SupabaseTransport{
  async open(code, id, h){
    if(navigator.onLine === false) throw new Error('offline');
    await loadSupabase();
    if(this.closed) throw new Error('cancelled');
    this.rt = window.BoboRT.open({ url:MP_URL, key:MP_KEY, topic:topicOf(code), id, events:MP_EVENTS, eps:30, h });
    await this.rt.ready;
  }
  track(meta){ if(this.rt) this.rt.track(meta); }
  send(ev, payload){ if(this.rt) this.rt.send(ev, payload); }
  close(){ this.closed = true; if(this.rt){ this.rt.close(); this.rt = null; } }
}
/* ?mp=local: tabs of the same browser talk through a BroadcastChannel (tests) */
class LocalTransport{
  open(code, id, h){
    this.id = id; this.h = h; this.meta = null; this.peers = new Map(); this.ready = false;
    const bc = this.bc = new BroadcastChannel(topicOf(code));
    bc.onmessage = e => {
      const m = e.data || {};
      if(m.k === 'hb'){ const old = this.peers.get(m.from), js = JSON.stringify(m.meta); this.peers.set(m.from, { meta:m.meta, js, last:Date.now() }); if(!old || old.js !== js) this.sync(); }
      else if(m.k === 'hello'){ if(this.meta) this.beat(); }
      else if(m.k === 'bye'){ if(this.peers.delete(m.from)) this.sync(); }
      else if(m.k === 'b') h.msg(m.ev, m.p);
    };
    this.iv = setInterval(() => {
      if(this.meta) this.beat();
      const now = Date.now(); let ch = false;
      for(const [k, p] of this.peers) if(now - p.last > 6000){ this.peers.delete(k); ch = true; }
      if(ch) this.sync();
    }, 1000);
    bc.postMessage({ k:'hello', from:id });
    return new Promise(res => setTimeout(() => { this.ready = true; res(); this.sync(); }, 400));
  }
  sync(){
    if(!this.ready || !this.bc) return;
    const list = [...this.peers].map(([k, p]) => Object.assign({}, p.meta, { id:k }));
    if(this.meta) list.push(Object.assign({}, this.meta, { id:this.id }));
    this.h.presence(list);
  }
  beat(){ if(this.bc) this.bc.postMessage({ k:'hb', from:this.id, meta:this.meta }); }
  track(meta){ this.meta = Object.assign({}, meta); this.beat(); setTimeout(() => this.sync(), 0); }
  send(ev, p){ if(this.bc) this.bc.postMessage({ k:'b', ev, p }); }
  close(){ clearInterval(this.iv); if(this.bc){ if(this.meta) this.bc.postMessage({ k:'bye', from:this.id }); this.bc.close(); this.bc = null; } }
}
const MP = { t:null, id:null, code:null, list:[], players:[], meta:null, hostId:null, synced:false, screen:'off', tok:0, typed:'', inviteFor:null, err:'',
  pub:false, lx:0, lz:0, ly:0, sentAt:0, shard:0, status:'off', joining:0, back:0, reT:0, sig:'', wasMoving:false, away:false, joinToastT:0, hostKey:'' };
window.__boboRoom = () => (MP.t && MP.meta && MP.code && !MP.pub) ? MP.code : null;
let ME = null;
const mpActive = () => !!(MP.t && MP.meta);
const mpNewId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const mpSort = (a, b) => ((a.o || 0) - (b.o || 0)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const okHero = h => ALL_HEROES.includes(h) ? h : 'sara';
const okCourse = c => COURSE_IDS.includes(c) ? c : null;
const okAv = av => {
  try{
    if(!window.Avatar || !av || typeof av !== 'object') return null;
    const o = {};
    for(const k of Object.keys(av).slice(0, 30)){ const v = av[k]; if(v === null || typeof v === 'boolean' || (typeof v === 'number' && isFinite(v)) || (typeof v === 'string' && /^[A-Za-z][A-Za-z0-9]{0,15}$/.test(v) && !(v in Object.prototype))) o[k] = v; }
    return Avatar.normalize(o);
  }catch(e){ return null; }
};
const numIn = (v, a, b, d = 0) => { v = +v; return isFinite(v) ? clamp(v, a, b) : d; };
const r2 = v => Math.round(v * 100) / 100;
const avPic = new Map();
function heroPic(hero, av){ if(hero !== 'me' || !av || !window.Avatar) return charImg(hero); const k = JSON.stringify(av); if(!avPic.has(k)){ try{ avPic.set(k, Avatar.portrait(av)); }catch(e){ avPic.set(k, charImg('sara')); } } return avPic.get(k); }

/* «أصحابي»: tell friends which room I'm in (every call is guarded). */
const FR_GAME = 'obby';
let frRoomCode = null, frRoomIv = 0;
function frRoom(code){
  try{
    if(!(window.Friends && Friends.has()) || code === frRoomCode) return;
    clearInterval(frRoomIv); frRoomIv = 0; frRoomCode = code;
    const safe = f => { try{ const p = f(); if(p && p.catch) p.catch(() => {}); }catch(e){} };
    if(code){ const beat = () => safe(() => Friends.setRoom(code, FR_GAME)); beat(); frRoomIv = setInterval(beat, 60000); }
    else safe(() => Friends.setRoom(null));
  }catch(e){}
}
addEventListener('pagehide', () => { try{ if(frRoomCode && window.Friends){ clearInterval(frRoomIv); frRoomIv = 0; frRoomCode = null; Friends.setRoom(null, null, true); } }catch(e){} });
addEventListener('pagehide', () => { try{ if(MP.t) mpClose(); }catch(e){} });

function mpClose(){
  frRoom(null);
  if(MP.t){ try{ MP.t.close(); }catch(e){} }
  MP.t = null; MP.meta = null; MP.list = []; MP.players = []; MP.hostId = null; MP.hostKey = ''; MP.synced = false;
  for(const id of [...RM.keys()]) dropRemote(id);
}
function myMeta(){ return { fc:BoboRT.fc(), hero:heroId, av:heroId === 'me' ? myAv() : null, cr:COURSE }; }
/* the course changed: the public run moves to that course's shards; in a private room the others just see my new course */
function mpCourseChanged(){
  if(MP.screen === 'off' || MP.pub){ MP.tok++; mpClose(); MP.joining = 0; clearTimeout(MP.reT); MP.reT = 0; MP.screen = 'off'; MP.shard = 0; MP.back = 0; MP.status = 'connecting'; hudKey = ''; pubJoin(1); }
  else if(mpActive()){ mpTrack(); MP.sig = ''; MP.sentAt = 0; }
}
async function mpOpen(code, how){
  mpClose(); MP.pub = false; clearTimeout(MP.reT); MP.reT = 0;
  const t = MP_LOCAL ? new LocalTransport() : new SupabaseTransport(), tok = ++MP.tok;
  MP.t = t; MP.code = code; MP.id = MP.id || mpNewId();
  const live = () => MP.t === t && MP.tok === tok;
  try{ await t.open(code, MP.id, mpHandlers(t, live)); }catch(e){ if(live()) mpClose(); throw e; }
  if(!live()) throw new Error('cancelled');
  const t0 = performance.now();
  t.track({ ph:'probe' });
  await new Promise(res => { const chk = () => (MP.synced || performance.now() - t0 > 6000 || !live()) ? res() : setTimeout(chk, 40); chk(); });
  if(MP.synced) await new Promise(r => setTimeout(r, 300));
  if(!live()) throw new Error('cancelled');
  const others = MP.list.filter(p => p.id !== MP.id);
  if(how === 'create' && others.length){ mpClose(); return 'busy'; }
  if(how === 'join' && !others.length){ mpClose(); return 'nobody'; }
  if(others.length >= MP_MAX){ mpClose(); return 'full'; }
  MP.meta = Object.assign(myMeta(), { o:others.reduce((m, p) => Math.max(m, p.o || 0), 0) + 1, ph:'play' });
  t.track(MP.meta);
  MP.hostId = how === 'create' ? MP.id : others.slice().sort(mpSort)[0].id;
  mpPresence(MP.list);
  frRoom(code);
  return 'ok';
}
function mpHandlers(t, live){
  return {
    presence:list => { if(live()) mpPresence(list); },
    msg:(ev, p) => { if(live() && p && typeof p === 'object' && typeof p.id === 'string') mpMsg(ev, p); },
    status:s => { if(!live()) return; if(s === 'up'){ mpTrack(); MP.sig = ''; mpSend('hi', {}); } hudKey = ''; }
  };
}
/* the public course: join the first shard `bobo-obby-<course>-pub-<n>` with room (< CAP kids) */
async function pubJoin(from = 1){
  if(MP.joining || (MP.screen !== 'off' && MP.screen !== 'pub')) return;
  const tok = ++MP.tok; MP.joining = tok;
  MP.pub = true; MP.screen = 'pub'; MP.status = 'connecting'; hudKey = '';
  clearTimeout(MP.reT); MP.reT = 0;
  try{
    for(let n = Math.max(1, from); n <= SHARDS; n++){
      if(MP.tok !== tok) return;
      mpClose(); MP.pub = true;
      const t = MP_LOCAL ? new LocalTransport() : new SupabaseTransport();
      MP.t = t; MP.code = 'pub-' + n; MP.id = MP.id || mpNewId();
      const live = () => MP.t === t && MP.tok === tok;
      try{ await t.open(MP.code, MP.id, mpHandlers(t, live)); }catch(e){ if(live()) mpClose(); throw e; }
      if(!live()) return;
      const t0 = performance.now(); t.track({ ph:'probe' });
      await new Promise(res => { const chk = () => (MP.synced || performance.now() - t0 > 6000 || !live()) ? res() : setTimeout(chk, 40); chk(); });
      if(MP.synced) await new Promise(r => setTimeout(r, 250));
      if(!live()) return;
      const others = MP.list.filter(p => p.id !== MP.id);
      if(others.length >= CAP) continue;
      const used = new Set(others.map(p => p.c | 0)); let c = 0; while(used.has(c)) c++;
      MP.shard = n; MP.back = 0;
      MP.meta = Object.assign(myMeta(), { ph:'play', c, o:others.reduce((m, p) => Math.max(m, +p.o || 0), 0) + 1 });
      t.track(MP.meta); MP.status = 'on'; hudKey = '';
      mpPresence(MP.list);
      MP.sig = ''; MP.sentAt = 0; mpSend('hi', {});
      return;
    }
    mpClose(); MP.status = 'full'; pubRetry(30000);
  }catch(e){ if(MP.tok === tok){ mpClose(); MP.status = 'down'; MP.joining = 0; pubRetry(); } }
  finally{ if(MP.joining === tok) MP.joining = 0; hudKey = ''; }
}
function pubRetry(ms){
  if(MP.reT || MP.screen !== 'pub') return;
  MP.back = Math.min(30000, MP.back ? MP.back * 2 : 2000);
  MP.reT = setTimeout(() => { MP.reT = 0; if(MP.screen === 'pub' && !MP.joining && !mpActive()) pubJoin(MP.shard || 1); }, ms || MP.back);
}
addEventListener('online', () => { if(MP.screen === 'pub' && !mpActive() && !MP.joining){ clearTimeout(MP.reT); MP.reT = 0; MP.back = 0; pubJoin(MP.shard || 1); } });
function mpTrack(){ if(MP.t && MP.meta){ Object.assign(MP.meta, myMeta()); MP.meta.fc = MP.meta.fc || BoboRT.fc(); MP.t.track(MP.meta); } }
function mpSend(ev, p){ if(MP.t && MP.meta) MP.t.send(ev, Object.assign({ id:MP.id }, p)); }
function mpPresence(list){
  list = (list || []).filter(p => p && p.ph !== 'probe');
  BoboRT.see(list, () => { if(MP.screen === 'lobby') mpLobbyDraw(); });
  MP.list = list; MP.synced = true;
  if(!MP.meta) return;
  const all = list.filter(p => p.id !== MP.id).concat([Object.assign({}, MP.meta, { id:MP.id })]).sort(mpSort);
  const max = MP.pub ? CAP : MP_MAX, mine = all.findIndex(p => p.id === MP.id);
  if(mine >= max){
    if(MP.pub){ if(!MP.joining){ const n = MP.shard + 1; MP.tok++; mpClose(); MP.screen = 'pub'; setTimeout(() => pubJoin(n), 50); } return; }
    coStop(); showTitle(); toast(L('الغرفة مليانة 🙈', 'The room is full 🙈', 'Oda dolu 🙈')); return;
  }
  const before = MP.players.map(p => p.id);
  MP.players = all.slice(0, max);
  if(MP.hostId && !MP.players.some(p => p.id === MP.hostId)) MP.hostId = MP.players[0] && MP.players[0].id;
  remoteSync(MP.players);
  // a private room follows the host's course
  if(!MP.pub && MP.hostId && MP.hostId !== MP.id){
    const h = MP.players.find(p => p.id === MP.hostId), hc = h && okCourse(h.cr), key = MP.hostId + ':' + hc;
    if(hc && key !== MP.hostKey){ MP.hostKey = key; if(hc !== COURSE && (state === 'play' || state === 'pause' || state === 'done')) setTimeout(() => { startCourse(hc); toast('👫 ' + cName(hc)); }, 0); else if(hc !== COURSE){ COURSE = hc; mpTrack(); } }
  }
  const joined = MP.players.filter(p => p.id !== MP.id && !before.includes(p.id));
  const now = performance.now();
  if(joined.length && before.length && state === 'play' && now - MP.joinToastT > 4000){
    MP.joinToastT = now; SFX.hi();
    toast('👋 ' + joined.slice(0, 3).map(p => nameOf(RM.get(p.id))).join('، ') + ' ' + L('إجا يلعب معك!', 'came to play!', 'oynamaya geldi!'), 2600);
  }
  MP.sig = ''; MP.sentAt = 0;
  if(MP.screen === 'lobby') mpLobbyDraw();
  hudKey = '';
}
function mpMsg(ev, p){
  if(ev === 'pos'){ onPos(p); return; }
  if(ev === 'hi'){ MP.sig = ''; MP.sentAt = 0; return; }
  if(ev === 'win'){ const a = RM.get(p.id); if(a && a.vis && state === 'play'){ a.winT = performance.now(); toast('🏆 ' + nameOf(a) + ' ' + L('وصل للكاس!', 'reached the trophy!', 'kupaya ulaştı!'), 2600); } return; }
}
/* position: ~7×/s while moving, one last update when stopping, then a keep-alive every ~3 s; 'away' = on the hub */
const POS_HZ = 7;
function mpFrame(dt){
  if(!mpActive()) return;
  MP.fcT = (MP.fcT || 0) - dt;
  if(MP.meta && !MP.meta.fc && MP.fcT <= 0){
    MP.fcT = 2; const c = BoboRT.fc();
    if(c){ MP.meta.fc = c; MP.t.track(MP.meta); }
    else if(!MP.fcAsked && window.Friends && Friends.has && Friends.has()){ MP.fcAsked = true; try{ const q = Friends.me(); if(q && q.catch) q.catch(() => {}); }catch(e){} }
  }
  const now = performance.now(), since = now - (MP.sentAt || 0);
  const inCourse = state === 'play' || state === 'pause' || state === 'done';
  if(!inCourse){
    if(!MP.away || since > 3000){ MP.away = true; MP.sentAt = now; MP.sig = 'away'; mpSend('pos', { away:1, cr:COURSE }); }
    return;
  }
  const moved = Math.abs(P.x - MP.lx) + Math.abs(P.z - MP.lz) + Math.abs(P.y - MP.ly) > .03;
  const moving = moved || !P.gr || Math.hypot(P.vx, P.vz) > .05;
  const sig = COURSE + ':' + P.cp + ':' + (P.won ? 1 : 0);
  const due = sig !== MP.sig || MP.away || (moving ? since >= 1000 / POS_HZ : (MP.wasMoving || since > 3000));
  MP.wasMoving = moving;
  if(!due) return;
  MP.sig = sig; MP.away = false; MP.sentAt = now; MP.lx = P.x; MP.lz = P.z; MP.ly = P.y;
  mpSend('pos', { x:r2(P.x), y:r2(P.y), z:r2(P.z), f:r2(P.f), m:r2(clamp(Math.hypot(P.vx, P.vz) / RUN, 0, 1)), air:P.gr ? 0 : 1, vy:r2(P.vy), s:P.cp, cr:COURSE, w:P.won ? 1 : 0 });
}
function coStop(){ MP.tok++; mpClose(); MP.pub = false; MP.joining = 0; clearTimeout(MP.reT); MP.reT = 0; MP.screen = 'off'; }

/* ---------- the other kids on the course ---------- */
const RM = new Map();
function labelEl(){ const d = document.createElement('div'); d.className = 'nm'; d.hidden = true; d.dir = 'auto'; labelsEl.appendChild(d); return d; }
function dropRemote(id){ const a = RM.get(id); if(!a) return; if(a.h) a.h.grp.parent && a.h.grp.parent.remove(a.h.grp); a.lbl.remove(); RM.delete(id); }
/* the name over a head: only the server's name for the kid's friend code; otherwise «<hero> <number>» */
function nameOf(a){
  if(!a) return '';
  const n = BoboRT.who(a.id, '');
  if(n) return n;
  return (a.hero === 'me' ? L('صاحب', 'Buddy', 'Arkadaş') : heroName(a.hero)) + (MP.pub ? ' ' + N((a.c | 0) + 1) : '');
}
function remoteSync(list){
  const here = new Set();
  for(const p of list){
    if(p.id === MP.id) continue;
    here.add(p.id);
    let a = RM.get(p.id);
    if(!a){ a = { id:p.id, key:'', h:null, lbl:labelEl(), buf:[], seen:false, away:false, t:Math.random() * 5, x:0, y:0, z:0, f:0, m:0, air:0, vy:0, s:0, c:0, vis:false, cr:okCourse(p.cr), posAt:0, w:0 }; RM.set(p.id, a); }
    else if(performance.now() - a.posAt > 3000){ const cr = okCourse(p.cr); if(cr && cr !== a.cr){ a.cr = cr; a.buf.length = 0; a.seen = false; } }
    a.c = numIn(p.c, 0, 99) | 0;
    const hero = okHero(p.hero), av = hero === 'me' ? okAv(p.av) : null, key = hero + '|' + (av ? JSON.stringify(av) : '');
    if(a.key !== key){ if(a.h) a.h.grp.parent && a.h.grp.parent.remove(a.h.grp); a.key = key; a.hero = hero; a.av = av; a.h = null; }
  }
  for(const id of [...RM.keys()]) if(!here.has(id)) dropRemote(id);
}
function onPos(p){
  const a = RM.get(p.id); if(!a) return;
  const cr = okCourse(p.cr); if(cr && cr !== a.cr){ a.cr = cr; a.buf.length = 0; a.seen = false; }
  if(p.away){ a.away = true; a.buf.length = 0; return; }
  const now = performance.now(); a.posAt = now;
  a.buf.push({ t:now, x:numIn(p.x, -2000, 2000), y:numIn(p.y, -50, 400), z:numIn(p.z, -2000, 2000), f:numIn(p.f, -1e3, 1e3), m:numIn(p.m, 0, 1) });
  if(a.buf.length > 12) a.buf.shift();
  if(!a.seen || a.away){ const b = a.buf[a.buf.length - 1]; a.x = b.x; a.y = b.y; a.z = b.z; a.f = b.f; }
  a.seen = true; a.away = false; a.air = p.air ? 1 : 0; a.vy = numIn(p.vy, -40, 40); a.s = numIn(p.s, 0, 99) | 0; a.w = p.w === 1 ? 1 : 0;
}
const INTERP = 250, FULL_MAX = 12, LABEL_MAX = 8, LABEL_DIST = 30;
const rBlobs = new THREE.InstancedMesh(blob.geometry, blob.material, FULL_MAX); rBlobs.count = 0; rBlobs.frustumCulled = false; rBlobs.renderOrder = 6; scene.add(rBlobs);
function stepRemotes(dt){
  const now = performance.now(), rt = now - INTERP, inCourse = state === 'play' || state === 'pause' || state === 'done';
  for(const a of RM.values()){
    a.t += dt;
    if(a.buf.length){
      let i = a.buf.length - 1; while(i > 0 && a.buf[i - 1].t > rt) i--;
      const q = a.buf[i], pr = i > 0 ? a.buf[i - 1] : null; let s = q;
      if(pr && q.t > rt){ const k = clamp((rt - pr.t) / Math.max(1, q.t - pr.t), 0, 1); s = { x:lerp(pr.x, q.x, k), y:lerp(pr.y, q.y, k), z:lerp(pr.z, q.z, k), m:lerp(pr.m, q.m, k), f:pr.f + angDiff(q.f, pr.f) * k }; }
      else if(now - q.t > 900) s = { x:q.x, y:q.y, z:q.z, f:q.f, m:0 };
      const k = 1 - Math.exp(-16 * dt);
      // a big jump (back to a flag): go there at once
      if(Math.hypot(s.x - a.x, s.y - a.y, s.z - a.z) > 8){ a.x = s.x; a.y = s.y; a.z = s.z; }
      a.x = lerp(a.x, s.x, k); a.y = lerp(a.y, s.y, k); a.z = lerp(a.z, s.z, k); a.f += angDiff(s.f, a.f) * k; a.m = lerp(a.m, s.m, k);
    }
    a.vis = a.seen && !a.away && inCourse && a.cr === COURSE;
    a.d = Math.hypot(a.x - P.x, a.y - P.y, a.z - P.z);
  }
  const near = [...RM.values()].filter(a => a.vis).sort((p, q) => p.d - q.d);
  let nb = 0;
  const full = new Set(near.slice(0, FULL_MAX)), named = new Set(near.slice(0, LABEL_MAX).filter(a => a.d < LABEL_DIST));
  for(const a of RM.values()){
    a.named = named.has(a);
    const show = full.has(a); a.drawn = show;
    if(show && !a.h){ a.h = makeHero(a.hero, a.av); if(MP.pub) a.h.grp.traverse(o => { if(o.isMesh) o.castShadow = false; }); scene.add(a.h.grp); }
    if(!a.h) continue;
    a.h.grp.visible = show; if(!show) continue;
    drawChar(a.h, { t:a.t, dt, run:a.m, air:!!a.air, vy:a.vy, cheer:a.w && !a.air }, a.x, a.y, a.z, a.f);
    if(nb < FULL_MAX){ let g = -1e9; for(const b of cellAt(a.x, a.z)){ if(!solidNow(b) || Math.abs(a.x - b.cx) > b.w / 2 || Math.abs(a.z - b.cz) > b.d / 2) continue; const tp = b.cy + b.h / 2; if(tp <= a.y + .1 && tp > g) g = tp; }
      if(g > -1e8){ const bs = clamp(1 - (a.y - g) * .15, .35, 1); rBlobs.setMatrixAt(nb++, _m.compose(_v.set(a.x, g + .03, a.z), _q.identity(), _s.set(bs, 1, bs))); } }
  }
  rBlobs.count = nb; rBlobs.instanceMatrix.needsUpdate = true;
}
function placeRemoteLabels(){
  const play = state === 'play' || state === 'pause' || state === 'done';
  for(const a of RM.values()){
    const on = play && a.drawn && a.named;
    if(on){ const txt = nameOf(a) + ' · 🚩' + N(a.s); if(a.lbl.textContent !== txt) a.lbl.textContent = txt; }
    project(a.lbl, a.x, a.y + 1.8, a.z, on);
  }
}
function kidsHere(){ return 1 + [...RM.values()].filter(a => a.seen && !a.away && a.cr === COURSE).length; }
function modeText(){
  if(MP.pub){
    if(mpActive()){ const n = kidsHere(); return '🌍 ' + N(n) + ' ' + (n === 1 ? L('ولد عالدرب', 'kid on the course', 'çocuk parkurda') : L('أولاد عالدرب', 'kids on the course', 'çocuk parkurda')); }
    return '🌍 ' + (MP.status === 'connecting' ? '⏳' : '📡');
  }
  if(mpActive() && MP.code) return '👫 ' + L('غرفة', 'Room', 'Oda') + ' ' + MP.code;
  return '📡';
}

/* ---------- menu, lobby, keypad ---------- */
function mpCard(wide){ state = 'mp'; setPlayUI(false); showOverlay('dim'); card.className = 'card' + (wide ? ' wide' : ''); }
function mpMenu(){
  MP.tok++; mpClose(); MP.pub = false; clearTimeout(MP.reT); MP.reT = 0; MP.joining = 0; MP.screen = 'menu'; mpCard(false);
  card.innerHTML = `<h2>👫 ${L('العب مع أصحابك', 'Play with friends', 'Arkadaşlarla oyna')}</h2>
    <p>🧗 ${L('لحتى 4 أصحاب سوا عنفس الدرب!', 'Up to 4 friends together on the same course!', '4 arkadaşa kadar aynı parkurda birlikte!')}</p>
    ${myHeroBtn()}
    <div class="row"><button class="big-btn" id="bCreate">🏠 ${L('اعمل غرفة', 'Create room', 'Oda kur')}</button>
    <button class="big-btn mint" id="bJoin">🔢 ${L('فوت على غرفة', 'Join room', 'Odaya katıl')}</button></div>
    <div class="row"><button class="ghost-btn" id="bBack">↩️ ${L('رجوع', 'Back', 'Geri')}</button></div>`;
  $('#bMyHero').onclick = () => { SFX.tap(); showSelect('mp'); };
  $('#bCreate').onclick = () => { SFX.tap(); mpCreate(); };
  $('#bJoin').onclick = () => { SFX.tap(); mpKeypad(''); };
  $('#bBack').onclick = () => { SFX.tap(); showTitle(); };
}
function mpBack(){ if(MP.screen === 'menu') showTitle(); else if(MP.screen === 'lobby'){ coStop(); mpMenu(); } else mpMenu(); }
function mpConnecting(){
  MP.screen = 'connecting'; mpCard(false);
  card.innerHTML = `<div class="bigstar"><span class="spin">⏳</span></div><h2>${L('عم نتصل…', 'Connecting…', 'Bağlanıyor…')}</h2>
    <button class="ghost-btn" id="bCancel">↩️ ${L('رجوع', 'Back', 'Geri')}</button>`;
  $('#bCancel').onclick = () => { SFX.tap(); mpMenu(); };
}
function mpError(retry){
  MP.screen = 'error'; mpCard(false);
  card.innerHTML = `<div class="bigstar">📡</div><h2>${L('ما في إنترنت؟ جرّب كمان مرة', 'No internet? Try again', 'İnternet yok mu? Tekrar dene')}</h2>
    <div class="row"><button class="big-btn" id="bRetry">🔄 ${L('جرّب كمان مرة', 'Try again', 'Tekrar dene')}</button><button class="ghost-btn" id="bBack">↩️ ${L('رجوع', 'Back', 'Geri')}</button></div>`;
  $('#bRetry').onclick = () => { SFX.tap(); retry(); };
  $('#bBack').onclick = () => { SFX.tap(); mpMenu(); };
}
function mpLobby(){
  if(!mpActive()){ mpMenu(); return; }
  MP.screen = 'lobby'; mpCard(true);
  mpLobbyDraw();
}
function mpLobbyDraw(){
  if(MP.screen !== 'lobby' || state !== 'mp') return;
  const pl = MP.players, code = [...(MP.code || '')].map(N).join(''), host = MP.hostId === MP.id;
  const hostP = pl.find(p => p.id === MP.hostId), hc = (host ? COURSE : hostP && okCourse(hostP.cr)) || COURSE;
  const slots = [0, 1, 2, 3].map(i => { const p = pl[i]; if(!p) return `<div class="pslot empty"><div class="wt">⏳</div><small>${L('استنّى…', 'Waiting…', 'Bekle…')}</small></div>`;
    const hero = okHero(p.hero), mine = p.id === MP.id;
    return `<div class="pslot" style="--c:${heroCol(hero)}"><img src="${mine ? charImg(heroId) : heroPic(hero, okAv(p.av))}" alt=""><span dir="auto">${mine ? L('إنت', 'You', 'Sen') : ('👫 ' + BoboRT.whoH(p.id, '')).trim()}${p.id === MP.hostId ? ' 👑' : ''}</span></div>`; }).join('');
  card.innerHTML = `<h2>🧗 ${L('غرفة رقم', 'Room number', 'Oda numarası')} <bdi dir="ltr">${code}</bdi></h2>
    <div class="pslots">${slots}</div>
    <p>${L('قلّ لأصحابك رقم الغرفة 👆 · الدرب:', 'Tell your friends the room number 👆 · Course:', 'Arkadaşlarına oda numarasını söyle 👆 · Parkur:')} ${CDEF(hc).e} ${cName(hc)}</p>
    ${host ? `<div class="row">${COURSES.map(c => `<button class="ghost-btn" data-c="${c.id}" style="${c.id === COURSE ? 'box-shadow:0 0 0 3px ' + c.c1 : ''}">${c.e}</button>`).join('')}</div>` : ''}
    <div class="row">${myHeroBtn()}<button class="big-btn" id="bGo">▶️ ${L('يلّا نلعب', "Let's play", 'Hadi oynayalım')}</button><button class="ghost-btn" id="bLeave">🚪 ${L('اطلع', 'Leave', 'Çık')}</button></div>`;
  card.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { SFX.tap(); COURSE = b.dataset.c; SAVE.last = COURSE; persist(); mpTrack(); mpLobbyDraw(); });
  $('#bGo').onclick = () => { AU.ac(); SFX.tap(); MP.screen = 'in'; startCourse(hc); mpSend('hi', {}); };
  $('#bMyHero').onclick = () => { SFX.tap(); showSelect('mp'); };
  $('#bLeave').onclick = () => { SFX.tap(); coStop(); mpMenu(); };
}
async function mpOpenRetry(code, how, until){
  for(;;){
    try{ return await mpOpen(code, how); }
    catch(e){ if(String(e && e.message) === 'cancelled' || MP.screen !== 'connecting' || performance.now() > until - 3000) throw e; await new Promise(r => setTimeout(r, 800)); if(MP.screen !== 'connecting') throw new Error('cancelled'); }
  }
}
async function mpCreate(want){
  mpConnecting();
  const limit = performance.now() + 20000;
  try{
    for(let i = 0; i < 4; i++){
      const code = i === 0 && /^\d{4}$/.test(want || '') ? String(want) : String(1000 + Math.floor(Math.random() * 9000));
      const r = await mpOpenRetry(code, 'create', limit);
      if(MP.screen !== 'connecting'){ if(r === 'ok') coStop(); return; }
      if(r === 'ok'){ mpLobby(); mpSendInvite(); return; }
    }
    throw new Error('busy');
  }catch(e){ MP.err = String(e && (e.stack || e.message)).slice(0, 400); if(MP.screen === 'connecting' && String(e && e.message) !== 'cancelled') mpError(() => mpCreate(want)); }
}
async function mpJoin(code, until){
  mpConnecting();
  const limit = until || performance.now() + 20000;
  try{
    let r = await mpOpenRetry(code, 'join', limit);
    if(MP.screen !== 'connecting'){ if(r === 'ok') coStop(); return; }
    while(r === 'nobody' && until && performance.now() < until){
      await new Promise(res => setTimeout(res, 700)); if(MP.screen !== 'connecting') return;
      r = await mpOpenRetry(code, 'join', limit); if(MP.screen !== 'connecting'){ if(r === 'ok') coStop(); return; }
    }
    if(r === 'ok'){ mpLobby(); mpSend('hi', {}); }
    else if(r === 'full') mpKeypad(L('الغرفة مليانة', 'The room is full', 'Oda dolu') + ' 🙈');
    else mpKeypad(L('ما لقينا هالغرفة، تأكّد من الرقم', "We couldn't find that room — check the number", 'Bu oda bulunamadı, numarayı kontrol et'));
  }catch(e){ MP.err = String(e && (e.stack || e.message)).slice(0, 400); if(MP.screen === 'connecting' && String(e && e.message) !== 'cancelled') mpError(() => mpJoin(code)); }
}
function mpSendInvite(){
  const who = MP.inviteFor; if(!who || !MP.code || !window.Friends) return;
  MP.inviteFor = null;
  const no = () => toast(L('ما قدرنا نبعت الدعوة 🙈 قلّو رقم الغرفة', "Couldn't send the invite 🙈 tell them the room number", 'Davet gönderilemedi 🙈 oda numarasını söyle'));
  try{
    Friends.invite(who, MP.code, FR_GAME).then(r => {
      if(r && r.status === 'sent') toast(L('✉️ بعتنا دعوة لصاحبك! استنّاه يفوت', '✉️ Invite sent! Wait for your friend to join', '✉️ Davet gönderildi! Arkadaşının gelmesini bekle'));
      else no();
    }, no);
  }catch(e){ no(); }
}
function mpKeypad(msg){
  MP.tok++; mpClose(); MP.pub = false; MP.joining = 0;
  MP.screen = 'keypad'; MP.typed = ''; mpCard(true);
  const keys9 = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button data-k="${d}">${N(d)}</button>`).join('');
  card.innerHTML = `<h2>🔢 ${L('اكتب رقم الغرفة', 'Type the room number', 'Oda numarasını yaz')}</h2>
    <div class="mp-cols"><div class="mp-col"><div class="mp-code" id="kpCode"></div><p class="mp-msg" id="kpMsg"></p>
      <button class="ghost-btn" id="bBack">↩️ ${L('رجوع', 'Back', 'Geri')}</button></div>
    <div class="keypad" id="keypad">${keys9}<button data-k="del" aria-label="${L('امسح', 'Delete', 'Sil')}">⌫</button><button data-k="0">${N(0)}</button><button class="ok" data-k="ok" aria-label="${L('تمام', 'OK', 'Tamam')}">✅</button></div></div>`;
  $('#kpMsg').textContent = msg || '';
  card.querySelectorAll('#keypad button').forEach(b => b.onclick = () => mpKey(b.dataset.k));
  $('#bBack').onclick = () => { SFX.tap(); mpMenu(); };
  mpKeyDraw();
}
function mpKeyDraw(){ const el = $('#kpCode'); if(!el) return; el.innerHTML = [0, 1, 2, 3].map(i => `<b class="${i === MP.typed.length ? 'cur' : ''}">${MP.typed[i] != null ? N(MP.typed[i]) : ''}</b>`).join(''); }
function mpKey(k){
  if(MP.screen !== 'keypad') return;
  if(k === 'del'){ MP.typed = MP.typed.slice(0, -1); SFX.tap(); }
  else if(k === 'ok'){ if(MP.typed.length === 4) mpJoin(MP.typed); else SFX.nope(); return; }
  else if(/^\d$/.test(k) && MP.typed.length < 4){ MP.typed += k; SFX.tap(); }
  const m = $('#kpMsg'); if(m) m.textContent = '';
  mpKeyDraw();
  if(MP.typed.length === 4){ const code = MP.typed; setTimeout(() => { if(MP.screen === 'keypad' && MP.typed === code) mpJoin(code); }, 300); }
}
addEventListener('keydown', e => {
  if(state !== 'mp' || MP.screen !== 'keypad') return;
  if(/^\d$/.test(e.key)) mpKey(e.key); else if(e.key === 'Backspace') mpKey('del'); else if(e.key === 'Enter') mpKey('ok');
});
document.addEventListener('visibilitychange', () => { if(document.hidden){ saveRun(); persist(true); if(state === 'play') showPause(); } });

/* ======================================================================
   Test hooks (used by the automated tests only)
   ====================================================================== */
window.__obby = {
  get state(){ return state; }, get course(){ return COURSE; }, courses:COURSE_IDS.slice(), get stage(){ return P.cp; }, get total(){ return CRS ? CRS.total : 0; },
  get P(){ return { x:r2(P.x), y:r2(P.y), z:r2(P.z), vy:r2(P.vy), gr:P.gr, f:r2(P.f), cp:P.cp, dead:P.dead > 0, won:!!P.won, on:P.on ? P.on.t : null, t:r2(P.runT) }; },
  get cps(){ return CRS ? CRS.cps.map(c => ({ x:r2(c.x), y:r2(c.y), z:r2(c.z), h:c.h })) : []; },
  get blocks(){ if(!CRS) return null; const n = {}; CRS.blocks.forEach(b => { n[b.t] = (n[b.t] || 0) + 1; }); return n; },
  list(t){ return CRS ? CRS.blocks.filter(b => b.t === t).map(b => ({ x:r2(b.cx), y:r2(b.cy), z:r2(b.cz), w:b.w, h:b.h, d:b.d, on:b.on, s:b.s, r:b.r })) : []; },
  get save(){ return JSON.parse(JSON.stringify(SAVE)); }, get stats(){ return Object.assign({}, stats); }, get quality(){ return quality; }, get fps(){ return lastFps; },
  get progress(){ return $('#progTxt').textContent; }, get hud(){ return { prog:$('#progTxt').textContent, time:$('#hudTime').textContent, name:$('#hudName').textContent, chip:chipEl.textContent }; },
  play(id){ startCourse(id || COURSE); }, menu(){ showTitle(); }, pause(){ showPause(); }, resume(){ resume(); }, restart(){ restartCourse(); }, select(){ showSelect('menu'); }, hero(id){ setHero(id); },
  tp(x, y, z){ Object.assign(P, { x, y, z, vx:0, vy:0, vz:0, gr:false, on:null }); cam.snap = true; },
  cp(i){ const c = cpPos(i); Object.assign(P, { x:c.x, y:c.y + .3, z:c.z, vx:0, vy:0, vz:0, gr:false, on:null }); cam.snap = true; },
  finish(){ const c = cpPos(CRS.total); Object.assign(P, { x:c.x, y:c.y + .3, z:c.z, vx:0, vy:0, vz:0, gr:false, on:null }); },
  input(x, y){ testInput = x == null ? null : { x, y }; }, A(){ pressA(); }, yaw(a){ cam.yaw = a; cam.lookT = performance.now(); },
  face(i){ const c = cpPos(i); P.f = Math.atan2(c.x - P.x, c.z - P.z); cam.yaw = P.f + Math.PI; cam.snap = true; cam.lookT = performance.now(); },
  freeze(v){ frozen = !!v; }, reset(){ SAVE = freshSave(); persist(true); }, setQuality(q){ quality = q; applyQuality(); },
  info(){ const i = renderer.info.render; return { calls:i.calls, tris:i.triangles, geos:renderer.info.memory.geometries, tex:renderer.info.memory.textures }; },
  back(){ if(state === 'mp') mpBack(); else if(state === 'select') backFromSelect(); else showTitle(); },
  get mpScreen(){ return MP.screen; }, get mp(){ return { code:MP.code, active:mpActive(), hostId:MP.hostId, screen:MP.screen, id:MP.id, players:MP.players.map(p => ({ id:p.id, hero:p.hero, cr:p.cr })) }; }, get mpErr(){ return MP.err || ''; },
  get remotes(){ return [...RM.values()].map(a => ({ id:a.id, seen:a.seen, away:a.away, hero:a.hero, cr:a.cr, s:a.s, x:r2(a.x), y:r2(a.y), z:r2(a.z), vis:!!(a.h && a.h.grp.visible), name:a.lbl.hidden ? null : a.lbl.textContent, who:nameOf(a) })); },
  get pub(){ return { on:MP.pub, active:mpActive(), shard:MP.shard, code:MP.code, status:MP.status, kids:kidsHere(), chip:modeText(), topic:MP.code ? topicOf(MP.code) : null }; },
  pubJoin(n){ return pubJoin(n); }, mpMenu(){ mpMenu(); }, mpCreate(c){ return mpCreate(c); }, mpJoin(c){ return mpJoin(c); }, mpGo(){ const b = document.querySelector('#bGo'); if(b) b.click(); }, mpLeave(){ coStop(); showTitle(); }
};

/* ---------- boot ---------- */
setHero(heroId);
buildCourse(COURSE);
placeAtCp(0);
applyQuality();
requestAnimationFrame(t => { last = t; frame(t); });
booted = true;
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
if(window.Friends) withTimeout(Friends.me(), 10000).then(m => { ME = m; }, () => {});
/* ?host=1 (&room=<4 digits>, &invite=<friendCode>, &accept=<id> for invitepop.js) makes a room; ?join=<room> joins one;
   ?c=<course> opens that course straight away (the home page links each course) */
(function(){
  const join = QS.get('join'), host = QS.get('host') === '1', inv = QS.get('invite'), room = QS.get('room');
  const q = new URLSearchParams(location.search); ['join', 'host', 'invite', 'room'].forEach(k => q.delete(k));
  if(/^\d{4}$/.test(join || '') || host){
    try{ history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); }catch(e){}
    if(/^\d{4}$/.test(join || '')) mpJoin(join, performance.now() + 20000);
    else { MP.inviteFor = /^[A-Z2-9]{6}$/.test(inv || '') ? inv : null; mpCreate(/^\d{4}$/.test(room || '') ? room : null); }
    return;
  }
  if(COURSE_IDS.includes(QS.get('c'))) startCourse(QS.get('c'), { rejoin:true });
  else showTitle();
})();
