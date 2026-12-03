/* «بلدة بوبو» (Bobo Town) — a 3D town role-play sandbox for kids. Our own town, our own blocky townsfolk.
   Walk into the hospital, school, police and fire stations, supermarket, café and airport; play in the park; pick a house
   (20 houses in 5 styles: paint it, lock it with a friends list, doorbell, furniture); a downtown of glass-front shops, a plaza, a beach;
   spawn one vehicle (16 kinds, pick its colour) and give friends a ride; roles with one friendly tool each, a fixed list of titles
   over your head, a toy box, ready-made outfits, an avatar editor with 3 saved looks, emotes, day/night, a minimap and a big map.
   Online by default: public shards `bobo-town-pub-<n>` (about 10 kids each) + private friend rooms (`bobo-town-<room>`,
   ?host / ?join / ?room / ?invite). Only positions, poses, vehicles, roles, outfits and houses travel (everything received is
   validated and clamped); names come only from the server (BoboRT.who → Friends.names). No chat, no free text, no money.
   No music (owner rule): short sound effects only. Offline: friendly townsfolk walk around. */
import * as THREE from '../adventure3d/three.module.min.js';
import { makeChars } from './chars.js';
import { makeVehicles } from './vehicles.js';
import { makeTown } from './map.js';
import { makeAudio } from './audio.js';

const $ = s => document.querySelector(s);
{ const md = document.querySelector('meta[name="description"]'), dl = window.I18N && md && md.getAttribute('data-' + I18N.lang); if(dl) md.setAttribute('content', dl); }
const N = n => String(n);
const rawGet = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
const rawSet = (k, v) => { try{ localStorage.setItem(k, v); }catch(e){} };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = a - b; while(d > Math.PI) d -= Math.PI * 2; while(d < -Math.PI) d += Math.PI * 2; return d; };
const tl = a => L(a[0], a[1], a[2]);
const QS = new URLSearchParams(location.search);
const MP_LOCAL = QS.get('mp') === 'local';
const CAP = clamp(parseInt(QS.get('cap'), 10) || 10, 1, 16), SHARDS = 30;
const AU = makeAudio(), SFX = AU.SFX;
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const GAME_NAME = L('بلدة بوبو', 'Bobo Town', 'Bobo Kasabası');

/* ======================================================================
   Stage (always landscape), renderer, sky, lights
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
const canvas = $('#cv');
let renderer;
try{ renderer = new THREE.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' }); }
catch(e){ $('#nogl').hidden = false; $('#overlay').hidden = true; throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const WEAK = !!(window.BoboGfx && BoboGfx.weak(renderer));
const MAXDPR = (window.BoboGfx ? BoboGfx.dpr(1.5, renderer) : Math.min(window.devicePixelRatio || 1, 1.5));
let quality = QS.get('q') != null ? clamp(+QS.get('q') | 0, 0, 2) : (WEAK ? 1 : 2);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, .3, 600);
const hemi = new THREE.HemisphereLight(0xffffff, 0x8fb070, 1.2); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2dc, 1.8);
sun.castShadow = true; sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
Object.assign(sun.shadow.camera, { left:-26, right:26, top:26, bottom:-26, near:1, far:140 }); sun.shadow.camera.updateProjectionMatrix();
scene.add(sun); scene.add(sun.target);
function applyQuality(){
  const d = quality === 2 ? MAXDPR : quality === 1 ? Math.min(MAXDPR, 1.1) : .8;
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
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();

/* sky dome (day ↔ night) */
const DAY = { top:new THREE.Color(0x45a6ee), hor:new THREE.Color(0xdff2ff), fog:new THREE.Color(0xdff2ff), hemi:1.2, sun:1.8, exp:1.05 };
const NIGHT = { top:new THREE.Color(0x0c1440), hor:new THREE.Color(0x2b3a78), fog:new THREE.Color(0x24305e), hemi:.38, sun:.22, exp:1.0 };
const skyU = { top:{ value:DAY.top.clone() }, hor:{ value:DAY.hor.clone() } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 24, 12), new THREE.ShaderMaterial({ side:THREE.BackSide, depthWrite:false, fog:false, uniforms:skyU,
  vertexShader:'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader:'uniform vec3 top; uniform vec3 hor; varying vec3 vp; void main(){ float h = max(vp.y, 0.0); vec3 c = mix(hor, top, pow(clamp(h * 1.6, 0.0, 1.0), 0.8)); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}' }));
sky.renderOrder = -10; scene.add(sky);
scene.fog = new THREE.Fog(DAY.fog.clone(), 110, 330);
const starsG = new THREE.BufferGeometry(); { const a = []; let sd = 3; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); for(let i = 0; i < 260; i++){ const th = r() * Math.PI * 2, ph = Math.acos(.15 + r() * .85); a.push(Math.cos(th) * Math.sin(ph) * 400, Math.cos(ph) * 400, Math.sin(th) * Math.sin(ph) * 400); } starsG.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); }
const stars = new THREE.Points(starsG, new THREE.PointsMaterial({ color:0xffffff, size:2, sizeAttenuation:false, fog:false, transparent:true, opacity:0 })); stars.visible = false; scene.add(stars);

/* ======================================================================
   The town, the folk, the vehicles
   ====================================================================== */
const C = makeChars(THREE), VH = makeVehicles(THREE, C), TOWN = makeTown(THREE, C, scene, L);
const { ROLES, TITLES, ITEMS, TOY_IDS, CHEF_FOOD } = C, VEH = VH.VEH;
const blobTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(20,20,40,.55)'); g.addColorStop(.6, 'rgba(20,20,40,.3)'); g.addColorStop(1, 'rgba(20,20,40,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blobMat = new THREE.MeshBasicMaterial({ map:blobTex, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-6 });

/* ======================================================================
   Save (this phone)
   ====================================================================== */
const SAVE_KEY = 'town_save' + (MP_LOCAL && /^[a-z]$/.test(QS.get('slot') || '') ? '_' + QS.get('slot') : ''), SAVE_V = 1, COIN_CAP = 30;
function freshSave(){ return { v:SAVE_V, map:2, av:C.normAv(C.DEF_AV), slots:[null, null, null], rl:0, ti:0, run:1, night:0, vc:-1, hs:{ h:-1, c:0, lk:0, f:[], inv:[] }, coins:0, cd:{ d:'', n:0 }, vis:{ d:'', l:[] } }; }
function okFurnList(h, list){
  const H = TOWN.HOUSES[h]; if(!H || !Array.isArray(list)) return [];
  const out = [];
  for(const it of list.slice(0, 16)){ if(!Array.isArray(it)) continue; const k = it[0] | 0, x = +it[1], z = +it[2], r = (it[3] | 0) & 3; if(!isFinite(x) || !isFinite(z) || k < 0 || k >= TOWN.FURN.length) continue; if(TOWN.validFurn(H, k, x, z, r)) out.push([k, Math.round(x * 10) / 10, Math.round(z * 10) / 10, r]); }
  return out;
}
function loadSave(){
  try{
    const v = JSON.parse(rawGet(SAVE_KEY));
    if(v && typeof v === 'object' && v.v === SAVE_V){
      const s = Object.assign(freshSave(), v);
      s.av = C.normAv(s.av);
      s.slots = [0, 1, 2].map(i => Array.isArray(v.slots) && v.slots[i] ? C.normAv(v.slots[i]) : null);
      s.rl = clamp(s.rl | 0, 0, ROLES.length - 1); s.ti = clamp(s.ti | 0, 0, TITLES.length - 1); s.run = s.run ? 1 : 0; s.night = s.night ? 1 : 0;
      const hs = s.hs && typeof s.hs === 'object' ? s.hs : {}, h = (hs.h | 0) >= 0 && (hs.h | 0) < TOWN.HOUSES.length ? hs.h | 0 : -1;
      // saves from the first, smaller town: the same house number, the furniture moved into the new house
      const f0 = v.map === 2 ? hs.f : TOWN.oldFurn(h, hs.f);
      s.hs = { h, c:clamp(hs.c | 0, 0, TOWN.PAINT.length - 1), lk:hs.lk ? 1 : 0, f:h >= 0 ? okFurnList(h, f0) : [], inv:[] };
      s.map = 2; s.vc = typeof v.vc === 'number' && isFinite(v.vc) ? clamp(Math.floor(v.vc), -1, VH.VCOLS.length - 1) : -1;
      if(!s.cd || typeof s.cd !== 'object') s.cd = { d:'', n:0 };
      if(!s.vis || typeof s.vis !== 'object' || !Array.isArray(s.vis.l)) s.vis = { d:'', l:[] };
      s.coins = clamp(s.coins | 0, 0, 1e7);
      return s;
    }
  }catch(e){}
  return null;
}
let SAVE = loadSave() || freshSave();
let saveTO = 0;
function persist(now){ clearTimeout(saveTO); const w = () => { const c = Object.assign({}, SAVE, { hs:Object.assign({}, SAVE.hs, { inv:[] }) }); rawSet(SAVE_KEY, JSON.stringify(c)); }; if(now) w(); else saveTO = setTimeout(w, 400); }
addEventListener('pagehide', () => persist(true));
function worldCoins(n, why){
  if(SAVE.cd.d !== today()) SAVE.cd = { d:today(), n:0 };
  SAVE.coins += n;
  const k = Math.min(n, COIN_CAP - SAVE.cd.n);
  if(k > 0){ SAVE.cd.n += k; try{ if(window.World) World.addCoins(k, why); }catch(e){} }
  persist(); return Math.max(0, k);
}

/* ======================================================================
   Particles: sparkles, water, bubbles, hearts
   ====================================================================== */
const PMAX = 320, parts = [], pMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.08, 0), new THREE.MeshBasicMaterial({ fog:false }), PMAX);
pMesh.frustumCulled = false; scene.add(pMesh);
for(let i = 0; i < PMAX; i++){ parts.push({ life:0 }); pMesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); pMesh.setColorAt(i, _c.set(0xffffff)); }
let pNext = 0;
function burst(x, y, z, n, colors, speed = 3, size = 1, grav = 6, up = 2, life = .7, dir = null){
  for(let k = 0; k < n; k++){ const p = parts[pNext], i = pNext; pNext = (pNext + 1) % PMAX; const a = Math.random() * 6.283, s = speed * (.4 + Math.random() * .6);
    let vx = Math.cos(a) * s, vz = Math.sin(a) * s;
    if(dir){ vx = dir[0] * speed * (.8 + Math.random() * .4) + (Math.random() - .5) * 1.2; vz = dir[1] * speed * (.8 + Math.random() * .4) + (Math.random() - .5) * 1.2; }
    Object.assign(p, { life, max:life, x, y, z, vx, vz, vy:up * (.5 + Math.random() * .5), s:size * (.6 + Math.random() * .6), g:grav }); pMesh.setColorAt(i, _c.set(colors[k % colors.length])); }
  pMesh.instanceColor.needsUpdate = true;
}
function updateParts(dt){
  let top = 0;
  for(let i = 0; i < PMAX; i++){ const p = parts[i]; if(p.life <= 0) continue; p.life -= dt; top = i + 1;
    if(p.life <= 0){ pMesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
    p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - 1.2 * dt; p.vz *= 1 - 1.2 * dt;
    if(p.y < .05 && p.g > 0){ p.y = .05; p.vy = 0; }
    const s = p.s * Math.min(1, p.life / p.max * 2); pMesh.setMatrixAt(i, _m.compose(_v.set(p.x, p.y, p.z), _q.identity(), _s.set(s, s, s))); }
  pMesh.count = top; pMesh.visible = top > 0;   // draw only the live part of the pool
  pMesh.instanceMatrix.needsUpdate = true;
}
const SPARK = [0xffd23f, 0xfff3a0, 0xffffff], WATER = [0xffffff, 0xbfe9ff, 0x7fd2ff], HEART = [0xff8fb1, 0xffc2d6, 0xffffff], BUBBLE = [0xdff6ff, 0xbfe9ff, 0xffffff], SMOKE = [0xffffff, 0xf2f2f2];

/* flying things: paper planes, released balloons */
const FLY = [];
const paperGeo = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .35, -.25, 0, -.25, 0, .02, -.15, 0, 0, .35, 0, .02, -.15, .25, 0, -.25, 0, 0, .35, 0, -.1, -.2, 0, .02, -.15], 3)); g.computeVertexNormals(); return g; })();
const paperMat = new THREE.MeshLambertMaterial({ color:0xffffff, side:THREE.DoubleSide });
function launch(kind, x, y, z, f){
  let m;
  if(kind === 'paper'){ m = new THREE.Mesh(paperGeo, paperMat); m.scale.setScalar(1.3); }
  else { m = new THREE.Mesh(new THREE.SphereGeometry(.26, 12, 10).scale(1, 1.15, 1), new THREE.MeshLambertMaterial({ color:0xe8304f, emissive:0x400010 })); }
  m.position.set(x, y, z); m.rotation.y = f; scene.add(m);
  FLY.push({ m, kind, t:0, vx:Math.sin(f) * (kind === 'paper' ? 7 : .4), vz:Math.cos(f) * (kind === 'paper' ? 7 : .4), vy:kind === 'paper' ? 1.2 : 2 });
  if(FLY.length > 12){ const o = FLY.shift(); scene.remove(o.m); }
}
function stepFly(dt){
  for(let i = FLY.length - 1; i >= 0; i--){
    const o = FLY[i]; o.t += dt;
    if(o.kind === 'paper'){ o.vy -= 1.2 * dt; o.m.rotation.z = Math.sin(o.t * 3) * .3; }
    o.m.position.x += o.vx * dt; o.m.position.y += o.vy * dt; o.m.position.z += o.vz * dt;
    if(o.t > 4 || (o.kind === 'paper' && o.m.position.y < .1)){ scene.remove(o.m); if(o.kind !== 'paper') o.m.geometry.dispose(); FLY.splice(i, 1); }
  }
}

/* ======================================================================
   Me: the character, state, flashlight
   ====================================================================== */
const P = { x:TOWN.START.x, y:0, z:TOWN.START.z, vx:0, vz:0, vy:0, f:TOWN.START.f, gr:true, jumpT:-9, coyote:0, stepT:0, emo:0, emoT:0, sit:null, slide:null, tool:0, toolT:0, item:0, rl:SAVE.rl, ti:SAVE.ti, ride:null, a:0, m:0, ballT:0 };
const WALK = 4.2, RUNSP = 7.4, JUMP = 8.2, GRAV = 24, RAD = .35, STEP = .36, HEAD = 1.8;
let me = null, meKey = '', editing = false;
const myBlob = new THREE.Mesh(blobGeo, blobMat); myBlob.renderOrder = 6; scene.add(myBlob);
function buildMe(){
  const key = JSON.stringify(SAVE.av) + '|' + (editing ? 0 : P.rl);
  if(key === meKey && me) return;
  meKey = key;
  const pos = me ? me.position.clone() : null;
  if(me){ scene.remove(me); C.dispose(me); }
  me = C.build(SAVE.av, editing ? 0 : P.rl); me.traverse(o => { if(o.isMesh) o.castShadow = true; });
  if(pos) me.position.copy(pos);
  const it = P.item; me.userData.item = 0; C.setItem(me, it);
  scene.add(me);
  if(typeof mpTrack === 'function') try{ mpTrack(); }catch(e){}
}
const torch = new THREE.SpotLight(0xfff2c0, 0, 22, .5, .5, 1); torch.castShadow = false; scene.add(torch); scene.add(torch.target);
let torchOn = false;

/* ======================================================================
   Input: joystick (left), camera drag (right), buttons, keyboard
   ====================================================================== */
const touch = $('#touch'), joyEl = $('#joy'), knob = $('#knob'), aBtn = $('#btnA');
const joy = { id:null, x:0, y:0, ox:0, oy:0 }, look = { id:null, x:0, y:0 };
const keys = {};
let joyHome = [90, 0];
function placeJoyHome(){ joyHome = [Math.max(90, SAL + 84), SH - Math.max(96, SH * .2) - SAB * .5]; if(joy.id == null) setJoy(joyHome[0], joyHome[1]); }
function setJoy(x, y){ joyEl.style.left = x + 'px'; joyEl.style.top = y + 'px'; }
const inWorld = () => state === 'play';
touch.addEventListener('pointerdown', e => {
  e.preventDefault(); AU.ac();
  const p = toLayer(e.clientX, e.clientY);
  if(!inWorld()) return;
  if(emoOpen) closeEmo();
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
  else if(e.pointerId === look.id && inWorld()){ cam.yaw -= (p.x - look.x) * .0075; cam.pAdj = clamp(cam.pAdj + (p.y - look.y) * .004, -.3, .6); look.x = p.x; look.y = p.y; cam.lookT = performance.now(); }
});
function endPtr(e){
  if(e.pointerId === joy.id){ joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; joyEl.classList.remove('on'); setJoy(...joyHome); }
  if(e.pointerId === look.id){ look.id = null; cam.lookT = performance.now(); }
}
touch.addEventListener('pointerup', endPtr); touch.addEventListener('pointercancel', endPtr);
const KEYMAP = { KeyW:'f', ArrowUp:'f', KeyS:'b', ArrowDown:'b', KeyA:'l', ArrowLeft:'l', KeyD:'r', ArrowRight:'r', KeyQ:'cl', KeyE:'cr' };
addEventListener('keydown', e => {
  if(KEYMAP[e.code]){ keys[KEYMAP[e.code]] = true; if(inWorld()) e.preventDefault(); }
  if(!inWorld() || e.repeat) return;
  if(e.code === 'Space'){ pressA(); e.preventDefault(); }
  else if(e.code === 'KeyF' || e.code === 'Enter') doAct();
  else if(e.code === 'KeyR') toggleRun();
  else if(e.code === 'KeyT') useTool();
  else if(e.code === 'Escape' || e.code === 'KeyP') showPause();
});
addEventListener('keyup', e => { if(KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });
addEventListener('blur', () => { for(const k in keys) keys[k] = false; });
function clearInput(){ joy.id = null; joy.x = joy.y = 0; look.id = null; knob.style.transform = ''; joyEl.classList.remove('on'); for(const k in keys) keys[k] = false; }
const inp = { x:0, z:0, m:0 };
let testInput = null, simT = 0;
function readInput(dt){
  let ix = joy.x + (keys.r ? 1 : 0) - (keys.l ? 1 : 0), iy = joy.y + (keys.b ? 1 : 0) - (keys.f ? 1 : 0);
  if(testInput){ ix = testInput.x; iy = testInput.y; }
  if(state !== 'play' && !testInput){ ix = iy = 0; }
  let m = Math.hypot(ix, iy); if(m > 1){ ix /= m; iy /= m; m = 1; } if(m < .12){ ix = iy = 0; m = 0; }
  if(keys.cl) cam.yaw += 2.2 * dt; if(keys.cr) cam.yaw -= 2.2 * dt;
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  inp.x = rx * ix - fx * iy; inp.z = rz * ix - fz * iy; inp.m = m;
}

/* ======================================================================
   Collisions (boxes + circles from the town, plus NPC/others pushes)
   ====================================================================== */
function pushOut(nx, nz, y, r, head, list){
  for(const b of list){
    if(b.y1 <= y + STEP || b.y0 >= y + head) continue;
    if(b.c){ const dx = nx - b.x, dz = nz - b.z, d = Math.hypot(dx, dz), m = b.r + r; if(d < m && d > 1e-6){ nx = b.x + dx / d * m; nz = b.z + dz / d * m; } continue; }
    const qx = clamp(nx, b.x0, b.x1), qz = clamp(nz, b.z0, b.z1);
    let dx = nx - qx, dz = nz - qz; const d2 = dx * dx + dz * dz;
    if(d2 >= r * r) continue;
    if(d2 > 1e-8){ const d = Math.sqrt(d2); nx = qx + dx / d * r; nz = qz + dz / d * r; }
    else { const l = nx - b.x0, rr = b.x1 - nx, f = nz - b.z0, k = b.z1 - nz, m = Math.min(l, rr, f, k);
      if(m === l) nx = b.x0 - r; else if(m === rr) nx = b.x1 + r; else if(m === f) nz = b.z0 - r; else nz = b.z1 + r; }
  }
  return [nx, nz];
}
function groundAt(x, z, y, r){
  let g = 0;
  for(const b of TOWN.near(x, z)){
    const top = b.y1; if(top > y + STEP || top <= g || b.y0 > y + .1) continue;
    if(b.c){ if(Math.hypot(x - b.x, z - b.z) < b.r + r * .5) g = top; continue; }
    if(x > b.x0 - r * .6 && x < b.x1 + r * .6 && z > b.z0 - r * .6 && z < b.z1 + r * .6) g = top;
  }
  return g;
}
function hitsAny(x, z, y0, y1, r){
  for(const b of TOWN.near(x, z)){
    if(b.y1 <= y0 || b.y0 >= y1) continue;
    if(b.c){ if(Math.hypot(x - b.x, z - b.z) < b.r + r) return true; continue; }
    const qx = clamp(x, b.x0, b.x1), qz = clamp(z, b.z0, b.z1);
    if((x - qx) * (x - qx) + (z - qz) * (z - qz) < r * r) return true;
  }
  return false;
}

/* ======================================================================
   Camera
   ====================================================================== */
const cam = { yaw:0, pAdj:0, lookT:0, snap:true, x:0, y:2, z:0, tx:0, ty:1, tz:0, pitch:.38, dist:6.6 };
let camOv = null;                                // test hook: a fixed camera for screenshots
function updateCamera(dt){
  if(camOv){ camera.position.set(camOv[0], camOv[1], camOv[2]); camera.lookAt(camOv[3], camOv[4], camOv[5]); return; }
  if(state === 'menu' || state === 'mp'){
    cam.yaw += dt * .06; const a = cam.yaw;
    const M0 = TOWN.MENU; camera.position.set(M0.x + Math.sin(a) * M0.r, M0.h, M0.z + Math.cos(a) * M0.r); camera.lookAt(M0.x, 2, M0.z); cam.snap = true; return;
  }
  let tx = P.x, ty = P.y + 1.3, tz = P.z, wantP = .38, wantD = 6.6;
  const inside = TOWN.whereAmI(P.x, P.z), indoor = inside && (inside.k === 'b' || inside.k === 'h') && P.y < 4;
  if(MV && P.drive){ const V = VEH[MV.k]; tx = MV.x; ty = MV.y + 1.4; tz = MV.z; wantD = 6 + V.len * .55; wantP = .32; if(MV.air) { wantD += 4; wantP = .28; } }
  else if(P.ride){ const t = rideTf(); if(t){ tx = t.x; tz = t.z; ty = t.y + 1.4; wantD = 8; } }
  if(indoor){ wantP = 1.0; wantD = 7.5; }
  if(editing){ wantP = .12; wantD = 3.4; ty = P.y + 1.15; }
  const moving = (MV && P.drive) ? Math.abs(MV.v) > 1 : inp.m > .2;
  const lookIdle = performance.now() - cam.lookT > 1400;
  if(editing){ cam.yaw += angDiff(P.f, cam.yaw) * Math.min(1, dt * 4); }
  else if(moving && lookIdle){ const head = (MV && P.drive) ? MV.h + (MV.v < 0 ? 0 : 0) : P.f; cam.yaw += angDiff(head + Math.PI, cam.yaw) * Math.min(1, dt * ((MV && P.drive) ? 2.2 : 1.4) * ((MV && P.drive) ? 1 : inp.m)); }
  cam.pitch = lerp(cam.pitch, wantP, cam.snap ? 1 : 1 - Math.exp(-4 * dt)); cam.dist = lerp(cam.dist, wantD, cam.snap ? 1 : 1 - Math.exp(-3 * dt));
  const pitch = clamp(cam.pitch + (editing ? 0 : cam.pAdj), .05, 1.25), dist = cam.dist;
  const k = cam.snap ? 1 : 1 - Math.exp(-10 * dt), ky = cam.snap ? 1 : 1 - Math.exp(-6 * dt);
  cam.tx = lerp(cam.tx, tx, k); cam.ty = lerp(cam.ty, ty, ky); cam.tz = lerp(cam.tz, tz, k);
  const sx = Math.sin(cam.yaw) * Math.cos(pitch), sz = Math.cos(cam.yaw) * Math.cos(pitch);
  let cx = cam.tx + sx * dist, cy = cam.ty + Math.sin(pitch) * dist, cz = cam.tz + sz * dist;
  const k2 = cam.snap ? 1 : 1 - Math.exp(-12 * dt);
  cam.x = lerp(cam.x, cx, k2); cam.y = lerp(cam.y, Math.max(cy, .6), k2); cam.z = lerp(cam.z, cz, k2); cam.snap = false;
  camera.position.set(cam.x, cam.y, cam.z);
  if(editing) camera.lookAt(cam.tx + Math.cos(cam.yaw) * 1.45, cam.ty, cam.tz - Math.sin(cam.yaw) * 1.45); else camera.lookAt(cam.tx, cam.ty, cam.tz);
}

/* ======================================================================
   Walking, jumping, sitting, sliding
   ====================================================================== */
const pressA = () => { if(state !== 'play') return; if(MV && P.drive){ vehHorn(); return; } if(P.sit || P.emo || P.ride){ standUp(); return; } P.jumpT = simT; };
aBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); AU.ac(); aBtn.classList.add('on'); pressA(); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => aBtn.addEventListener(t, () => aBtn.classList.remove('on')));
function standUp(){
  if(P.ride){ leaveRide(); return; }
  if(P.sit){ const s = P.sit; P.sit = null; P.y = groundAt(s.x, s.z, 3, RAD) > 1 ? 0 : P.y; const f = s.f; let ox = s.x + Math.sin(f) * .9, oz = s.z + Math.cos(f) * .9; [ox, oz] = pushOut(ox, oz, 0, RAD, HEAD, TOWN.near(ox, oz)); P.x = ox; P.z = oz; P.y = groundAt(P.x, P.z, .5, RAD); }
  P.emo = 0; P.vy = 0; P.gr = true;
}
function sitOn(s){
  P.emo = 0; P.sit = s; P.vx = P.vz = 0; P.slide = null;
  P.x = s.x; P.y = s.y; P.z = s.z; P.f = s.f; P.swT = 0;
  if(s.k === 'swing') SFX.swish(); else SFX.tap();
}
function startSlide(s){ P.emo = 0; P.sit = null; P.slide = { s, t:0 }; SFX.jump(); }
function stepSlide(dt){
  const S = P.slide, s = S.s; S.t += dt;
  if(S.t < .8){ const k = S.t / .8; P.x = lerp(s.x, s.top.x, k); P.z = lerp(s.z, s.top.z, k); P.y = lerp(0, s.top.y, k); P.f = 0; P.a = 1; }
  else if(S.t < 1.9){ if(!S.w){ S.w = 1; SFX.whoosh(); } const k = (S.t - .8) / 1.1; P.x = lerp(s.top.x, s.end.x, k); P.z = lerp(s.top.z, s.end.z, k); P.y = lerp(s.top.y, .05, k); P.f = 0; P.a = 9; }
  else { P.slide = null; P.y = 0; P.gr = true; P.a = 0; burst(P.x, .3, P.z, 10, SPARK, 2, .8, 5, 2, .6); }
}
function stepMe(dt){
  simT += dt;
  readInput(dt);
  if(P.ride){ const t = rideTf(); if(!t){ leaveRide(); } else { P.x = t.x; P.y = t.y; P.z = t.z; P.f = t.h; P.vx = P.vz = P.vy = 0; } return; }
  if(MV && P.drive){ stepVehicle(dt); const t = seatTf(MV, 0); P.x = t.x; P.y = t.y; P.z = t.z; P.f = MV.h; return; }
  if(P.slide){ stepSlide(dt); return; }
  if(P.sit){
    if(inp.m > .5){ standUp(); return; }
    const s = P.sit;
    if(s.k === 'swing'){ P.swT = (P.swT || 0) + dt; const a = Math.sin(P.swT * 2.6) * Math.min(.8, P.swT * .4), L2 = s.pv || 2.6; P.x = s.x + Math.sin(s.f) * Math.sin(a) * L2; P.z = s.z + Math.cos(s.f) * Math.sin(a) * L2; P.y = s.y + (1 - Math.cos(a)) * L2; }
    return;
  }
  if(P.emo && inp.m > .3) P.emo = 0;
  const want = (SAVE.run ? RUNSP : WALK) * inp.m, acc = P.gr ? 24 : 10;
  P.vx += clamp(inp.x * want - P.vx, -acc * dt, acc * dt); P.vz += clamp(inp.z * want - P.vz, -acc * dt, acc * dt);
  if(inp.m > .1) P.f += angDiff(Math.atan2(inp.x, inp.z), P.f) * Math.min(1, dt * 14);
  P.coyote = P.gr ? .1 : Math.max(0, P.coyote - dt);
  if(simT - P.jumpT < .15 && (P.gr || P.coyote > 0) && P.vy <= .5){ P.vy = JUMP; P.gr = false; P.coyote = 0; P.jumpT = -9; SFX.jump(); P.emo = 0; }
  let nx = P.x + P.vx * dt, nz = P.z + P.vz * dt;
  [nx, nz] = pushOut(nx, nz, P.y, RAD, HEAD, TOWN.near(nx, nz));
  // other people (NPCs and kids) gently push
  for(const o of NPCS){ const dx = nx - o.x, dz = nz - o.z, d = Math.hypot(dx, dz); if(d < .7 && d > 1e-4){ nx = o.x + dx / d * .7; nz = o.z + dz / d * .7; } }
  // the sea: wade a little, no deeper
  if(nz > TOWN.WADE) nz = TOWN.WADE;
  nx = clamp(nx, -TOWN.WORLD, TOWN.WORLD); nz = clamp(nz, -TOWN.WORLD, TOWN.WORLD);
  P.x = nx; P.z = nz;
  const vyIn = P.vy;
  P.vy -= GRAV * dt; if(P.vy < -30) P.vy = -30;
  let ny = P.y + P.vy * dt;
  // bump the head under lintels / tables
  if(P.vy > 0) for(const b of TOWN.near(P.x, P.z)){ if(b.c || b.y0 < P.y + HEAD - .05) continue; if(P.x > b.x0 - RAD * .6 && P.x < b.x1 + RAD * .6 && P.z > b.z0 - RAD * .6 && P.z < b.z1 + RAD * .6 && ny + HEAD > b.y0){ ny = b.y0 - HEAD; P.vy = 0; } }
  const g = groundAt(P.x, P.z, P.y, RAD), wasGr = P.gr;
  if(ny <= g || (wasGr && g > P.y - .4 && P.vy <= 0)){ P.y = g; P.vy = 0; P.gr = true; if(!wasGr && vyIn < -6) SFX.land(); }
  else { P.y = ny; P.gr = false; }
  if(P.gr && inp.m > .3){ P.stepT -= dt * inp.m * (SAVE.run ? 1.3 : 1); if(P.stepT <= 0){ P.stepT = .3; SFX.step(); } }
}
function myAnim(){
  if(P.ride) return 5;
  if(MV && P.drive) return VEH[MV.k].stand ? 0 : 7;
  if(P.slide) return P.a;
  if(P.sit) return P.sit.k === 'swing' ? 8 : P.sit.k === 'bed' ? 10 : 5;
  if(P.toolT > 0) return 11;
  if(P.emo) return P.emo;
  if(!P.gr) return 2;
  return Math.hypot(P.vx, P.vz) > .3 ? 1 : 0;
}

/* ======================================================================
   Vehicles: one per kid (spawning a new one removes the old one); seats for friends
   ====================================================================== */
let MV = null;                                   // my vehicle { k, x, y, z, h, v, air, alt, land, sir, mesh, roll }
function seatTf(v, i){
  const V = VEH[v.k], s = V.seats[clamp(i, 0, V.seats.length - 1)], c = Math.cos(v.h), sn = Math.sin(v.h);
  return { x:v.x + s[0] * c + s[2] * sn, y:(v.y || 0) + s[1], z:v.z - s[0] * sn + s[2] * c, h:v.h };
}
function rideTf(){
  if(!P.ride) return null;
  const a = RM.get(P.ride.id); if(!a || !a.vis || !a.veh) return null;
  const V = VEH[a.veh.k]; if(!V || P.ride.st < 1 || P.ride.st >= V.seats.length) return null;
  return seatTf(a.veh, P.ride.st);
}
function leaveRide(){
  const t = rideTf(); P.ride = null;
  if(t){ let x = t.x + Math.cos(t.h) * 1.8, z = t.z - Math.sin(t.h) * 1.8; [x, z] = pushOut(x, z, 0, RAD, HEAD, TOWN.near(x, z)); if(TOWN.isWater(x, z, -1)) z = TOWN.SEA - 3; P.x = x; P.z = z; }
  P.y = groundAt(P.x, P.z, .5, RAD); P.vy = 0; P.gr = true; SFX.door(); mpDirty();
}
function freeSpotFor(v, preferSide){
  const V = VEH[v.k], c = Math.cos(v.h), sn = Math.sin(v.h), off = V.wid / 2 + .9;
  const tries = [[off * preferSide, 0], [-off * preferSide, 0], [0, -V.len / 2 - 1], [0, V.len / 2 + 1], [off * preferSide, -V.len / 3]];
  for(const [lx, lz] of tries){ const x = v.x + lx * c + lz * sn, z = v.z - lx * sn + lz * c; if(!hitsAny(x, z, .05, HEAD, RAD) && !TOWN.isWater(x, z, -1.5)) return [x, z]; }
  return null;
}
function spawnPoint(k){
  const V = VEH[k];
  if(V.water){ const w = TOWN.waterSpot(P.x, P.z); return { x:w.x, z:w.z, h:w.h }; }
  if(V.air){ const a = TOWN.AIRSTRIP; return { x:a.x, z:a.z, h:a.h, tp:true }; }
  const R0 = TOWN.nearestRoad(P.x, P.z);
  const ax = Math.abs(Math.sin(R0.h)) > .5;
  for(const o of [0, 6, -6, 12, -12, 18, -18]){
    const x = R0.x + (ax ? o : 0), z = R0.z + (ax ? 0 : o);
    if(!vehBlocked(k, x, z, R0.h)) return { x, z, h:R0.h, d:R0.d };
  }
  return { x:R0.x, z:R0.z, h:R0.h, d:R0.d };
}
function vehBlocked(k, x, z, h){
  const V = VEH[k], r = V.wid / 2 * .9, n = Math.max(1, Math.round(V.len / V.wid));
  for(let i = 0; i <= n; i++){
    const o = -V.len / 2 + r + (V.len - 2 * r) * (n ? i / n : .5), px = x + Math.sin(h) * o, pz = z + Math.cos(h) * o;
    if(Math.abs(px) > TOWN.WORLD || Math.abs(pz) > TOWN.WORLD) return true;
    if(V.water){ if(!TOWN.isWater(px, pz, r + .6) || hitsAny(px, pz, .2, 2, r)) return true; continue; }
    if(TOWN.isWater(px, pz, -.5)) return true;
    if(hitsAny(px, pz, .45, 2.2, r)) return true;
  }
  return false;
}
function spawnVehicle(k, ci){
  k = clamp(k | 0, 0, VEH.length - 1);
  ci = VEH[k].paint ? (ci != null ? clamp(ci | 0, -1, VH.VCOLS.length - 1) : SAVE.vc) : -1;
  if(P.ride) leaveRide();
  if(P.sit || P.emo || P.slide) standUp();
  removeVehicle(true);
  const sp = spawnPoint(k);
  const mesh = VH.build(k, ci); scene.add(mesh);
  MV = { k, ci, x:sp.x, y:0, z:sp.z, h:sp.h, v:0, air:0, alt:0, land:0, sir:0, mesh, roll:0 };
  if(VEH[k].water) MV.y = .05;
  P.drive = true; P.sit = null; P.emo = 0; P.vx = P.vz = 0;
  cam.yaw = MV.h + Math.PI; cam.snap = true;
  SFX.engine(); toast(VEH[k].e + ' ' + tl(VEH[k].n), 1800); mpDirty();
}
function removeVehicle(quiet){
  if(!MV) return;
  if(P.drive) exitVehicle(true);
  scene.remove(MV.mesh); if(MV.mesh.userData.lights) MV.mesh.userData.lights.material.dispose(); MV = null; if(!quiet) SFX.pop(); mpDirty();
}
function exitVehicle(quiet){
  if(!MV || !P.drive) return;
  if(MV.air){ toast('🛬 ' + L('انزل عالأرض أوّل', 'Land first', 'Önce in'), 1800); return; }
  P.drive = false; MV.v = 0; MV.sir = 0;
  const s = freeSpotFor(MV, 1) || [MV.x + 2, MV.z];
  P.x = s[0]; P.z = s[1]; P.y = groundAt(P.x, P.z, .5, RAD); P.vy = 0; P.gr = true;
  if(TOWN.isWater(P.x, P.z, -2)){ P.z = TOWN.SEA - 3; [P.x, P.z] = pushOut(P.x, P.z, 0, RAD, HEAD, TOWN.near(P.x, P.z)); P.y = groundAt(P.x, P.z, .5, RAD); }
  if(!quiet) SFX.door(); mpDirty();
}
function enterMine(){ if(!MV) return; if(P.sit || P.emo) standUp(); P.drive = true; cam.yaw = MV.h + Math.PI; SFX.door(); mpDirty(); }
function vehHorn(){ if(!MV) return; SFX.horn(); mpSend('fx', { k:'horn' }); }
function vehSpecial(){
  if(!MV || !P.drive) return; const V = VEH[MV.k];
  if(V.siren){ MV.sir = MV.sir ? 0 : 1; if(MV.sir) SFX.siren(); mpDirty(); }
  else if(V.air){
    if(!MV.air){ if(MV.v < 6){ toast('🛫 ' + L('سوق أسرع عالمدرج لتطير!', 'Drive faster on the runway to take off!', 'Kalkmak için pistte hızlan!'), 2200); return; } MV.air = 1; MV.land = 0; SFX.whoosh(); }
    else {
      const ok = !hitsAny(MV.x, MV.z, 0, 40, 4) && !TOWN.isWater(MV.x, MV.z, -3) && Math.abs(MV.x) < TOWN.WORLD - 6 && Math.abs(MV.z) < TOWN.WORLD - 6;
      if(!ok){ toast('🛬 ' + L('دوّر على مكان فاضي لتنزل', 'Find an open place to land', 'İnmek için boş bir yer bul'), 2200); return; }
      MV.land = 1; SFX.whoosh();
    }
    mpDirty();
  }
}
function stepVehicle(dt){
  const V = VEH[MV.k];
  let target = 0;
  const steerK = Math.min(1, .35 + Math.abs(MV.v) / 4);
  if(MV.air && !MV.land){
    target = V.sp * 1.6;
    if(inp.m > .15){ const d = angDiff(Math.atan2(inp.x, inp.z), MV.h); const st = clamp(d, -1, 1) * V.turn * dt; MV.h += st; MV.roll = lerp(MV.roll, -clamp(d, -1, 1) * .5, dt * 3); }
    else MV.roll = lerp(MV.roll, 0, dt * 3);
    // keep inside the town: turn back near the edge
    const ed = Math.max(Math.abs(MV.x), Math.abs(MV.z));
    if(ed > TOWN.WORLD - 12){ MV.h += angDiff(Math.atan2(-MV.x, -MV.z), MV.h) * Math.min(1, dt * 1.5); }
  } else if(inp.m > .15){
    const des = Math.atan2(inp.x, inp.z), d = angDiff(des, MV.h);
    if(Math.abs(d) > 2.3 && MV.v < 1.5 && !V.air){ target = -V.sp * .4 * inp.m; MV.h += clamp(angDiff(des + Math.PI, MV.h), -1, 1) * V.turn * .6 * dt; }
    else { target = V.sp * inp.m * (1 - Math.min(Math.abs(d), 1.6) / 3.2); MV.h += clamp(d, -1, 1) * V.turn * dt * steerK * (MV.v < 0 ? -1 : 1); }
  }
  if(MV.land){ target = Math.min(target, V.sp * .9); }
  MV.v += clamp(target - MV.v, -V.acc * 1.6 * dt, V.acc * dt);
  const nx = MV.x + Math.sin(MV.h) * MV.v * dt, nz = MV.z + Math.cos(MV.h) * MV.v * dt;
  if(MV.air){
    MV.x = clamp(nx, -TOWN.WORLD, TOWN.WORLD); MV.z = clamp(nz, -TOWN.WORLD, TOWN.WORLD);
    const want = MV.land ? 0 : 24;
    MV.alt += clamp(want - MV.alt, -5 * dt, 5 * dt);
    if(MV.land && MV.alt <= .02){ MV.alt = 0; MV.air = 0; MV.land = 0; SFX.land(); mpDirty(); }
    MV.y = MV.alt;
  } else if(vehBlocked(MV.k, nx, nz, MV.h)){
    if(Math.abs(MV.v) > 3) SFX.land();
    MV.v *= -.25;
  } else { MV.x = nx; MV.z = nz; }
  if(V.water) MV.y = .05 + Math.sin(simT * 2) * .04;
  // the mesh
  MV.mesh.position.set(MV.x, MV.y, MV.z); MV.mesh.rotation.set(MV.air ? -clamp((24 - MV.alt) * .01, 0, .15) * (MV.land ? -1 : 1) : 0, MV.h, MV.air ? MV.roll : 0, 'YXZ');
  if(MV.mesh.userData.prop) MV.mesh.userData.prop.rotation.z += dt * (5 + Math.abs(MV.v) * 2);
  if(Math.abs(MV.v) > 1 && V.water && Math.random() < dt * 20) burst(MV.x - Math.sin(MV.h) * V.len / 2, .2, MV.z - Math.cos(MV.h) * V.len / 2, 2, WATER, 1, .8, 4, 1.2, .5);
}

/* ======================================================================
   Houses: state of all 20 (mine from SAVE, the others from presence), paint, lock, friends list, furniture
   ====================================================================== */
const HS = TOWN.HOUSES.map(H => ({ owner:null, c:H.defC, lk:0, f:[], inv:[], fkey:'', look:'' }));
function myHouse(){ return SAVE.hs.h >= 0 ? TOWN.HOUSES[SAVE.hs.h] : null; }
function recomputeHouses(){
  const claims = TOWN.HOUSES.map(() => []);
  if(SAVE.hs.h >= 0) claims[SAVE.hs.h].push({ who:'me', o:MP.meta ? (+MP.meta.o || 0) : 0, id:MP.id || '', hs:SAVE.hs });
  for(const p of (mpActive() ? MP.players : [])){
    if(p.id === MP.id) continue;
    const hs = okHS(p.hs); if(!hs) continue;
    claims[hs.h].push({ who:p.id, o:+p.o || 0, id:p.id, hs });
  }
  claims.forEach((list, i) => {
    list.sort((a, b) => (a.o - b.o) || (a.id < b.id ? -1 : 1));
    const w = list[0], S = HS[i];
    if(list.length > 1 && list.some(c => c.who === 'me') && w.who !== 'me'){ SAVE.hs = { h:-1, c:0, lk:0, f:[], inv:[] }; persist(); toast('🏠 ' + L('هالبيت صار لحدا تاني، اختار بيت جديد', 'Someone else lives in that house now — pick another one', 'O evde artık başkası oturuyor, başka bir ev seç'), 3200); }
    S.owner = w ? w.who : null; S.c = w ? w.hs.c : TOWN.HOUSES[i].defC; S.lk = w ? w.hs.lk : 0; S.f = w ? w.hs.f : []; S.inv = w ? w.hs.inv : [];
    applyHouse(i);
  });
}
function applyHouse(i){
  const H = TOWN.HOUSES[i], S = HS[i];
  const look = (S.c | 0) + '|' + (S.owner && S.lk ? 1 : 0);
  if(look !== S.look){ S.look = look; TOWN.setHouseLook(H, TOWN.PAINT[S.c] || TOWN.PAINT[H.defC], !(S.owner && S.lk)); }
  const fk = JSON.stringify(S.f); if(fk !== S.fkey){ S.fkey = fk; TOWN.setFurniture(H, S.f); }
}
function canEnter(i){ const S = HS[i]; if(!S.owner || S.owner === 'me' || !S.lk) return true; return !!(MP.id && S.inv.includes(MP.id)); }
function moveIn(i){
  if(HS[i].owner && HS[i].owner !== 'me'){ SFX.nope(); toast('🏠 ' + L('هالبيت إلو صاحب', 'Someone lives here', 'Burada biri oturuyor')); return; }
  const first = !SAVE.everHome;
  SAVE.hs = { h:i, c:TOWN.HOUSES[i].defC, lk:0, f:[], inv:[] }; SAVE.everHome = 1; persist(true);
  recomputeHouses(); mpTrack();
  goTo(TOWN.HOUSES[i].inPt);
  SFX.ding(); burst(P.x, 1.5, P.z, 24, SPARK, 3, 1, 4, 3, 1);
  let msg = '🏠 ' + L('صار عندك بيت!', 'You have a house!', 'Artık bir evin var!');
  if(first){ const c = worldCoins(5, L('لبلدة بوبو', 'for Bobo Town', 'Bobo Kasabası için')); if(c) msg += ' +' + N(c) + ' 🪙'; }
  popText(msg);
}
function leaveHouse(){ if(SAVE.hs.h < 0) return; const i = SAVE.hs.h; SAVE.hs = { h:-1, c:0, lk:0, f:[], inv:[] }; persist(true); HS[i].fkey = 'x'; recomputeHouses(); mpTrack(); SFX.pop(); }
function houseChanged(){ persist(); recomputeHouses(); mpTrack(); }
function placeFurn(k){
  const H = myHouse(); if(!H) return false;
  if(!TOWN.inRect(H, P.x, P.z)){ toast('🏠 ' + L('فوت لجوّا بيتك أوّل', 'Go inside your house first', 'Önce evine gir'), 2200); SFX.nope(); return false; }
  if(SAVE.hs.f.length >= 16){ toast(L('البيت مليان 🙈', 'Your house is full 🙈', 'Evin dolu 🙈')); SFX.nope(); return false; }
  const r = ((Math.round(P.f / (Math.PI / 2)) % 4) + 4) % 4, F = TOWN.FURN[k], dist = .6 + Math.max(F.w, F.d) / 2;
  let x = Math.round((P.x + Math.sin(P.f) * dist) * 2) / 2, z = Math.round((P.z + Math.cos(P.f) * dist) * 2) / 2;
  const ww = (r % 2 ? F.d : F.w) / 2, dd = (r % 2 ? F.w : F.d) / 2;
  x = clamp(x, H.ix0 + ww, H.ix1 - ww); z = clamp(z, H.iz0 + dd, H.iz1 - dd);
  if(!TOWN.validFurn(H, k, x, z, r)){ SFX.nope(); return false; }
  SAVE.hs.f.push([k, x, z, (r + 2) % 4]); houseChanged(); SFX.pop();
  burst(x, .6, z, 10, SPARK, 2, .8, 4, 2, .6);
  // don't stay stuck inside it
  [P.x, P.z] = pushOut(P.x, P.z, P.y, RAD, HEAD, TOWN.near(P.x, P.z));
  return true;
}

/* ======================================================================
   Spots, context action (the yellow button)
   ====================================================================== */
const actBtn = $('#btnAct');
let ACT = null, actKey = '';
function allSpots(){ const out = TOWN.SPOTS.slice(); for(const H of TOWN.HOUSES) for(const s of H.fspots) out.push(s); return out; }
function seatTaken(s){
  for(const a of RM.values()) if(a.vis && Math.hypot(a.x - s.x, a.z - s.z) < .35 && Math.abs(a.y - s.y) < .6 && (a.a === 5 || a.a === 8 || a.a === 10)) return true;
  return false;
}
function nearPerson(maxD){
  let best = null, bd = maxD;
  for(const a of RM.values()){ if(!a.vis || a.rd) continue; const d = Math.hypot(a.x - P.x, a.z - P.z); if(d < bd && Math.abs(a.y - P.y) < 2){ bd = d; best = { kind:'rm', id:a.id, a, x:a.x, y:a.y, z:a.z }; } }
  for(const o of NPCS){ const d = Math.hypot(o.x - P.x, o.z - P.z); if(d < bd){ bd = d; best = { kind:'npc', id:'npc' + o.i, o, x:o.x, y:0, z:o.z }; } }
  return best;
}
function computeAct(){
  if(state !== 'play') return null;
  if(MV && P.drive) return { e:'🚪', t:L('انزل', 'Get out', 'İn'), fn:() => exitVehicle() };
  if(P.ride) return { e:'🚪', t:L('انزل', 'Get out', 'İn'), fn:() => leaveRide() };
  if(P.sit || (P.emo === 5)) return { e:'🧍', t:L('قوم', 'Stand up', 'Kalk'), fn:standUp };
  if(P.slide) return null;
  const it = ITEMS[P.item];
  if(it && it.give){ const t = nearPerson(2.4); if(t) return { e:'🎁', t:L('اعطي', 'Give', 'Ver'), fn:() => giveTo(t) }; }
  // my vehicle (parked) or a friend's with a free seat
  if(MV){ const V = VEH[MV.k]; if(Math.hypot(MV.x - P.x, MV.z - P.z) < V.len / 2 + 1.6 && !MV.air) return { e:V.e, t:L('سوق', 'Drive', 'Sür'), fn:enterMine }; }
  for(const a of RM.values()){
    if(!a.vis || !a.veh || a.veh.air) continue; const V = VEH[a.veh.k];
    if(Math.hypot(a.veh.x - P.x, a.veh.z - P.z) > V.len / 2 + 1.6) continue;
    const used = new Set([...RM.values()].filter(b => b.rd === a.id).map(b => b.st));
    for(let i = 1; i < V.seats.length; i++) if(!used.has(i)) return { e:'🪑', t:L('اركب معو', 'Ride along', 'Bin'), fn:() => { if(P.sit || P.emo) standUp(); P.ride = { id:a.id, st:i }; SFX.door(); mpDirty(); } };
  }
  // seats, swings, slides, beds
  let best = null, bd = 9;
  for(const s of allSpots()){ const d = Math.hypot(s.x - P.x, s.z - P.z); if(d < (s.k === 'bed' ? 2.4 : s.k === 'swing' ? 1.9 : 1.35) && d < bd && Math.abs((s.k === 'slide' ? 0 : s.y) - P.y) < 1.2 && !seatTaken(s)){ bd = d; best = s; } }
  if(best){
    if(best.k === 'slide') return { e:'🛝', t:L('تزحلق', 'Slide', 'Kay'), fn:() => startSlide(best) };
    if(best.k === 'swing') return { e:'🪢', t:L('مرجيحة', 'Swing', 'Salıncak'), fn:() => sitOn(best) };
    if(best.k === 'bed') return { e:'🛏️', t:L('نام شوي', 'Lie down', 'Uzan'), fn:() => sitOn(best) };
    return { e:'🪑', t:L('اقعد', 'Sit', 'Otur'), fn:() => sitOn(best) };
  }
  // house doors
  for(const H of TOWN.HOUSES){
    if(Math.hypot(H.door.x - P.x, H.door.z - P.z) > 2.4) continue;
    const S = HS[H.i];
    if(!S.owner) return SAVE.hs.h < 0 ? { e:'🏠', t:L('اسكن هون', 'Move in', 'Taşın'), fn:() => moveIn(H.i) } : null;
    if(S.owner === 'me') return { e:S.lk ? '🔓' : '🔒', t:S.lk ? L('افتح', 'Unlock', 'Kilidi aç') : L('سكّر', 'Lock', 'Kilitle'), fn:() => { SAVE.hs.lk = SAVE.hs.lk ? 0 : 1; SFX.lock(); houseChanged(); } };
    return { e:'🔔', t:L('دق الجرس', 'Ring', 'Zili çal'), fn:() => ringBell(H.i) };
  }
  return null;
}
function doAct(){ if(state !== 'play') return; const a = computeAct(); if(a){ SFX.tap(); a.fn(); actKey = ''; } }
actBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); AU.ac(); doAct(); });
let bellT = 0;
function ringBell(i){
  const now = performance.now(); if(now - bellT < 2500) return; bellT = now;
  SFX.bell(); const H = TOWN.HOUSES[i]; bubbleAt(H.door.x, 2.6, H.door.z, '🔔');
  const S = HS[i]; if(S.owner && S.owner !== 'me') mpSend('bell', { to:S.owner, h:i });
}

/* ======================================================================
   Items (toy box), role tools, emotes, giving
   ====================================================================== */
function setMyItem(i){
  i = clamp(i | 0, 0, ITEMS.length - 1);
  P.item = i; if(me) C.setItem(me, i);
  if(!ITEMS[i] || ITEMS[i].id !== 'torch') torchOn = false;
  mpDirty();
}
function useItem(){
  const it = ITEMS[P.item]; if(!it || state !== 'play') return;
  const hx = P.x + Math.sin(P.f) * .5, hz = P.z + Math.cos(P.f) * .5;
  switch(it.id){
    case 'ball': P.ballT = 1; SFX.pop(); break;
    case 'balloon': launch('balloon', hx, P.y + 2.2, hz, P.f); setMyItem(0); SFX.swish(); break;
    case 'camera': $('#flash').classList.add('on'); setTimeout(() => $('#flash').classList.remove('on'), 60); SFX.shutter(); popText('📸'); break;
    case 'torch': torchOn = !torchOn; SFX.tap(); break;
    case 'book': bubbleAt(P.x, P.y + 2.4, P.z, '📖'); SFX.swish(); break;
    case 'teddy': burst(hx, P.y + 1.2, hz, 12, HEART, 1.5, 1, -1, 1, 1); SFX.give(); break;
    case 'phone': SFX.ring(); bubbleAt(P.x, P.y + 2.4, P.z, '📱'); break;
    default:
      if(it.eat){ SFX.yum(); burst(hx, P.y + 1.4, hz, 10, HEART, 1.2, .8, -1, 1, .9); bubbleAt(P.x, P.y + 2.4, P.z, '😋'); setMyItem(0); }
  }
  P.toolT = .4;
  mpSend('fx', { k:'item', r:P.item });
}
function giveTo(t){
  const it = P.item; if(!ITEMS[it] || !ITEMS[it].give) return;
  setMyItem(0); SFX.give();
  if(t.kind === 'npc'){ const o = t.o; o.item = it; C.setItem(o.ch, it); o.thanks = 2; burst(o.x, 1.8, o.z, 14, HEART, 1.5, 1, -1, 1.2, 1); bubbleAt(o.x, 2.4, o.z, '💖'); }
  else { mpSend('give', { to:t.id, it }); burst(t.x, t.y + 1.8, t.z, 14, HEART, 1.5, 1, -1, 1.2, 1); bubbleAt(t.x, t.y + 2.4, t.z, ITEMS[it].e); }
}
function useTool(){
  if(state !== 'play' || (MV && P.drive) || P.ride) return;
  const R0 = ROLES[P.rl]; if(P.sit || P.emo) standUp();
  P.toolT = .6;
  const tg = nearPerson(3.2);
  toolFx(R0.tool, P.x, P.y, P.z, P.f, tg ? tg : null, true);
  mpSend('fx', { k:'tool', r:P.rl, tg:tg && tg.kind === 'rm' ? tg.id : '' });
}
/* the effect of a role tool, for me (local) and for the others (from 'fx') */
function toolFx(tool, x, y, z, f, tg, mine){
  const fx = Math.sin(f), fz = Math.cos(f), hx = x + fx * .6, hz = z + fz * .6;
  switch(tool){
    case 'bubbles': burst(hx, y + 1.4, hz, 14, BUBBLE, 1.2, 1.6, -1.2, .6, 2.2); if(mine) SFX.pop(); break;
    case 'check': if(tg){ burst(tg.x, tg.y + 1.2, tg.z, 22, SPARK.concat(HEART), 2, 1, 1, 2, 1.1); bubbleAt(tg.x, tg.y + 2.5, tg.z, '💖'); if(tg.kind === 'npc') tg.o.thanks = 2; } else burst(hx, y + 1.2, hz, 14, SPARK, 1.6, 1, 1, 2, .9); SFX.sparkle(); break;
    case 'whistle': burst(x, y + 1.9, z, 16, [0xffffff, 0xcfe0ff], 2.6, .8, 0, .2, .6); bubbleAt(x, y + 2.5, z, '👍'); SFX.whistle(); break;
    case 'hose': for(let i = 0; i < 4; i++) setTimeout(() => burst(hx, y + 1.1, hz, 10, WATER, 7, 1, 9, 2.5, .9, [fx, fz]), i * 140); SFX.spray(); if(tg) setTimeout(() => bubbleAt(tg.x, tg.y + 2.5, tg.z, '💦'), 400); break;
    case 'star': if(tg){ burst(tg.x, tg.y + 2, tg.z, 20, SPARK, 2, 1.2, 1, 2, 1.1); bubbleAt(tg.x, tg.y + 2.6, tg.z, '⭐'); if(tg.kind === 'npc') tg.o.thanks = 2; } else burst(hx, y + 1.6, hz, 14, SPARK, 1.6, 1, 1, 2, .9); SFX.sparkle(); break;
    case 'cook': burst(hx, y + 1.3, hz, 10, SMOKE, .6, 1.4, -1.5, .4, 1.2); SFX.ding(); if(mine){ const food = CHEF_FOOD[Math.floor(Math.random() * CHEF_FOOD.length)]; setMyItem(food); popText(ITEMS[food].e + ' ' + L('جاهز! اعطيه لحدا', 'Ready! Give it to someone', 'Hazır! Birine ver')); } break;
    case 'paper': launch('paper', hx, y + 1.5, hz, f); SFX.swish(); break;
    case 'scan': burst(hx, y + 1.2, hz, 6, [0xff3040], 1, .7, 0, .3, .4); SFX.beep(); if(mine){ setMyItem(C.itemIdx('bag')); } break;
  }
}
const EMOTES = [{ a:3, e:'👋', n:['سلّم', 'Wave', 'El salla'] }, { a:4, e:'💃', n:['ارقص', 'Dance', 'Dans'] }, { a:5, e:'🧘', n:['اقعد', 'Sit', 'Otur'] }, { a:6, e:'👏', n:['صفّق', 'Clap', 'Alkışla'] }];
function doEmote(a){ if(MV && P.drive) return; if(P.ride) return; if(P.sit) standUp(); P.emo = a; P.emoT = 0; P.vx = P.vz = 0; closeEmo(); mpDirty(); SFX.tap(); }

/* ======================================================================
   Friendly townsfolk (always around; they walk their own loops)
   ====================================================================== */
const NPCS = [];
{
  let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
  const plan = [[0, 1.1, 0], [1, 1.3, 2], [2, 1.2, 1], [3, 1.0, 7], [4, 1.2, 5], [5, 1.3, 0], [1, 1.2, 4], [2, 1.0, 6],
    [0, 1.2, 3], [0, 1.0, 0], [6, 1.2, 1], [7, 1.1, 0], [8, 1.0, 2], [4, 1.1, 0], [5, 1.0, 4], [0, 1.3, 6]];
  plan.forEach(([pi, sp, role], i) => {
    const path = TOWN.NPC_PATHS[pi], segs = []; let len = 0;
    for(let k = 0; k < path.length; k++){ const a = path[k], b = path[(k + 1) % path.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push({ a, b, l, s0:len }); len += l; }
    const ch = C.build(C.randAv(rnd), role); scene.add(ch);
    NPCS.push({ i, ch, segs, len, s:rnd() * len, sp, x:0, z:0, f:0, a:1, wave:0, thanks:0, item:0, t:rnd() * 9 });
  });
}
function stepNpcs(dt){
  for(const o of NPCS){
    o.t += dt;
    const dMe = Math.hypot(o.x - P.x, o.z - P.z);
    o.thanks = Math.max(0, o.thanks - dt);
    const stop = o.thanks > 0 || (dMe < 2.2 && state === 'play' && !(MV && P.drive));
    if(!stop) o.s = (o.s + o.sp * dt) % o.len;
    let sg = o.segs[0]; for(const q of o.segs) if(o.s >= q.s0) sg = q;
    const k = (o.s - sg.s0) / sg.l; o.x = lerp(sg.a[0], sg.b[0], k); o.z = lerp(sg.a[1], sg.b[1], k);
    const wantF = stop ? Math.atan2(P.x - o.x, P.z - o.z) : Math.atan2(sg.b[0] - sg.a[0], sg.b[1] - sg.a[1]);
    o.f += angDiff(wantF, o.f) * Math.min(1, dt * 6);
    o.a = stop ? (o.thanks > 0 ? 6 : 3) : 1;
    o.vis = Math.hypot(o.x - camera.position.x, o.z - camera.position.z) < 60;
    o.ch.visible = o.vis && state !== 'menu' && state !== 'mp';
    if(o.ch.visible){ o.ch.position.set(o.x, 0, o.z); o.ch.rotation.y = o.f; C.pose(o.ch, { t:o.t, a:o.a, m:stop ? 0 : .35 }); }
  }
}

/* ======================================================================
   HUD, labels, bubbles, minimap
   ====================================================================== */
const hudEl = $('#hud'), labelsEl = $('#labels'), chipEl = $('#roomChip'), coinEl = $('#coinChip'), miniEl = $('#mini');
const runBtn = $('#btnRun'), emoBtn = $('#btnEmo'), toolBtn = $('#btnTool'), itemBtn = $('#btnItem'), specBtn = $('#btnSpec'), emoWheel = $('#emoWheel');
let state = 'menu', hudKey = '';
function setPlayUI(on){
  for(const el of [hudEl, joyEl, aBtn, runBtn, miniEl, chipEl, coinEl, $('#btnPause')]) el.hidden = !on;
  if(!on){ actBtn.hidden = toolBtn.hidden = itemBtn.hidden = specBtn.hidden = true; closeEmo(); }
  hudKey = ''; actKey = '';
}
let actT = 0;
function hudFrame(dt){
  actT -= dt;
  if(actT <= 0){ actT = .12; ACT = computeAct(); const k = ACT ? ACT.e + ACT.t : ''; if(k !== actKey){ actKey = k; actBtn.hidden = !ACT; if(ACT){ $('#actE').textContent = ACT.e; $('#actT').textContent = ACT.t; } } }
  const driving = !!(MV && P.drive), R0 = ROLES[P.rl], it = ITEMS[P.item], V = driving ? VEH[MV.k] : null;
  const k = [driving, P.rl, P.item, SAVE.run, driving && (V.siren ? 's' + MV.sir : V.air ? 'a' + MV.air : ''), !!P.ride, modeText(), SAVE.night, visitText()].join('|');
  if(k === hudKey) return; hudKey = k;
  aBtn.textContent = driving ? '📯' : '⬆';
  runBtn.hidden = driving || !!P.ride; runBtn.classList.toggle('on', !!SAVE.run); runBtn.textContent = SAVE.run ? '🏃' : '🚶';
  emoBtn.disabled = driving || !!P.ride;
  toolBtn.hidden = driving || !!P.ride; toolBtn.textContent = R0.e; toolBtn.setAttribute('aria-label', tl(R0.tn));
  itemBtn.hidden = driving || !!P.ride || !it; if(it){ itemBtn.textContent = it.e; itemBtn.setAttribute('aria-label', tl(it.n)); }
  specBtn.hidden = !driving || !(V.siren || V.air); if(driving){ specBtn.textContent = V.siren ? '🚨' : MV.air ? '🛬' : '🛫'; specBtn.classList.toggle('on', !!(V.siren && MV.sir)); }
  chipEl.textContent = modeText();
  coinEl.textContent = visitText();
  $('#btnDay').firstChild.textContent = SAVE.night ? '☀️' : '🌙';
}
runBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); toggleRun(); });
function toggleRun(){ SAVE.run = SAVE.run ? 0 : 1; persist(); SFX.tap(); hudKey = ''; }
toolBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); AU.ac(); useTool(); });
itemBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); AU.ac(); useItem(); });
specBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); AU.ac(); vehSpecial(); hudKey = ''; });
let emoOpen = false;
function openEmo(){
  emoOpen = true; emoWheel.hidden = false;
  emoWheel.innerHTML = EMOTES.map((m, i) => { const a = i / EMOTES.length * Math.PI * 2 - Math.PI / 2, x = 85 + Math.cos(a) * 54, y = 85 + Math.sin(a) * 54; return `<button data-a="${m.a}" style="left:${x}px;top:${y}px" aria-label="${tl(m.n)}">${m.e}<small>${tl(m.n)}</small></button>`; }).join('');
  emoWheel.querySelectorAll('button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); doEmote(+b.dataset.a); }));
}
function closeEmo(){ emoOpen = false; emoWheel.hidden = true; }
emoBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); AU.ac(); SFX.tap(); emoOpen ? closeEmo() : openEmo(); });
function popText(text){ const box = $('#pops'); while(box.children.length > 1) box.firstChild.remove(); const d = document.createElement('div'); d.className = 'pop'; d.textContent = text; box.appendChild(d); setTimeout(() => d.remove(), 1700); }
let toastTO = 0;
function toast(text, ms = 3000){ const el = $('#toast'); el.textContent = text; el.hidden = false; clearTimeout(toastTO); toastTO = setTimeout(() => { el.hidden = true; }, ms); }
function project(el, x, y, z, on){
  if(on){ _v.set(x, y, z).project(camera); if(_v.z > 1 || Math.abs(_v.x) > 1.15 || Math.abs(_v.y) > 1.15) on = false; }
  if(el.hidden !== !on) el.hidden = !on;
  if(on) el.style.transform = `translate(${(_v.x * SW / 2 + SW / 2).toFixed(1)}px,${(-_v.y * SH / 2 + SH / 2).toFixed(1)}px) translate(-50%,-100%)`;
  return on;
}
const BUB = [];
function bubbleAt(x, y, z, e){ const el = document.createElement('div'); el.className = 'bubble'; el.textContent = e; labelsEl.appendChild(el); BUB.push({ el, x, y, z, t:0 }); if(BUB.length > 12){ const o = BUB.shift(); o.el.remove(); } }
function stepBubbles(dt){ for(let i = BUB.length - 1; i >= 0; i--){ const b = BUB[i]; b.t += dt; if(b.t > 1.6){ b.el.remove(); BUB.splice(i, 1); continue; } project(b.el, b.x, b.y + b.t * .6, b.z, true); b.el.style.opacity = String(Math.min(1, (1.6 - b.t) * 2)); } }
const myLbl = document.createElement('div'); myLbl.className = 'nm'; myLbl.hidden = true; labelsEl.appendChild(myLbl);
const houseLbls = TOWN.HOUSES.map(() => { const d = document.createElement('div'); d.className = 'nm house'; d.hidden = true; d.dir = 'auto'; labelsEl.appendChild(d); return d; });
function placeLabels(){
  const play = state === 'play' || state === 'card' || state === 'pause';
  const t = P.ti ? tl(TITLES[P.ti]) : '';
  if(myLbl.textContent !== t) myLbl.textContent = t;
  project(myLbl, P.x, P.y + 2.5, P.z, play && !!t && !editing);
  TOWN.HOUSES.forEach((H, i) => {
    const S = HS[i], el = houseLbls[i], d = Math.hypot(H.door.x - P.x, H.door.z - P.z);
    const on = play && d < 26;
    if(on){ const txt = '🏠 ' + (S.owner === 'me' ? L('بيتي', 'My house', 'Evim') : S.owner ? nameOf(RM.get(S.owner)) : tl(H.n)) + (S.owner && S.lk ? ' 🔒' : ''); if(el.textContent !== txt) el.textContent = txt; }
    project(el, H.door.x, H.h + .6, H.door.z, on);
  });
  placeRemoteLabels();
}
/* minimap: the pre-drawn town, around me (north up) */
const MAPW = 1024, mapImg = document.createElement('canvas'); mapImg.width = mapImg.height = MAPW; TOWN.drawMap(mapImg.getContext('2d'), MAPW);
const mctx = miniEl.getContext('2d');
let miniT = 0;
function drawDots(ctx, toPx, sz){
  for(const a of RM.values()){ if(!a.seen || a.away) continue; const [x, y] = toPx(a.veh && a.drv ? a.veh.x : a.x, a.veh && a.drv ? a.veh.z : a.z); ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#2b2a3f'; ctx.lineWidth = sz * .3; ctx.beginPath(); ctx.arc(x, y, sz, 0, 7); ctx.fill(); ctx.stroke(); }
  if(SAVE.hs.h >= 0){ const H = myHouse(); const [x, y] = toPx(H.door.x, H.door.z); ctx.font = (sz * 3.2) + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🏠', x, y); }
  if(MV && !P.drive){ const [x, y] = toPx(MV.x, MV.z); ctx.font = (sz * 2.8) + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(VEH[MV.k].e, x, y); }
  const [mx, my] = toPx(P.x, P.z), f = P.f;
  ctx.save(); ctx.translate(mx, my); ctx.rotate(-f + Math.PI); ctx.fillStyle = '#ff3a5c'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = sz * .35;
  ctx.beginPath(); ctx.moveTo(0, -sz * 2); ctx.lineTo(sz * 1.4, sz * 1.4); ctx.lineTo(0, sz * .6); ctx.lineTo(-sz * 1.4, sz * 1.4); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
}
function drawMini(dt){
  miniT -= dt; if(miniT > 0 || miniEl.hidden) return; miniT = .15;
  const W = miniEl.width, zoom = 2.6;   // canvas px per metre
  const [cx, cy] = TOWN.toMap(MAPW, P.x, P.z), k = zoom / (MAPW / (TOWN.WORLD * 2 + 8));
  mctx.fillStyle = '#7cc45a'; mctx.fillRect(0, 0, W, W);
  mctx.save(); mctx.translate(W / 2, W / 2); mctx.scale(k, k); mctx.drawImage(mapImg, -cx, -cy); mctx.restore();
  drawDots(mctx, (x, z) => [W / 2 + (x - P.x) * zoom, W / 2 + (z - P.z) * zoom], 5);
}
miniEl.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if(state === 'play'){ SFX.tap(); openMap(); } });

/* ======================================================================
   Cards
   ====================================================================== */
const overlay = $('#overlay'), card = $('#card');
function showOverlay(cls){ overlay.hidden = false; overlay.className = 'overlay ' + (cls || ''); }
function hideOverlay(){ overlay.hidden = true; }
const xBtn = () => `<button class="x-btn" id="bX" aria-label="${L('سكّر', 'Close', 'Kapat')}">✖️</button>`;
function openCard(cls, html, wide){
  if(editing && cls !== 'side') endEdit();
  state = 'card'; clearInput(); closeEmo();
  actBtn.hidden = true;
  showOverlay(cls === 'side' ? 'side' : 'dim'); card.className = 'card' + (wide ? ' wide' : '') + (cls === 'side' ? ' side' : '');
  card.innerHTML = xBtn() + html;
  $('#bX').onclick = () => { SFX.tap(); closeCard(); };
}
function closeCard(){ if(editing) endEdit(); hideOverlay(); state = 'play'; setPlayUI(true); last = performance.now(); }
function soundBtn(){ return `<button class="icon-btn sndbtn" id="bSnd" aria-label="${L('الصوت', 'Sound', 'Ses')}">${AU.muted ? '🔇' : '🔊'}</button>`; }
function wireSnd(){ const b = $('#bSnd'); if(b) b.onclick = () => { AU.setMuted(!AU.muted); b.textContent = AU.muted ? '🔇' : '🔊'; if(!AU.muted) SFX.tap(); }; }
const tile = (attrs, e, b, s, on, off) => `<button class="tile${on ? ' on' : ''}${off ? ' off' : ''}" ${attrs}><i>${e}</i><b>${b}</b>${s != null ? `<small>${s}</small>` : ''}</button>`;
const esc = s => window.BoboRT ? BoboRT.esc(s) : String(s).replace(/[&<>"'`]/g, '');

function showTitle(){
  state = 'menu'; setPlayUI(false); clearInput();
  if(MV && P.drive) exitVehicle(true);
  showOverlay('clear'); card.className = 'card bare';
  card.innerHTML = `${soundBtn()}<div class="hub">
    <div class="top"><span class="logo">🏡</span><h1>${GAME_NAME}</h1></div>
    <div class="sub">${L('اختار بيتك، سوق، والعب أدوار مع أصحابك', 'Pick a house, drive around and play roles with friends', 'Ev seç, araba sür, arkadaşlarınla rol yap')}</div>
    <div class="row"><button class="big-btn mint" id="bPlay">▶️ ${L('يلّا عالبلدة', 'Go to town', 'Kasabaya git')}</button>
    <button class="big-btn pink" id="bMP">👫 ${L('العب مع أصحابك', 'Play with friends', 'Arkadaşlarla oyna')}</button></div>
    <button class="exit-btn" id="bExit">🚪 ${L('اطلع من اللعبة', 'Leave the game', 'Oyundan çık')}</button></div>`;
  wireSnd();
  $('#bPlay').onclick = () => { AU.ac(); SFX.tap(); startTown(); };
  $('#bMP').onclick = () => { AU.ac(); SFX.tap(); mpMenu(); };
  $('#bExit').onclick = () => { persist(true); try{ coStop(); }catch(e){} location.href = '../'; };
}
function showPause(){
  if(state !== 'play') return;
  openCard('dim', `${soundBtn()}<h2>⏸️ ${L('استراحة', 'Paused', 'Mola')}</h2><p>${modeText()}</p>
    <div class="row"><button class="big-btn mint" id="bResume">▶️ ${L('كمّل', 'Continue', 'Devam')}</button></div>
    <div class="row"><button class="ghost-btn" id="bQ">⚙️ ${L('الرسومات', 'Graphics', 'Grafik')}: ${['🐢', '🙂', '✨'][quality]}</button><button class="ghost-btn" id="bMenu">🏡 ${L('الشاشة الأولى', 'Main screen', 'Ana ekran')}</button></div>
    <button class="exit-btn" id="bExit">🚪 ${L('اطلع من اللعبة', 'Leave the game', 'Oyundan çık')}</button>`);
  wireSnd();
  $('#bResume').onclick = () => { SFX.tap(); closeCard(); };
  $('#bQ').onclick = () => { quality = (quality + 2) % 3; applyQuality(); SFX.tap(); $('#bQ').textContent = '⚙️ ' + L('الرسومات', 'Graphics', 'Grafik') + ': ' + ['🐢', '🙂', '✨'][quality]; };
  $('#bMenu').onclick = () => { SFX.tap(); if(!MP.pub) coStop(); showTitle(); };
  $('#bExit').onclick = () => { persist(true); try{ coStop(); }catch(e){} location.href = '../'; };
}
$('#btnPause').onclick = () => { SFX.tap(); showPause(); };

/* ---------- 🏠 houses ---------- */
const HOUSE_E = ['🏠', '🏡', '🏘️', '🏡', '🏠'];
let houseTab = 'paint';
function openHouse(tab){
  if(state !== 'play' && state !== 'card') return;
  const H = myHouse();
  if(!H){
    openCard('dim', `<h2>🏠 ${L('اختار بيتك', 'Pick your house', 'Evini seç')}</h2><p>${L('بيوت فاضية، اختار واحد وفوت فيه فوراً', 'Empty houses — pick one and move in right away', 'Boş evler — birini seç ve hemen taşın')}</p>
      <div class="tiles" style="--cols:5">${TOWN.HOUSES.map((h, i) => { const S = HS[i], tk = S.owner && S.owner !== 'me'; return tile(`data-h="${i}"`, HOUSE_E[h.st], tl(h.n) + ' ' + N(i + 1), tk ? '👤 ' + esc(nameOf(RM.get(S.owner))) : '✨ ' + L('فاضي', 'Free', 'Boş'), false, tk); }).join('')}</div>`, true);
    card.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { const i = +b.dataset.h; if(HS[i].owner && HS[i].owner !== 'me'){ SFX.nope(); return; } closeCard(); moveIn(i); });
    return;
  }
  houseTab = tab || houseTab;
  const TABS = [['paint', '✏️', L('اللون', 'Colour', 'Renk')], ['door', '🔒', L('الباب', 'Door', 'Kapı')], ['furn', '🛋️', L('أثاث', 'Furniture', 'Mobilya')], ['more', '🏠', L('البيت', 'House', 'Ev')]];
  let body = '';
  if(houseTab === 'paint') body = `<div class="row">${TOWN.PAINT.map((c, i) => `<button class="sw${SAVE.hs.c === i ? ' on' : ''}" data-c="${i}" style="--c:${c}" aria-label="${N(i + 1)}"></button>`).join('')}</div>`;
  else if(houseTab === 'door'){
    const others = [...RM.values()].filter(a => a.seen);
    body = `<div class="row"><button class="big-btn ${SAVE.hs.lk ? 'coral' : 'mint'}" id="bLock">${SAVE.hs.lk ? '🔒 ' + L('مسكّر', 'Locked', 'Kilitli') : '🔓 ' + L('مفتوح', 'Open', 'Açık')}</button></div>
      <h3>👫 ${L('مين بيقدر يفوت لما يكون مسكّر؟', 'Who can come in when it is locked?', 'Kilitliyken kim girebilir?')}</h3>
      <div class="chips">${others.length ? others.map(a => `<button class="chip${SAVE.hs.inv.includes(a.id) ? ' on' : ''}" data-id="${a.id}" dir="auto">${SAVE.hs.inv.includes(a.id) ? '✅ ' : ''}${esc(nameOf(a))}</button>`).join('') : `<p>${L('ما في حدا هون هلّق', 'Nobody else is here right now', 'Şu an burada başka kimse yok')}</p>`}</div>
      <p>🔔 ${L('أصحابك بيقدروا يدقّوا الجرس عالباب', 'Friends can ring the bell at your door', 'Arkadaşların kapında zili çalabilir')}</p>`;
  }
  else if(houseTab === 'furn') body = `<p>${L('فوت لجوّا بيتك ودوس على شي ليتحطّ قدّامك', 'Go inside your house and tap an item to place it in front of you', 'Evine gir ve bir eşyaya dokun, önüne konsun')} (${N(SAVE.hs.f.length)}/16)</p>
      <div class="tiles" style="--cols:6">${TOWN.FURN.map((F, k) => tile(`data-f="${k}"`, F.e, tl(F.n))).join('')}</div>
      <div class="row"><button class="ghost-btn" id="bUndo">↩️ ${L('شيل آخر شي', 'Remove last', 'Sonuncuyu kaldır')}</button><button class="ghost-btn" id="bClear">🗑️ ${L('شيل الكل', 'Remove all', 'Hepsini kaldır')}</button></div>`;
  else body = `<div class="row"><button class="big-btn mint" id="bHome">🏃 ${L('روح عالبيت', 'Go home', 'Eve git')}</button></div>
      <div class="row"><button class="ghost-btn" id="bSwitch">🔄 ${L('بدّل البيت', 'Switch house', 'Ev değiştir')}</button><button class="ghost-btn" id="bLeave">🚪 ${L('اترك البيت', 'Leave house', 'Evden ayrıl')}</button></div>`;
  openCard('dim', `<h2>${HOUSE_E[H.st]} ${tl(H.n)} ${N(H.i + 1)}</h2><div class="tabs">${TABS.map(([k, e, n]) => `<button class="tab${houseTab === k ? ' on' : ''}" data-t="${k}">${e} ${n}</button>`).join('')}</div><div class="ed-body">${body}</div>`, true);
  card.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { SFX.tap(); openHouse(b.dataset.t); });
  card.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { SAVE.hs.c = +b.dataset.c; houseChanged(); SFX.pop(); openHouse('paint'); });
  const bl = $('#bLock'); if(bl) bl.onclick = () => { SAVE.hs.lk = SAVE.hs.lk ? 0 : 1; SFX.lock(); houseChanged(); openHouse('door'); };
  card.querySelectorAll('.chip[data-id]').forEach(b => b.onclick = () => { const id = b.dataset.id, L0 = SAVE.hs.inv, j = L0.indexOf(id); if(j >= 0) L0.splice(j, 1); else if(L0.length < 12) L0.push(id); SFX.tap(); houseChanged(); openHouse('door'); });
  card.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { if(placeFurn(+b.dataset.f)) closeCard(); });
  const bu = $('#bUndo'); if(bu) bu.onclick = () => { SAVE.hs.f.pop(); houseChanged(); SFX.pop(); openHouse('furn'); };
  const bc = $('#bClear'); if(bc) bc.onclick = () => { SAVE.hs.f = []; houseChanged(); SFX.pop(); openHouse('furn'); };
  const bh = $('#bHome'); if(bh) bh.onclick = () => { closeCard(); goTo(H.inPt); };
  const bs = $('#bSwitch'); if(bs) bs.onclick = () => { leaveHouse(); openHouse(); };
  const bv = $('#bLeave'); if(bv) bv.onclick = () => { leaveHouse(); closeCard(); };
}
$('#btnHouse').onclick = () => { SFX.tap(); openHouse(); };

/* ---------- 🚗 vehicles ---------- */
const VORDER = [0, 9, 10, 11, 12, 13, 14, 1, 15, 5, 6, 2, 3, 4, 7, 8];
function openVehicles(){
  const vc = SAVE.vc, cOf = V => V.paint ? VH.VCOLS[vc >= 0 ? vc : V.dc] : null;
  openCard('dim', `<h2>🚗 ${L('اختار مركبة', 'Pick a vehicle', 'Bir araç seç')}</h2>
    <div class="row vcols"><span>✏️</span><button class="sw auto${vc < 0 ? ' on' : ''}" data-vc="-1" aria-label="${L('لونها الأصلي', 'Its own colour', 'Kendi rengi')}">✨</button>${VH.VCOLS.map((c, i) => `<button class="sw${vc === i ? ' on' : ''}" data-vc="${i}" style="--c:${c}" aria-label="${N(i + 1)}"></button>`).join('')}</div>
    <div class="tiles vgrid" style="--cols:6">${VORDER.map(k => { const V = VEH[k], c = cOf(V); return tile(`data-v="${k}"${c ? ` style="--vc:${c}"` : ''}`, V.e, tl(V.n), N(V.seats.length) + ' 🪑' + (V.water ? ' 🌊' : V.air ? ' ☁️' : ''), MV && MV.k === k); }).join('')}</div>
    <p class="note">${L('بتطلع جنبك عالطريق. القارب بالبحر والطيّارة بالمطار', 'It appears next to you on the road. The boat is at the sea, the plane at the airport', 'Yanında yolda çıkar. Tekne denizde, uçak havalimanında')}</p>
    ${MV ? `<div class="row"><button class="ghost-btn" id="bRm">🗑️ ${L('شيل مركبتي', 'Remove my vehicle', 'Aracımı kaldır')}</button></div>` : ''}`, true);
  card.querySelectorAll('[data-vc]').forEach(b => b.onclick = () => { SAVE.vc = +b.dataset.vc; persist(); SFX.tap(); if(MV && VEH[MV.k].paint && !MV.air){ const k = MV.k, drive = P.drive, keep = { x:MV.x, z:MV.z, h:MV.h }; scene.remove(MV.mesh); MV.mesh = VH.build(k, SAVE.vc); MV.ci = SAVE.vc; scene.add(MV.mesh); MV.mesh.position.set(keep.x, MV.y, keep.z); MV.mesh.rotation.set(0, keep.h, 0); P.drive = drive; mpDirty(); } openVehicles(); });
  card.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { closeCard(); spawnVehicle(+b.dataset.v); });
  const r = $('#bRm'); if(r) r.onclick = () => { removeVehicle(); closeCard(); };
}
$('#btnVeh').onclick = () => { SFX.tap(); openVehicles(); };

/* ---------- 🧸 toy box ---------- */
function openToys(){
  openCard('dim', `<h2>🧸 ${L('صندوق الألعاب', 'Toy box', 'Oyuncak kutusu')}</h2><p>${L('خود شي بإيدك. في أشيا بتقدر تعطيها لصاحبك 🎁', 'Hold something. Some things can be given to a friend 🎁', 'Eline bir şey al. Bazılarını arkadaşına verebilirsin 🎁')}</p>
    <div class="tiles" style="--cols:6">${TOY_IDS.map(i => tile(`data-i="${i}"`, ITEMS[i].e, tl(ITEMS[i].n), ITEMS[i].give ? '🎁' : '', P.item === i)).join('')}${tile('data-i="0"', '✋', L('إيدي فاضية', 'Empty hands', 'Boş eller'), '', !P.item)}</div>`, true);
  card.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { setMyItem(+b.dataset.i); SFX.pop(); closeCard(); });
}
$('#btnToys').onclick = () => { SFX.tap(); openToys(); };

/* ---------- 🎭 roles and titles ---------- */
function openRoles(){
  openCard('dim', `<h2>🎭 ${L('شو بدك تكون؟', 'Who do you want to be?', 'Ne olmak istersin?')}</h2>
    <div class="tiles" style="--cols:4">${ROLES.map((R0, i) => tile(`data-r="${i}"`, R0.e, tl(R0.n), tl(R0.tn), P.rl === i)).join('')}</div>
    <h3>🏷️ ${L('لقب فوق راسك', 'Title over your head', 'Başının üstünde unvan')}</h3>
    <div class="chips">${TITLES.map((T0, i) => (i !== P.ti && TITLES.findIndex(q => tl(q) === tl(T0)) < i) ? '' : `<button class="chip${P.ti === i ? ' on' : ''}" data-ti="${i}">${tl(T0)}</button>`).join('')}</div>`, true);
  card.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { setRole(+b.dataset.r); SFX.pop(); openRoles(); });
  card.querySelectorAll('[data-ti]').forEach(b => b.onclick = () => { P.ti = SAVE.ti = +b.dataset.ti; persist(); mpDirty(); SFX.tap(); openRoles(); });
}
function setRole(r){
  r = clamp(r | 0, 0, ROLES.length - 1); P.rl = SAVE.rl = r; persist();
  const it = ITEMS[P.item]; if(it && (it.id === 'hose' || it.id === 'scanner' || it.id === 'wand')) P.item = 0;
  if(ROLES[r].tool === 'hose') P.item = C.itemIdx('hose'); else if(ROLES[r].tool === 'scan') P.item = C.itemIdx('scanner'); else if(ROLES[r].tool === 'star') P.item = C.itemIdx('wand');
  buildMe(); burst(P.x, P.y + 1.2, P.z, 18, SPARK, 2, 1, 2, 2, .8); mpDirty();
}
$('#btnRoles').onclick = () => { SFX.tap(); openRoles(); };

/* ---------- 👕 avatar editor (with 3 saved outfits) ---------- */
const NM = {
  h:[['بلا', 'None', 'Yok'], ['قصير', 'Short', 'Kısa'], ['شوك', 'Spiky', 'Dikenli'], ['بوب', 'Bob', 'Kâkül'], ['طويل', 'Long', 'Uzun'], ['ذيل حصان', 'Ponytail', 'At kuyruğu'], ['كيرلي', 'Curly', 'Kıvırcık'], ['كعكة', 'Bun', 'Topuz'], ['حجاب', 'Headscarf', 'Başörtüsü']],
  s:[['تي شيرت', 'T-shirt', 'Tişört'], ['كم طويل', 'Long sleeve', 'Uzun kollu'], ['هودي', 'Hoodie', 'Kapüşonlu'], ['جاكيت', 'Jacket', 'Ceket'], ['فستان طويل', 'Long dress', 'Uzun elbise'], ['كنزة', 'Sweater', 'Kazak'],
    ['قميص رياضة', 'Jersey', 'Forma'], ['معطف', 'Long coat', 'Palto'], ['بدلة', 'Suit', 'Tulum giysi'], ['صدرية', 'Vest', 'Yelek'], ['جاكيت طبّاخ', 'Chef coat', 'Aşçı ceketi']],
  p:[['بنطلون', 'Trousers', 'Pantolon'], ['شورت للركبة', 'Knee shorts', 'Diz şortu'], ['تنورة طويلة', 'Long skirt', 'Uzun etek'], ['أفرهول', 'Overalls', 'Tulum'], ['بنطلون رياضة', 'Joggers', 'Eşofman'], ['جزمة طويلة', 'Boots', 'Çizme']],
  t:[['بلا', 'None', 'Yok'], ['كاب', 'Cap', 'Şapka'], ['طاقية', 'Beanie', 'Bere'], ['قبعة شمس', 'Sun hat', 'Güneş şapkası'], ['فيونكة', 'Bow', 'Fiyonk'], ['وردة', 'Flower', 'Çiçek'], ['تاج', 'Crown', 'Taç'], ['طوق', 'Headband', 'Taç bandı'],
    ['قبعة كاوبوي', 'Cowboy hat', 'Kovboy şapkası'], ['خوذة فضاء', 'Space helmet', 'Uzay kaskı'], ['قبعة طبّاخ', 'Chef hat', 'Aşçı şapkası'], ['كبّوت', 'Hood', 'Kapüşon'], ['سمّاعات', 'Headphones', 'Kulaklık'], ['بيريه', 'Beret', 'Bere (Fransız)'], ['فيزور', 'Visor', 'Siperlik']],
  a:[['بلا', 'None', 'Yok'], ['نضّارة', 'Glasses', 'Gözlük'], ['نضّارة شمس', 'Sunglasses', 'Güneş gözlüğü'], ['شنطة ضهر', 'Backpack', 'Sırt çantası'], ['لفحة', 'Scarf', 'Atkı'], ['بابيون', 'Bow tie', 'Papyon'], ['كاب طويل', 'Cape', 'Pelerin'],
    ['كرافيت', 'Tie', 'Kravat'], ['شنطة كتف', 'Shoulder bag', 'Omuz çantası'], ['شنطة هوا', 'Air pack', 'Hava çantası'], ['مريول', 'Apron', 'Önlük'], ['ميدالية', 'Medal', 'Madalya']],
  f:['🙂', '😊', '😃', '😐', '😄', '😮']
};
let avTab = 'b';
function beginEdit(){ editing = true; meKey = ''; buildMe(); cam.snap = true; }
function endEdit(){ editing = false; meKey = ''; buildMe(); cam.snap = true; cam.yaw = P.f + Math.PI; cam.lookT = 0; persist(); mpTrack(); }
function openAvatar(tab){
  if(!editing){ if(MV && P.drive) exitVehicle(true); if(P.ride) leaveRide(); standUp(); beginEdit(); }
  avTab = tab || avTab;
  const A = SAVE.av;
  const TABS = [['b', '✏️', L('اللون', 'Colour', 'Renk')], ['f', '🙂', L('الوجه', 'Face', 'Yüz')], ['h', '💇', L('الشعر', 'Hair', 'Saç')], ['s', '👕', L('البلوزة', 'Top', 'Üst')], ['p', '👖', L('تحت', 'Bottom', 'Alt')], ['t', '🧢', L('قبعة', 'Hat', 'Şapka')], ['a', '🎒', L('إكسسوار', 'Extras', 'Aksesuar')], ['slots', '💾', L('محفوظ', 'Saved', 'Kayıtlı')]];
  const sws = (field, pal) => `<div class="row">${pal.map((c, i) => `<button class="sw${A[field] === i ? ' on' : ''}" data-k="${field}" data-v="${i}" style="--c:${c}" aria-label="${N(i + 1)}"></button>`).join('')}</div>`;
  const chips = (field, names) => `<div class="chips">${names.map((n, i) => `<button class="chip${A[field] === i ? ' on' : ''}" data-k="${field}" data-v="${i}">${tl(n)}</button>`).join('')}</div>`;
  let body = '';
  if(avTab === 'b') body = sws('b', C.SKIN);
  else if(avTab === 'f') body = `<div class="chips">${NM.f.map((e, i) => `<button class="chip${A.f === i ? ' on' : ''}" data-k="f" data-v="${i}" style="font-size:26px">${e}</button>`).join('')}</div>`;
  else if(avTab === 'h') body = chips('h', NM.h) + (C.HAIR[A.h] === 'wrap' ? sws('sc', C.COLS) : sws('hc', C.HAIRC));
  else if(avTab === 's') body = chips('s', NM.s) + sws('c1', C.COLS);
  else if(avTab === 'p') body = chips('p', NM.p) + sws('c2', C.COLS);
  else if(avTab === 't') body = chips('t', NM.t) + sws('c3', C.COLS);
  else if(avTab === 'a') body = chips('a', NM.a) + (C.ACC[A.a] === 'scarf' ? sws('sc', C.COLS) : ['backpack', 'cape', 'satchel', 'apron'].includes(C.ACC[A.a]) ? sws('c3', C.COLS) : '');
  else body = `<div class="tiles" style="--cols:3">${[0, 1, 2].map(i => { const s = SAVE.slots[i]; return `<div class="tile" style="gap:6px"><i style="color:${s ? C.COLS[s.c1] : '#ccc'}">${s ? '👕' : '➕'}</i><b>${L('لبسة', 'Outfit', 'Kıyafet')} ${N(i + 1)}</b>
      <div class="row"><button class="chip" data-save="${i}">💾 ${L('احفظ', 'Save', 'Kaydet')}</button>${s ? `<button class="chip on" data-wear="${i}">✨ ${L('البس', 'Wear', 'Giy')}</button>` : ''}</div></div>`; }).join('')}</div>`;
  openCard('side', `<h2>👕 ${L('شخصيتي', 'My look', 'Görünüşüm')}</h2><div class="tabs">${TABS.map(([k, e, n]) => `<button class="tab${avTab === k ? ' on' : ''}" data-t="${k}">${e} ${n}</button>`).join('')}</div><div class="ed-body">${body}</div>
    <div class="row"><button class="big-btn mint" id="bDone">✅ ${L('خلصت', 'Done', 'Tamam')}</button></div>`);
  card.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { SFX.tap(); openAvatar(b.dataset.t); });
  card.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { SAVE.av[b.dataset.k] = +b.dataset.v; SAVE.av = C.normAv(SAVE.av); meKey = ''; buildMe(); SFX.pop(); openAvatar(); });
  card.querySelectorAll('[data-save]').forEach(b => b.onclick = () => { SAVE.slots[+b.dataset.save] = Object.assign({}, SAVE.av); persist(); SFX.ding(); openAvatar('slots'); });
  card.querySelectorAll('[data-wear]').forEach(b => b.onclick = () => { const s = SAVE.slots[+b.dataset.wear]; if(s){ SAVE.av = C.normAv(s); meKey = ''; buildMe(); SFX.pop(); } openAvatar('slots'); });
  $('#bDone').onclick = () => { SFX.tap(); closeCard(); };
}
$('#btnAv').onclick = () => { SFX.tap(); openAvatar(); };

/* ---------- 👗 ready-made outfits (whole looks; skin, face and hair stay) ---------- */
function openOutfits(){
  if(!editing){ if(MV && P.drive) exitVehicle(true); if(P.ride) leaveRide(); standUp(); beginEdit(); }
  const cur = C.outfitOf(SAVE.av);
  openCard('side', `<h2>👗 ${L('لبسات جاهزة', 'Outfits', 'Hazır kıyafetler')}</h2><div class="ed-body"><div class="tiles outfits" style="--cols:4">${C.OUTFITS.map((O, i) => tile(`data-o="${i}" style="--oc:${C.COLS[O.o.c1]};--oc2:${C.COLS[O.o.c2]}"`, O.e, tl(O.n), null, cur === i)).join('')}</div></div>
    <div class="row"><button class="ghost-btn" id="bMore">✏️ ${L('غيّر التفاصيل', 'Change details', 'Ayrıntıları değiştir')}</button><button class="big-btn mint" id="bDone">✅ ${L('خلصت', 'Done', 'Tamam')}</button></div>`);
  card.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { SAVE.av = C.wearOutfit(SAVE.av, +b.dataset.o); meKey = ''; buildMe(); SFX.pop(); const sc = card.querySelector('.ed-body').scrollTop; openOutfits(); const e2 = card.querySelector('.ed-body'); if(e2) e2.scrollTop = sc; });
  $('#bMore').onclick = () => { SFX.tap(); openAvatar('s'); };
  $('#bDone').onclick = () => { SFX.tap(); closeCard(); };
}
$('#btnOutfit').onclick = () => { SFX.tap(); openOutfits(); };

/* ---------- 🗺️ the big map (teleport to a place) ---------- */
function goTo(p){
  if(MV && P.drive) exitVehicle(true);
  if(P.ride) leaveRide();
  P.sit = null; P.emo = 0; P.slide = null;
  P.x = p.x; P.z = p.z; P.y = groundAt(p.x, p.z, .5, RAD); P.vx = P.vz = P.vy = 0; P.gr = true; P.f = p.f || 0;
  cam.yaw = P.f + Math.PI; cam.snap = true; cam.pAdj = 0;
  SFX.whoosh(); burst(P.x, 1, P.z, 16, SPARK, 2.4, 1, 3, 2.4, .8); mpDirty();
}
let mapIv = 0;
function openMap(){
  const places = TOWN.PLACES.slice(); const H = myHouse();
  if(H) places.unshift({ id:'home', e:'🏠', n:['بيتي', 'My house', 'Evim'], x:H.inPt.x, z:H.inPt.z, f:H.inPt.f });
  openCard('dim', `<h2>🗺️ ${L('خريطة البلدة', 'Town map', 'Kasaba haritası')}</h2><div class="map-cols"><div class="mapwrap"><canvas id="bigMap" width="600" height="600"></canvas></div>
    <div class="tiles">${places.map((p, i) => tile(`data-p="${i}"`, p.e, tl(p.n))).join('')}</div></div>`, true);
  const cv = $('#bigMap'), ctx = cv.getContext('2d');
  const draw = () => { if(!cv.isConnected){ clearInterval(mapIv); return; } ctx.drawImage(mapImg, 0, 0, 600, 600); drawDots(ctx, (x, z) => TOWN.toMap(600, x, z), 6); };
  draw(); clearInterval(mapIv); mapIv = setInterval(draw, 500);
  card.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const p = places[+b.dataset.p]; clearInterval(mapIv); closeCard(); goTo(p); });
}
$('#btnMap').onclick = () => { SFX.tap(); openMap(); };
$('#btnDay').onclick = () => { SAVE.night = SAVE.night ? 0 : 1; persist(); SFX.tap(); hudKey = ''; };
['btnHouse', 'btnVeh', 'btnToys', 'btnRoles', 'btnAv', 'btnOutfit', 'btnMap', 'btnDay', 'btnPause'].forEach(id => $('#' + id).addEventListener('pointerdown', e => e.stopPropagation()));

/* ---------- visiting places (a few Bobo Land coins, capped per day) ---------- */
const VNAME = id => { const p = TOWN.PLACES.find(q => q.id === id); return p ? p.e + ' ' + tl(p.n) : id; };
function visitText(){ if(SAVE.vis.d !== today()) return '🏛️ 0/' + N(TOWN.VISIT.length); return '🏛️ ' + N(SAVE.vis.l.length) + '/' + N(TOWN.VISIT.length); }
let visT = 0;
function checkVisit(dt){
  visT -= dt; if(visT > 0 || state !== 'play') return; visT = .5;
  const w = TOWN.whereAmI(P.x, P.z); if(!w) return;
  const id = w.k === 'b' ? w.b.id : w.k === 'park' ? 'park' : null; if(!id || !TOWN.VISIT.includes(id)) return;
  if(SAVE.vis.d !== today()) SAVE.vis = { d:today(), l:[] };
  if(SAVE.vis.l.includes(id)) return;
  SAVE.vis.l.push(id);
  let c = worldCoins(2, L('لبلدة بوبو', 'for Bobo Town', 'Bobo Kasabası için'));
  let msg = VNAME(id) + ' ✓';
  if(SAVE.vis.l.length >= TOWN.VISIT.length){ c += worldCoins(8, L('لبلدة بوبو', 'for Bobo Town', 'Bobo Kasabası için')); msg = '✨ ' + L('زرت كل البلدة!', 'You visited the whole town!', 'Bütün kasabayı gezdin!'); SFX.sparkle(); burst(P.x, 2, P.z, 30, SPARK, 4, 1.2, 5, 4, 1.3); }
  else SFX.ding();
  if(c) msg += ' +' + N(c) + ' 🪙';
  popText(msg); persist(); hudKey = '';
}

/* ======================================================================
   Main loop
   ====================================================================== */
let last = performance.now(), fpsT = 0, fpsN = 0, lowT = 0, frozen = false, lastFps = 0, nightK = SAVE.night, clockT = 0;
function applyNight(){
  const k = nightK;
  skyU.top.value.copy(DAY.top).lerp(NIGHT.top, k); skyU.hor.value.copy(DAY.hor).lerp(NIGHT.hor, k); scene.fog.color.copy(DAY.fog).lerp(NIGHT.fog, k);
  hemi.intensity = lerp(DAY.hemi, NIGHT.hemi, k); sun.intensity = lerp(DAY.sun, NIGHT.sun, k);
  stars.visible = k > .05; stars.material.opacity = k;
  TOWN.setNight(k);
}
applyNight();
function frame(now){
  requestAnimationFrame(frame);
  if(frozen) return;
  const rdt = Math.min(.5, Math.max(0, (now - last) / 1000)); const dt = Math.min(.05, rdt); last = now;
  clockT += dt; const t = clockT;
  const world = state === 'play' || state === 'card' || state === 'pause';
  if(world){ stepMe(dt); checkVisit(dt); }
  P.toolT = Math.max(0, P.toolT - dt);
  if(P.emo === 6 && world){ P.emoT += dt; if(P.emoT > .23){ P.emoT = 0; SFX.clap(); } }
  // me
  me.visible = world;
  if(world){
    me.position.set(P.x, P.y, P.z); me.rotation.set(0, P.f, 0);
    C.pose(me, { t, a:editing ? 0 : myAnim(), m:clamp(Math.hypot(P.vx, P.vz) / RUNSP, 0, 1) });
    if(P.ballT > 0 && me.userData.itemObj){ P.ballT = Math.max(0, P.ballT - dt * 1.4); me.userData.itemObj.position.y = Math.sin((1 - P.ballT) * Math.PI) * 1.2; }
    myBlob.visible = !P.drive && !P.ride && !P.sit; if(myBlob.visible){ const g = groundAt(P.x, P.z, P.y + .05, RAD); myBlob.position.set(P.x, g + .03, P.z); const bs = clamp(1 - (P.y - g) * .2, .4, 1); myBlob.scale.set(bs, 1, bs); }
  } else myBlob.visible = false;
  if(MV){ MV.mesh.visible = world; VH.setLights(MV.mesh, MV.sir, nightK > .5, t); if(!P.drive){ MV.mesh.position.set(MV.x, MV.y, MV.z); } }
  // flashlight
  const tOn = torchOn && world && ITEMS[P.item] && ITEMS[P.item].id === 'torch';
  torch.intensity = tOn ? 40 + nightK * 60 : 0;
  if(tOn){ torch.position.set(P.x + Math.sin(P.f) * .4, P.y + 1.2, P.z + Math.cos(P.f) * .4); torch.target.position.set(P.x + Math.sin(P.f) * 8, P.y, P.z + Math.cos(P.f) * 8); }
  stepNpcs(dt);
  mpFrame(dt); stepRemotes(dt);
  // locked doors: solid for me unless invited (and never when I'm already inside)
  TOWN.HOUSES.forEach((H, i) => { H.doorSolid = !canEnter(i) && !TOWN.inRect(H, P.x, P.z); });
  // day / night
  const nt = SAVE.night ? 1 : 0; if(Math.abs(nightK - nt) > .001){ nightK += clamp(nt - nightK, -dt * .7, dt * .7); applyNight(); }
  updateCamera(dt);
  TOWN.update(P.x, P.y, P.z, camera.position.x, camera.position.z, t);
  updateParts(dt); stepFly(dt); stepBubbles(dt);
  sun.position.set(P.x + 30, 50, P.z + 18); sun.target.position.set(P.x, 0, P.z);
  sky.position.copy(camera.position); stars.position.copy(camera.position);
  if(state === 'play') hudFrame(dt);
  drawMini(dt);
  placeLabels();
  renderer.render(scene, camera);
  fpsT += rdt; fpsN++;
  if(fpsT > 2){ const fps = fpsN / fpsT; lastFps = fps; fpsT = 0; fpsN = 0; if(fps < 40 && state === 'play' && quality > 0 && QS.get('q') == null){ lowT++; if(lowT >= 2){ quality--; lowT = 0; applyQuality(); } } else lowT = 0; }
}
function startTown(){
  hideOverlay(); state = 'play'; setPlayUI(true); hudKey = ''; cam.snap = true; cam.yaw = P.f + Math.PI;
  if(MP.screen === 'off' || (MP.pub && !mpActive() && !MP.joining)){ MP.screen = 'off'; pubJoin(1); }
  try{ if(window.World && World.track) World.track('play', 'town'); }catch(e){}
  if(!SAVE.seenHelp){ SAVE.seenHelp = 1; persist(); toast('🏠 ' + L('اختار بيت من زر البيت، وسوق من زر السيارة!', 'Pick a house with the house button and drive with the car button!', 'Ev düğmesiyle ev seç, araba düğmesiyle araç sür!'), 4200); }
}

/* ======================================================================
   Online: public shards + private rooms. 'pos' ~10×/s while moving (position, pose, vehicle, role, title, held item,
   the seat I ride in); presence meta = friend code + outfit + my house. 'fx' (tool / item effects, horn), 'give', 'bell', 'hi'.
   Names never travel: only the friend code (presence 'fc'). Everything received is validated and clamped.
   ====================================================================== */
const MP_URL = 'https://vgpwtrzplggvlsuvqsas.supabase.co', MP_KEY = 'sb_publishable_D9thEhZlZnfn0t06j8h1Rw_H-LVF786';
const MP_EVENTS = ['pos', 'hi', 'fx', 'give', 'bell'];
const MP_MAX = 6;
const topicOf = code => 'bobo-town-' + code;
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
  pub:false, sentAt:0, shard:0, status:'off', joining:0, back:0, reT:0, sig:'', wasMoving:false, away:false, joinToastT:0, lx:0, ly:0, lz:0 };
window.__boboRoom = () => (MP.t && MP.meta && MP.code && !MP.pub) ? MP.code : null;
let ME = null;
const mpActive = () => !!(MP.t && MP.meta);
const mpNewId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const mpSort = (a, b) => ((a.o || 0) - (b.o || 0)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const okId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v);
const numIn = (v, a, b, d = 0) => { v = +v; return isFinite(v) ? clamp(v, a, b) : d; };
const intIn = (v, a, b, d = 0) => { v = +v; return isFinite(v) ? clamp(Math.floor(v), a, b) : d; };
const r2 = v => Math.round(v * 100) / 100;
function okHS(hs){
  if(!hs || typeof hs !== 'object') return null;
  const h = intIn(hs.h, -1, TOWN.HOUSES.length - 1, -1); if(h < 0) return null;
  return { h, c:intIn(hs.c, 0, TOWN.PAINT.length - 1), lk:hs.lk ? 1 : 0, f:okFurnList(h, hs.f), inv:Array.isArray(hs.inv) ? hs.inv.filter(okId).slice(0, 12) : [] };
}
function mpDirty(){ MP.sig = ''; }

/* «أصحابي»: tell friends which room I'm in (every call is guarded). */
const FR_GAME = 'town';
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
  MP.t = null; MP.meta = null; MP.list = []; MP.players = []; MP.hostId = null; MP.synced = false;
  for(const id of [...RM.keys()]) dropRemote(id);
  if(P.ride) leaveRide();
  recomputeHouses();
}
function myMeta(){ const h = SAVE.hs; return { fc:BoboRT.fc(), av:Object.assign({}, SAVE.av), hs:h.h >= 0 ? { h:h.h, c:h.c, lk:h.lk, f:h.f.map(x => x.slice()), inv:h.inv.slice() } : null }; }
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
  if(MP.synced) await new Promise(r => setTimeout(r, how === 'join' ? 900 : 300));
  if(!live()) throw new Error('cancelled');
  const others = MP.list.filter(p => p.id !== MP.id);
  if(how === 'create' && others.length){ mpClose(); return 'busy'; }
  if(how === 'join' && !others.length){ mpClose(); return 'nobody'; }
  if(others.length >= MP_MAX){ mpClose(); return 'full'; }
  MP.meta = Object.assign(myMeta(), { o:others.reduce((m, p) => Math.max(m, +p.o || 0), 0) + 1, ph:'play' });
  t.track(MP.meta);
  MP.hostId = how === 'create' ? MP.id : others.slice().sort(mpSort)[0].id;
  mpPresence(MP.list);
  frRoom(code);
  return 'ok';
}
function mpHandlers(t, live){
  return {
    presence:list => { if(live()) mpPresence(list); },
    msg:(ev, p) => { if(live() && p && typeof p === 'object' && okId(p.id) && p.id !== MP.id) mpMsg(ev, p); },
    status:s => { if(!live()) return; if(s === 'up'){ mpTrack(); MP.sig = ''; mpSend('hi', {}); } hudKey = ''; }
  };
}
/* the public town: join the first shard `bobo-town-pub-<n>` with room (< CAP kids) */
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
  list = (list || []).filter(p => p && p.ph !== 'probe' && okId(p.id));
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
  recomputeHouses();
  const joined = MP.players.filter(p => p.id !== MP.id && !before.includes(p.id));
  const now = performance.now();
  if(joined.length && before.length && state === 'play' && now - MP.joinToastT > 4000){
    MP.joinToastT = now; SFX.hi();
    toast('👋 ' + joined.slice(0, 3).map(p => nameOf(RM.get(p.id))).join('، ') + ' ' + L('إجا عالبلدة!', 'came to town!', 'kasabaya geldi!'), 2600);
  }
  MP.sig = ''; MP.sentAt = 0;
  if(MP.screen === 'lobby') mpLobbyDraw();
  hudKey = '';
}
const rate = (a, k, ms) => { const now = performance.now(); if(now - (a[k] || 0) < ms) return false; a[k] = now; return true; };
function mpMsg(ev, p){
  if(ev === 'pos'){ onPos(p); return; }
  if(ev === 'hi'){ MP.sig = ''; MP.sentAt = 0; return; }
  const a = RM.get(p.id); if(!a || !a.seen) return;
  if(ev === 'fx'){
    if(!rate(a, 'fxT', 220)) return;
    if(p.k === 'horn'){ if(a.d < 45) SFX.horn(); return; }
    if(!a.vis || a.d > 60) return;
    if(p.k === 'tool'){
      const r = intIn(p.r, 0, ROLES.length - 1);
      let tg = null;
      if(p.tg === MP.id) tg = { kind:'me', x:P.x, y:P.y, z:P.z };
      else if(okId(p.tg) && RM.get(p.tg)){ const b = RM.get(p.tg); tg = { kind:'rm', x:b.x, y:b.y, z:b.z }; }
      toolFx(ROLES[r].tool, a.x, a.y, a.z, a.f, tg, false);
      a.toolT = .6;
    } else if(p.k === 'item'){
      const it = ITEMS[intIn(p.r, 0, ITEMS.length - 1)]; if(!it) return;
      const hx = a.x + Math.sin(a.f) * .5, hz = a.z + Math.cos(a.f) * .5;
      if(it.id === 'balloon') launch('balloon', hx, a.y + 2.2, hz, a.f);
      else if(it.id === 'ball') a.ballT = 1;
      else if(it.id === 'camera') bubbleAt(a.x, a.y + 2.4, a.z, '📸');
      else if(it.id === 'phone') bubbleAt(a.x, a.y + 2.4, a.z, '📱');
      else if(it.id === 'book') bubbleAt(a.x, a.y + 2.4, a.z, '📖');
      else if(it.id === 'teddy') burst(hx, a.y + 1.2, hz, 12, HEART, 1.5, 1, -1, 1, 1);
      else if(it.eat) bubbleAt(a.x, a.y + 2.4, a.z, '😋');
    }
    return;
  }
  if(ev === 'give'){
    if(p.to !== MP.id || !rate(a, 'giveT', 800)) return;
    const it = intIn(p.it, 0, ITEMS.length - 1); if(!ITEMS[it] || !ITEMS[it].give) return;
    if(MV && P.drive) return;
    setMyItem(it); SFX.give(); burst(P.x, P.y + 1.8, P.z, 14, HEART, 1.5, 1, -1, 1.2, 1);
    toast('🎁 ' + nameOf(a) + ' ' + L('عطاك', 'gave you', 'sana verdi:') + ' ' + ITEMS[it].e, 2600);
    return;
  }
  if(ev === 'bell'){
    if(p.to !== MP.id || SAVE.hs.h < 0 || intIn(p.h, -1, 99, -1) !== SAVE.hs.h || !rate(a, 'bellT', 2500)) return;
    SFX.bell(); toast('🔔 ' + nameOf(a) + ' ' + L('عم يدق عباب بيتك!', 'is ringing your doorbell!', 'kapı zilini çalıyor!'), 3000);
  }
}
/* my position: ~10×/s while moving, at once when something changes, a keep-alive every ~3 s; 'away' = on the title screen */
const POS_HZ = 10;
function mySig(){ return [myAnim(), P.rl, P.ti, P.item, MV ? MV.k + ':' + MV.ci : -1, MV ? (P.drive ? 1 : 0) + ':' + MV.sir + ':' + MV.air : '', P.ride ? P.ride.id + ':' + P.ride.st : ''].join('|'); }
function mpFrame(dt){
  if(!mpActive()) return;
  MP.fcT = (MP.fcT || 0) - dt;
  if(MP.meta && !MP.meta.fc && MP.fcT <= 0){
    MP.fcT = 2; const c = BoboRT.fc();
    if(c){ MP.meta.fc = c; MP.t.track(MP.meta); }
    else if(!MP.fcAsked && window.Friends && Friends.has && Friends.has()){ MP.fcAsked = true; try{ const q = Friends.me(); if(q && q.catch) q.catch(() => {}); }catch(e){} }
  }
  const now = performance.now(), since = now - (MP.sentAt || 0);
  const inTown = state === 'play' || state === 'card' || state === 'pause';
  if(!inTown){
    if(!MP.away || since > 3000){ MP.away = true; MP.sentAt = now; MP.sig = 'away'; mpSend('pos', { away:1 }); }
    return;
  }
  const vx = MV ? MV.x : 0, vz = MV ? MV.z : 0;
  const moved = Math.abs(P.x - MP.lx) + Math.abs(P.z - MP.lz) + Math.abs(P.y - MP.ly) + Math.abs(vx - (MP.lvx || 0)) + Math.abs(vz - (MP.lvz || 0)) > .03;
  const moving = moved || !P.gr || Math.hypot(P.vx, P.vz) > .05 || (MV && Math.abs(MV.v) > .05) || !!P.sit || !!P.emo;
  const sig = mySig();
  const due = sig !== MP.sig || MP.away || (moving ? since >= 1000 / POS_HZ : (MP.wasMoving || since > 3000));
  MP.wasMoving = moving;
  if(!due) return;
  MP.sig = sig; MP.away = false; MP.sentAt = now; MP.lx = P.x; MP.lz = P.z; MP.ly = P.y; MP.lvx = vx; MP.lvz = vz;
  const m = { x:r2(P.x), y:r2(P.y), z:r2(P.z), f:r2(P.f), a:myAnim(), m:r2(clamp(Math.hypot(P.vx, P.vz) / RUNSP, 0, 1)), rl:P.rl, ti:P.ti, it:P.item, vk:MV ? MV.k : -1 };
  if(MV) Object.assign(m, { vc:MV.ci, vx:r2(MV.x), vy:r2(MV.y), vz:r2(MV.z), vh:r2(MV.h), vd:P.drive ? 1 : 0, vs:MV.sir ? 1 : 0, va:MV.air ? 1 : 0 });
  if(P.ride){ m.rd = P.ride.id; m.st = P.ride.st; }
  mpSend('pos', m);
}
function coStop(){ MP.tok++; mpClose(); MP.pub = false; MP.joining = 0; clearTimeout(MP.reT); MP.reT = 0; MP.screen = 'off'; }

/* ---------- the other kids ---------- */
const RM = new Map();
function labelEl(){ const d = document.createElement('div'); d.className = 'nm'; d.hidden = true; d.dir = 'auto'; const s = document.createElement('span'), t = document.createElement('small'); d.appendChild(s); d.appendChild(t); labelsEl.appendChild(d); return d; }
function dropRemote(id){ const a = RM.get(id); if(!a) return; if(a.ch){ scene.remove(a.ch); C.dispose(a.ch); } if(a.vmesh) scene.remove(a.vmesh); if(a.blob) scene.remove(a.blob); a.lbl.remove(); RM.delete(id); }
/* the name over a head: only the server's name for the kid's friend code; otherwise «neighbour <number>» */
function nameOf(a){
  if(!a) return L('جار', 'Neighbour', 'Komşu');
  const n = BoboRT.who(a.id, '');
  if(n) return n;
  return L('جار', 'Neighbour', 'Komşu') + ' ' + N((a.c | 0) + 1);
}
function remoteSync(list){
  const here = new Set();
  for(const p of list){
    if(p.id === MP.id) continue;
    here.add(p.id);
    let a = RM.get(p.id);
    if(!a){ a = { id:p.id, buf:[], seen:false, away:false, t:Math.random() * 5, x:0, y:0, z:0, f:0, m:0, a:0, rl:0, ti:0, it:0, c:0, vis:false, d:999, ch:null, chKey:'', lbl:labelEl(), vk:-1, vc:-1, veh:null, vmesh:null, drv:0, sir:0, rd:'', st:0, toolT:0, ballT:0 }; RM.set(p.id, a); }
    a.c = intIn(p.c, 0, 99);
    a.av = C.normAv(p.av);
  }
  for(const id of [...RM.keys()]) if(!here.has(id)) dropRemote(id);
  if(P.ride && !RM.has(P.ride.id)) leaveRide();
}
function onPos(p){
  const a = RM.get(p.id); if(!a) return;
  if(p.away){ a.away = true; a.buf.length = 0; return; }
  const now = performance.now();
  const W = TOWN.WORLD + 8;
  const vk = intIn(p.vk, -1, VEH.length - 1, -1), vc = vk >= 0 && VEH[vk].paint ? intIn(p.vc, -1, VH.VCOLS.length - 1, -1) : -1;
  const e = { t:now, x:numIn(p.x, -W, W), y:numIn(p.y, -2, 60), z:numIn(p.z, -W, W), f:numIn(p.f, -1e3, 1e3), m:numIn(p.m, 0, 1) };
  if(vk >= 0){ e.vx = numIn(p.vx, -W, W); e.vy = numIn(p.vy, -1, 60); e.vz = numIn(p.vz, -W, W); e.vh = numIn(p.vh, -1e3, 1e3); }
  a.buf.push(e); if(a.buf.length > 12) a.buf.shift();
  if(!a.seen || a.away){ Object.assign(a, { x:e.x, y:e.y, z:e.z, f:e.f }); if(vk >= 0) a.veh = { k:vk, x:e.vx, y:e.vy, z:e.vz, h:e.vh, air:0 }; }
  a.seen = true; a.away = false;
  a.a = intIn(p.a, 0, 11); a.rl = intIn(p.rl, 0, ROLES.length - 1); a.ti = intIn(p.ti, 0, TITLES.length - 1); a.it = intIn(p.it, 0, ITEMS.length - 1);
  if(vk !== a.vk || vc !== a.vc){ if(a.vmesh){ scene.remove(a.vmesh); if(a.vmesh.userData.lights) a.vmesh.userData.lights.material.dispose(); a.vmesh = null; } a.vk = vk; a.vc = vc; a.veh = vk >= 0 ? { k:vk, x:e.vx, y:e.vy, z:e.vz, h:e.vh, air:0 } : null; }
  a.drv = p.vd === 1 ? 1 : 0; a.sir = p.vs === 1 ? 1 : 0; if(a.veh) a.veh.air = p.va === 1 ? 1 : 0;
  const rd = okId(p.rd) && (p.rd === MP.id || RM.has(p.rd)) ? p.rd : '';
  a.rd = rd; a.st = rd ? intIn(p.st, 1, 12, 1) : 0;
  // my passenger left my vehicle / a driver drove off with me: nothing to do here (seat follows)
}
const INTERP = 200, FULL_MAX = 14, LABEL_MAX = 8, LABEL_DIST = 32, SEE_DIST = 90;
function stepRemotes(dt){
  const now = performance.now(), rt = now - INTERP, inTown = state === 'play' || state === 'card' || state === 'pause';
  for(const a of RM.values()){
    a.t += dt; a.toolT = Math.max(0, a.toolT - dt);
    if(a.buf.length){
      let i = a.buf.length - 1; while(i > 0 && a.buf[i - 1].t > rt) i--;
      const q = a.buf[i], pr = i > 0 ? a.buf[i - 1] : null; let s = q, k2 = 1;
      if(pr && q.t > rt){ k2 = clamp((rt - pr.t) / Math.max(1, q.t - pr.t), 0, 1); s = { x:lerp(pr.x, q.x, k2), y:lerp(pr.y, q.y, k2), z:lerp(pr.z, q.z, k2), m:lerp(pr.m, q.m, k2), f:pr.f + angDiff(q.f, pr.f) * k2 }; }
      else if(now - q.t > 900) s = { x:q.x, y:q.y, z:q.z, f:q.f, m:0 };
      const k = 1 - Math.exp(-16 * dt);
      if(Math.hypot(s.x - a.x, s.y - a.y, s.z - a.z) > 10){ a.x = s.x; a.y = s.y; a.z = s.z; }
      a.x = lerp(a.x, s.x, k); a.y = lerp(a.y, s.y, k); a.z = lerp(a.z, s.z, k); a.f += angDiff(s.f, a.f) * k; a.m = lerp(a.m, s.m, k);
      if(a.veh && q.vx != null){
        let vx = q.vx, vy = q.vy, vz = q.vz, vh = q.vh;
        if(pr && pr.vx != null && q.t > rt){ vx = lerp(pr.vx, q.vx, k2); vy = lerp(pr.vy, q.vy, k2); vz = lerp(pr.vz, q.vz, k2); vh = pr.vh + angDiff(q.vh, pr.vh) * k2; }
        if(Math.hypot(vx - a.veh.x, vz - a.veh.z) > 12){ a.veh.x = vx; a.veh.z = vz; }
        a.veh.x = lerp(a.veh.x, vx, k); a.veh.y = lerp(a.veh.y, vy, k); a.veh.z = lerp(a.veh.z, vz, k); a.veh.h += angDiff(vh, a.veh.h) * k;
      }
    }
    // riding: sit in the driver's seat transform (mine or another kid's)
    if(a.rd){
      const ov = a.rd === MP.id ? MV : (RM.get(a.rd) || {}).veh;
      if(ov && VEH[ov.k] && a.st < VEH[ov.k].seats.length){ const t = seatTf(ov, a.st); a.x = t.x; a.y = t.y; a.z = t.z; a.f = t.h; }
    }
    if(a.drv && a.veh){ const t = seatTf(a.veh, 0); a.x = t.x; a.y = t.y; a.z = t.z; a.f = a.veh.h; }
    a.vis = a.seen && !a.away && inTown;
    a.d = Math.hypot(a.x - P.x, a.z - P.z);
  }
  const near = [...RM.values()].filter(a => a.vis && a.d < SEE_DIST).sort((p, q) => p.d - q.d);
  const full = new Set(near.slice(0, FULL_MAX)), named = new Set(near.slice(0, LABEL_MAX).filter(a => a.d < LABEL_DIST));
  for(const a of RM.values()){
    a.named = named.has(a);
    const show = full.has(a); a.drawn = show;
    const key = JSON.stringify(a.av) + '|' + a.rl;
    if(show && (!a.ch || a.chKey !== key)){ if(a.ch){ scene.remove(a.ch); C.dispose(a.ch); } a.ch = C.build(a.av, a.rl); a.chKey = key; scene.add(a.ch); a.blob = a.blob || new THREE.Mesh(blobGeo, blobMat); a.blob.renderOrder = 6; scene.add(a.blob); }
    // vehicle
    const vShow = a.vis && a.veh && a.d < SEE_DIST + 20;
    if(vShow && !a.vmesh){ a.vmesh = VH.build(a.veh.k, a.vc); a.vmesh.userData.body.castShadow = false; scene.add(a.vmesh); }
    if(a.vmesh){ a.vmesh.visible = !!vShow; if(vShow){ a.vmesh.position.set(a.veh.x, a.veh.y, a.veh.z); a.vmesh.rotation.set(0, a.veh.h, 0); VH.setLights(a.vmesh, a.sir, nightK > .5, a.t); if(a.vmesh.userData.prop) a.vmesh.userData.prop.rotation.z += dt * 12; } }
    if(!a.ch) continue;
    a.ch.visible = show; if(a.blob) a.blob.visible = show && !a.rd && !a.drv && a.y < .6;
    if(!show) continue;
    if(a.ch.userData.item !== a.it) C.setItem(a.ch, a.it);
    a.ch.position.set(a.x, a.y, a.z); a.ch.rotation.set(0, a.f, 0);
    C.pose(a.ch, { t:a.t, a:a.toolT > 0 ? 11 : a.a, m:a.m });
    if(a.ballT > 0 && a.ch.userData.itemObj){ a.ballT = Math.max(0, a.ballT - dt * 1.4); a.ch.userData.itemObj.position.y = Math.sin((1 - a.ballT) * Math.PI) * 1.2; }
    if(a.blob && a.blob.visible){ a.blob.position.set(a.x, .04, a.z); }
    if(a.a === 6 && a.d < 20){ a.clapT = (a.clapT || 0) + dt; if(a.clapT > .3){ a.clapT = 0; SFX.clap(); } }
  }
}
function placeRemoteLabels(){
  const play = state === 'play' || state === 'card' || state === 'pause';
  for(const a of RM.values()){
    const on = play && a.drawn && a.named;
    if(on){ const n = nameOf(a), t = a.ti ? tl(TITLES[a.ti]) : ''; if(a.lbl.firstChild.textContent !== n) a.lbl.firstChild.textContent = n; if(a.lbl.lastChild.textContent !== t) a.lbl.lastChild.textContent = t; }
    project(a.lbl, a.x, a.y + 2.5, a.z, on);
  }
}
function kidsHere(){ return 1 + [...RM.values()].filter(a => a.seen && !a.away).length; }
function modeText(){
  if(MP.pub){
    if(mpActive()){ const n = kidsHere(); return '🌍 ' + N(n) + ' ' + (n === 1 ? L('ولد بالبلدة', 'kid in town', 'çocuk kasabada') : L('أولاد بالبلدة', 'kids in town', 'çocuk kasabada')); }
    return MP.status === 'connecting' ? '🌍 ⏳' : '📡 ' + L('بتلعب لحالك', 'Playing alone', 'Tek başına');
  }
  if(mpActive() && MP.code) return '👫 ' + L('غرفة', 'Room', 'Oda') + ' ' + MP.code + ' · ' + N(kidsHere());
  return '📡 ' + L('بتلعب لحالك', 'Playing alone', 'Tek başına');
}

/* ---------- friend rooms: menu, lobby, keypad ---------- */
function mpCard(wide){ state = 'mp'; setPlayUI(false); showOverlay('dim'); card.className = 'card' + (wide ? ' wide' : ''); }
function mpMenu(){
  MP.tok++; mpClose(); MP.pub = false; clearTimeout(MP.reT); MP.reT = 0; MP.joining = 0; MP.screen = 'menu'; mpCard(false);
  card.innerHTML = `<h2>👫 ${L('العب مع أصحابك', 'Play with friends', 'Arkadaşlarla oyna')}</h2>
    <p>🏡 ${L('لحتى 6 أصحاب سوا بنفس البلدة!', 'Up to 6 friends together in the same town!', '6 arkadaşa kadar aynı kasabada!')}</p>
    <div class="row"><button class="big-btn" id="bCreate">🏠 ${L('اعمل غرفة', 'Create room', 'Oda kur')}</button>
    <button class="big-btn mint" id="bJoin">🔢 ${L('فوت على غرفة', 'Join room', 'Odaya katıl')}</button></div>
    <div class="row"><button class="ghost-btn" id="bBack">↩️ ${L('رجوع', 'Back', 'Geri')}</button></div>`;
  $('#bCreate').onclick = () => { SFX.tap(); mpCreate(); };
  $('#bJoin').onclick = () => { SFX.tap(); mpKeypad(''); };
  $('#bBack').onclick = () => { SFX.tap(); MP.screen = 'off'; showTitle(); };
}
function mpBack(){ if(MP.screen === 'menu'){ MP.screen = 'off'; showTitle(); } else if(MP.screen === 'lobby'){ coStop(); mpMenu(); } else mpMenu(); }
function mpConnecting(){
  MP.screen = 'connecting'; mpCard(false);
  card.innerHTML = `<div style="font-size:60px"><span class="spin">⏳</span></div><h2>${L('عم نتصل…', 'Connecting…', 'Bağlanıyor…')}</h2>
    <button class="ghost-btn" id="bCancel">↩️ ${L('رجوع', 'Back', 'Geri')}</button>`;
  $('#bCancel').onclick = () => { SFX.tap(); mpMenu(); };
}
function mpError(retry){
  MP.screen = 'error'; mpCard(false);
  card.innerHTML = `<div style="font-size:60px">📡</div><h2>${L('ما في إنترنت؟ جرّب كمان مرة', 'No internet? Try again', 'İnternet yok mu? Tekrar dene')}</h2>
    <div class="row"><button class="big-btn" id="bRetry">🔄 ${L('جرّب كمان مرة', 'Try again', 'Tekrar dene')}</button><button class="ghost-btn" id="bBack">↩️ ${L('رجوع', 'Back', 'Geri')}</button></div>`;
  $('#bRetry').onclick = () => { SFX.tap(); retry(); };
  $('#bBack').onclick = () => { SFX.tap(); mpMenu(); };
}
function mpLobby(){ if(!mpActive()){ mpMenu(); return; } MP.screen = 'lobby'; mpCard(true); mpLobbyDraw(); }
function mpLobbyDraw(){
  if(MP.screen !== 'lobby' || state !== 'mp') return;
  const pl = MP.players, code = [...(MP.code || '')].map(N).join('');
  const slots = [0, 1, 2, 3, 4, 5].map(i => { const p = pl[i]; if(!p) return `<div class="pslot empty">⏳ ${L('استنّى…', 'Waiting…', 'Bekle…')}</div>`;
    const mine = p.id === MP.id;
    return `<div class="pslot"><span dir="auto">${mine ? '🙂 ' + L('إنت', 'You', 'Sen') : ('👫 ' + BoboRT.whoH(p.id, L('صاحب', 'Friend', 'Arkadaş'))).trim()}${p.id === MP.hostId ? ' 👑' : ''}</span></div>`; }).join('');
  card.innerHTML = `<h2>🏡 ${L('غرفة رقم', 'Room number', 'Oda numarası')} <bdi dir="ltr">${code}</bdi></h2>
    <div class="pslots">${slots}</div>
    <p>${L('قلّ لأصحابك رقم الغرفة 👆', 'Tell your friends the room number 👆', 'Arkadaşlarına oda numarasını söyle 👆')}</p>
    <div class="row"><button class="big-btn mint" id="bGo">▶️ ${L('يلّا عالبلدة', 'Go to town', 'Kasabaya git')}</button><button class="ghost-btn" id="bLeave">🚪 ${L('اطلع', 'Leave', 'Çık')}</button></div>`;
  $('#bGo').onclick = () => { AU.ac(); SFX.tap(); MP.screen = 'in'; startTown(); mpSend('hi', {}); };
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
    const keepTrying = until || performance.now() + 7000;   // the room's presence can arrive a moment after ours
    while(r === 'nobody' && performance.now() < keepTrying){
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
document.addEventListener('visibilitychange', () => { if(document.hidden){ persist(true); if(state === 'play') showPause(); } });

/* ======================================================================
   Test hooks (used by the automated tests only)
   ====================================================================== */
window.__town = {
  get state(){ return state; }, get mpScreen(){ return MP.screen; },
  get P(){ return { x:r2(P.x), y:r2(P.y), z:r2(P.z), f:r2(P.f), gr:P.gr, a:myAnim(), sit:P.sit ? P.sit.k : null, rl:P.rl, ti:P.ti, item:P.item, drive:!!(MV && P.drive), ride:P.ride ? Object.assign({}, P.ride) : null, emo:P.emo }; },
  get veh(){ return MV ? { k:MV.k, ci:MV.ci, id:VEH[MV.k].id, x:r2(MV.x), y:r2(MV.y), z:r2(MV.z), h:r2(MV.h), v:r2(MV.v), air:MV.air, alt:r2(MV.alt || 0), sir:MV.sir } : null; },
  get act(){ const a = computeAct(); return a ? a.e + ' ' + a.t : null; },
  get houses(){ return HS.map((S, i) => ({ i, owner:S.owner, c:S.c, lk:S.lk, f:S.f.length, inv:S.inv.slice(), door:TOWN.HOUSES[i].door, solid:TOWN.HOUSES[i].doorSolid })); },
  get save(){ return JSON.parse(JSON.stringify(SAVE)); }, get quality(){ return quality; }, get fps(){ return lastFps; }, get night(){ return nightK; },
  get where(){ const w = TOWN.whereAmI(P.x, P.z); return w ? (w.k === 'b' ? w.b.id : w.k === 'h' ? 'house' + w.h.i : w.k) : null; },
  get places(){ return TOWN.PLACES.map(p => ({ id:p.id, x:p.x, z:p.z })); }, get buildings(){ return TOWN.BUILD.map(b => ({ id:b.id, x0:b.x0, x1:b.x1, z0:b.z0, z1:b.z1, door:b.door, tp:b.tp, roof:b.hid !== TOWN.hidden() })); },
  get spots(){ return TOWN.SPOTS.map(s => ({ k:s.k, x:s.x, y:s.y, z:s.z })); }, get npcs(){ return NPCS.map(o => ({ x:r2(o.x), z:r2(o.z), vis:o.ch.visible })); },
  get roofHidden(){ const h = TOWN.hidden(); return TOWN.BUILD.filter(b => b.hid === h).map(b => b.id).concat(TOWN.HOUSES.filter(H => H.hid === h).map(H => 'house' + H.i)); },
  get houseDefs(){ return TOWN.HOUSES.map(H => ({ i:H.i, st:H.st, door:H.door, inPt:H.inPt, ix0:H.ix0, ix1:H.ix1, iz0:H.iz0, iz1:H.iz1 })); }, get stats(){ return TOWN.stats(); },
  outfit(i){ SAVE.av = C.wearOutfit(SAVE.av, i); meKey = ''; buildMe(); persist(); mpTrack(); }, get outfitNow(){ return C.outfitOf(SAVE.av); }, openOutfits(){ openOutfits(); }, vcol(c){ SAVE.vc = c; persist(); },
  play(){ startTown(); }, menu(){ showTitle(); }, pause(){ showPause(); }, close(){ closeCard(); },
  tp(x, z, f){ goTo({ x, z, f:f || 0 }); }, go(id){ const p = TOWN.PLACES.find(q => q.id === id); if(p) goTo(p); },
  input(x, y){ testInput = x == null ? null : { x, y }; }, A(){ pressA(); }, doAct(){ doAct(); }, yaw(a){ cam.yaw = a; cam.lookT = performance.now(); }, face(f){ P.f = f; cam.yaw = f + Math.PI; cam.snap = true; },
  spawn(k, c){ spawnVehicle(typeof k === 'string' ? VH.VID.indexOf(k) : k, c); }, exit(){ exitVehicle(); }, removeVeh(){ removeVehicle(); }, special(){ vehSpecial(); }, enter(){ enterMine(); },
  moveIn(i){ moveIn(i); }, leave(){ leaveHouse(); }, paint(c){ SAVE.hs.c = c; houseChanged(); }, lock(v){ SAVE.hs.lk = v ? 1 : 0; houseChanged(); }, invite(id){ if(!SAVE.hs.inv.includes(id)) SAVE.hs.inv.push(id); houseChanged(); }, furn(k){ return placeFurn(k); },
  role(r){ setRole(r); }, title(t){ P.ti = SAVE.ti = t; persist(); mpDirty(); }, item(i){ setMyItem(i); }, use(){ useItem(); }, tool(){ useTool(); }, emote(a){ doEmote(a); }, stand(){ standUp(); },
  av(o){ SAVE.av = C.normAv(Object.assign({}, SAVE.av, o)); meKey = ''; buildMe(); persist(); mpTrack(); }, saveSlot(i){ SAVE.slots[i] = Object.assign({}, SAVE.av); persist(); },
  openHouse(t){ openHouse(t); }, openVeh(){ openVehicles(); }, openToys(){ openToys(); }, openRoles(){ openRoles(); }, openAv(t){ openAvatar(t); }, openMap(){ openMap(); }, openEmo(){ openEmo(); },
  setNight(v){ SAVE.night = v ? 1 : 0; nightK = SAVE.night; applyNight(); hudKey = ''; },
  tally(){ const out = []; scene.traverse(o => { if(!o.isMesh && !o.isPoints) return; const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3, c = o.isInstancedMesh ? o.count : 1; out.push([o.type, o.material.type, Math.round(n), c, Math.round(n * c), o.castShadow ? 'S' : '', o.visible ? '' : 'hid']); }); return out.sort((a, b) => b[4] - a[4]).slice(0, 25); },
  freeze(v){ frozen = !!v; }, cam(a){ camOv = a || null; cam.snap = true; }, reset(){ SAVE = freshSave(); persist(true); }, setQuality(q){ quality = q; applyQuality(); },
  info(){ const i = renderer.info.render; return { calls:i.calls, tris:i.triangles, geos:renderer.info.memory.geometries, tex:renderer.info.memory.textures }; },
  back(){ if(state === 'mp') mpBack(); else showTitle(); },
  get mp(){ return { code:MP.code, active:mpActive(), hostId:MP.hostId, screen:MP.screen, id:MP.id, players:MP.players.map(p => ({ id:p.id, hs:p.hs ? p.hs.h : null })) }; }, get mpErr(){ return MP.err || ''; },
  get remotes(){ return [...RM.values()].map(a => ({ id:a.id, seen:a.seen, away:a.away, x:r2(a.x), y:r2(a.y), z:r2(a.z), a:a.a, rl:a.rl, ti:a.ti, it:a.it, vk:a.vk, vc:a.vc, drv:a.drv, rd:a.rd, st:a.st, vis:!!(a.ch && a.ch.visible), veh:!!(a.vmesh && a.vmesh.visible), name:a.lbl.hidden ? null : a.lbl.textContent, who:nameOf(a) })); },
  get pub(){ return { on:MP.pub, active:mpActive(), shard:MP.shard, code:MP.code, status:MP.status, kids:kidsHere(), chip:modeText(), topic:MP.code ? topicOf(MP.code) : null }; },
  pubJoin(n){ return pubJoin(n); }, mpMenu(){ mpMenu(); }, mpCreate(c){ return mpCreate(c); }, mpJoin(c){ return mpJoin(c); }, mpGo(){ const b = document.querySelector('#bGo'); if(b) b.click(); }, mpLeave(){ coStop(); showTitle(); },
  ride(id, st){ P.ride = { id, st:st || 1 }; mpDirty(); }
};

/* ---------- boot ---------- */
buildMe();
recomputeHouses();
applyQuality();
requestAnimationFrame(t => { last = t; frame(t); });
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
if(window.Friends) withTimeout(Friends.me(), 10000).then(m => { ME = m; }, () => {});
/* ?host=1 (&room=<4 digits>, &invite=<friendCode>, &accept=<id> for invitepop.js) makes a room; ?join=<room> joins one; ?play=1 goes straight in */
(function(){
  const join = QS.get('join'), host = QS.get('host') === '1', inv = QS.get('invite'), room = QS.get('room');
  const q = new URLSearchParams(location.search); ['join', 'host', 'invite', 'room'].forEach(k => q.delete(k));
  if(/^\d{4}$/.test(join || '') || host){
    try{ history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); }catch(e){}
    if(/^\d{4}$/.test(join || '')) mpJoin(join, performance.now() + 20000);
    else { MP.inviteFor = /^[A-Z2-9]{6}$/.test(inv || '') ? inv : null; mpCreate(/^\d{4}$/.test(room || '') ? room : null); }
    return;
  }
  if(QS.get('play') === '1') startTown(); else showTitle();
})();
