/* «بوبو المشهور»: the 3D view of Bobo's place (three.js, low-poly, shared materials, no shadow maps, pixel ratio ≤ 1.5).
   It starts as a corner of a room where Bobo films and GROWS: every big thing bought (studio, home, yard, ride levels) opens
   new plots of land around it, and each thing shows up there: a bigger studio → film town, tent → house → mansion → tower,
   flowers → trees → fountain → duck pond → fun park → lake, a bike → car → bus → boat → helicopter → balloon, pets walking
   around, helper friends, cameras and lights. One finger drags to turn around the place, two fingers (or the wheel) zoom;
   the camera frames the whole land by itself as it grows. game.js owns the numbers and the taps; this file only draws. */
import * as THREE from '../adventure3d/three.module.min.js';
import { ownedPlots } from './econ.js';

const P = 10;                       // one plot of land is P × P
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const easeBack = t => { t = clamp(t, 0, 1); const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

export function makeScene(canvas, opt = {}){
  let renderer;
  try{ renderer = new THREE.WebGLRenderer({ canvas, antialias:true, powerPreference:'default' }); }
  catch(e){ return null; }
  let dpr = window.BoboGfx ? BoboGfx.dpr(1.5, renderer) : Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x9ad6ff);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xc4ebff, 140, 420);
  const camera = new THREE.PerspectiveCamera(40, 1, .3, 900);
  scene.add(new THREE.HemisphereLight(0xeaf6ff, 0x7a9a6a, 1.9));
  const sun = new THREE.DirectionalLight(0xfff2d8, 2.0); sun.position.set(-30, 60, 40); scene.add(sun);

  /* ---------- shared bits (one material per colour, one geometry per shape) ---------- */
  const MATS = new Map();
  const mat = (c, o) => { const k = c + (o ? JSON.stringify(o) : ''); let m = MATS.get(k); if(!m){ m = new THREE.MeshLambertMaterial(Object.assign({ color:c }, o || {})); MATS.set(k, m); } return m; };
  const basic = (c, o) => { const k = 'b' + c + (o ? JSON.stringify(o) : ''); let m = MATS.get(k); if(!m){ m = new THREE.MeshBasicMaterial(Object.assign({ color:c }, o || {})); MATS.set(k, m); } return m; };
  const G = {
    box:new THREE.BoxGeometry(1, 1, 1),
    sph:new THREE.SphereGeometry(1, 14, 10),
    lowSph:new THREE.SphereGeometry(1, 8, 6),
    ico:new THREE.IcosahedronGeometry(1, 0),
    cyl:new THREE.CylinderGeometry(1, 1, 1, 12),
    cyl6:new THREE.CylinderGeometry(1, 1, 1, 6),
    cone:new THREE.ConeGeometry(1, 1, 12),
    pyr:new THREE.ConeGeometry(1, 1, 4),
    disc:new THREE.CircleGeometry(1, 20),
    torus:new THREE.TorusGeometry(1, .12, 6, 24),
    half:new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)
  };
  { const sh = new THREE.Shape(); sh.moveTo(-.5, 0); sh.lineTo(.5, 0); sh.lineTo(0, 1); sh.closePath(); G.roof = new THREE.ExtrudeGeometry(sh, { depth:1, bevelEnabled:false }); G.roof.translate(0, 0, -.5); }
  G.disc.rotateX(-Math.PI / 2);
  G.arc = new THREE.TorusGeometry(1, .22, 5, 10, Math.PI);
  // Bobo's fluffy body: one bumpy ball
  G.fluffy = (() => {
    const g = new THREE.SphereGeometry(1, 30, 22), p = g.attributes.position, v = new THREE.Vector3();
    for(let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i).normalize(); const b = 1 + .06 * Math.sin(v.x * 9) * Math.sin(v.y * 9 + 1) * Math.sin(v.z * 9 + 2); v.multiplyScalar(b); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g;
  })();
  const SHADOW = basic(0x1e3c1e, { transparent:true, opacity:.2, depthWrite:false });

  function mesh(geo, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, parent){
    const m = new THREE.Mesh(geo, typeof color === 'object' ? color : mat(color));
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); if(parent) parent.add(m); return m;
  }
  // a box standing on y (bottom at y)
  const box = (p, c, x, y, z, w, h, d) => mesh(G.box, c, x, y + h / 2, z, w, h, d, p);
  const cyl = (p, c, x, y, z, r, h, geo) => mesh(geo || G.cyl, c, x, y + h / 2, z, r, h, r, p);
  const sph = (p, c, x, y, z, rx, ry, rz) => mesh(G.sph, c, x, y, z, rx, ry == null ? rx : ry, rz == null ? rx : rz, p);
  // a named piece of a bigger thing: when a level goes up only the new pieces pop in
  const part = (p, name, x = 0, z = 0, y = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.userData.part = name; p.add(g); return g; };
  const shadow = (p, x, z, r) => { const m = mesh(G.disc, SHADOW, x, .04, z, r, 1, r, p); m.renderOrder = 1; return m; };
  const win = (p, x, y, z, w, h, ry = 0) => { const m = box(p, 0xbfe8ff, x, y, z, w, h, .12); m.rotation.y = ry; return m; };
  function roof(p, c, x, y, z, w, h, d, along = 'x'){ const m = mesh(G.roof, c, x, y, z, along === 'x' ? d : w, h, along === 'x' ? w : d, p); if(along === 'x') m.rotation.y = Math.PI / 2; return m; }
  function tree(p, x, z, s = 1){ cyl(p, 0x9a6a3e, x, 0, z, .22 * s, 1.4 * s); const f = mesh(G.ico, mat(0x52b84a, { flatShading:true }), x, 1.9 * s, z, 1.1 * s, 1.1 * s, 1.1 * s, p); f.rotation.y = x; mesh(G.ico, mat(0x66c95a, { flatShading:true }), x + .3 * s, 2.5 * s, z - .2 * s, .75 * s, .75 * s, .75 * s, p); }

  /* ---------- fewer draw calls: still meshes under a group are merged into one mesh per colour ----------
     Stops at pieces that move (listed in keep) and at named parts (they pop in on their own and are merged by themselves). */
  const _inv = new THREE.Matrix4(), _m = new THREE.Matrix4();
  const VC = new THREE.MeshLambertMaterial({ vertexColors:true }), VCF = new THREE.MeshLambertMaterial({ vertexColors:true, flatShading:true });
  // plain coloured meshes all share one vertex-coloured material, so a whole piece is one draw call
  const bucket = m => m.isMeshLambertMaterial && !m.transparent && !m.vertexColors ? (m.flatShading ? VCF : VC) : m;
  function bake(g, keep = []){
    const skip = new Set(keep.filter(Boolean));
    g.updateMatrixWorld(true); _inv.copy(g.matrixWorld).invert();
    const byMat = new Map(), sub = [];
    const walk = o => { for(const c of o.children){
      if(skip.has(c)) continue;
      if(c.userData.part){ sub.push(c); continue; }
      if(c.isMesh && !c.isInstancedMesh && c.visible && !c.userData.baked){ const b = bucket(c.material); if(!byMat.has(b)) byMat.set(b, []); byMat.get(b).push(c); }
      walk(c); } };
    walk(g);
    for(const [m, list] of byMat){
      if(list.length < 2 && m !== VC && m !== VCF) continue;
      const pos = [], nor = [], col = [], vc = m === VC || m === VCF;
      for(const me of list){
        _m.multiplyMatrices(_inv, me.matrixWorld);
        const geo = (me.geometry.index ? me.geometry.toNonIndexed() : me.geometry.clone()).applyMatrix4(_m);
        pos.push(geo.attributes.position.array); nor.push(geo.attributes.normal.array);
        if(vc){ const n = geo.attributes.position.count, c = me.material.color, a = new Float32Array(n * 3); for(let i = 0; i < n; i++){ a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } col.push(a); }
        geo.dispose(); me.parent.remove(me);
      }
      const cat = arrs => { let n = 0; arrs.forEach(a => n += a.length); const out = new Float32Array(n); let o = 0; arrs.forEach(a => { out.set(a, o); o += a.length; }); return out; };
      const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(cat(pos), 3)); mg.setAttribute('normal', new THREE.BufferAttribute(cat(nor), 3));
      if(vc) mg.setAttribute('color', new THREE.BufferAttribute(cat(col), 3));
      mg.computeBoundingSphere(); const mm = new THREE.Mesh(mg, m); mm.userData.baked = true; if(m === SHADOW) mm.renderOrder = 1; g.add(mm);
    }
    sub.forEach(c => bake(c, keep));
    return g;
  }
  // when a baked thing is removed, free its merged geometry (shared shapes are kept)
  function unbake(o){ o.traverse(c => { if(c.userData && c.userData.baked) c.geometry.dispose(); }); }

  /* ---------- the world around: meadow, hills, clouds ---------- */
  mesh(G.disc, 0xc9e6a4, 0, -.02, 0, 420, 1, 420, scene);
  const hills = new THREE.Group(); scene.add(hills);
  for(let i = 0; i < 14; i++){ const a = i / 14 * Math.PI * 2 + .2, r = 170 + (i % 3) * 30; const h = mesh(G.half, 0x9fd38a, Math.cos(a) * r, -1, Math.sin(a) * r, 40 + (i % 4) * 12, 14 + (i % 5) * 5, 30 + (i % 3) * 10, hills); h.rotation.y = a; }
  const clouds = new THREE.Group(); scene.add(clouds);
  for(let i = 0; i < 9; i++){ const a = i / 9 * Math.PI * 2, r = 110 + (i % 3) * 40, y = 46 + (i % 4) * 7; const cg = new THREE.Group(); cg.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    for(const [dx, dy, s] of [[0, 0, 7], [-6, -1, 5], [6, -1, 5.5], [2, 3, 5]]) mesh(G.lowSph, basic(0xffffff, { fog:false }), dx, dy, 0, s * 1.2, s * .7, s, cg); clouds.add(cg); }
  bake(hills); bake(clouds);

  /* ---------- land: owned plots (lush) inside a white fence; new plots pop up ---------- */
  const land = new THREE.Group(); scene.add(land);
  const tiles = new Map();   // "i,j" → tile
  let fenceObj = null, decorObj = null, plotsShown = 0, plotList = [];
  function buildPlots(list, g, water, popNew){
    const fresh = [];
    for(const [a, b] of list){
      const k = a + ',' + b; if(tiles.has(k)) continue;
      const t = box(land, (a + b) % 2 ? 0x7fd06a : 0x8bd875, a * P, -.3, b * P, P - .12, .5, P - .12);
      t.userData.pop = popNew ? 0 : 1; t.userData.base = t.position.y; tiles.set(k, t); if(popNew) fresh.push(t);
    }
    plotsShown = list.length; plotList = list;
    // fence along the edges that touch land not owned yet
    if(fenceObj){ land.remove(fenceObj); fenceObj.traverse(o => { if(o.isInstancedMesh) o.dispose(); }); }
    const own = new Set(list.map(q => q[0] + ',' + q[1]));
    const posts = [], rails = [];
    for(const [a, b] of list){
      for(const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){
        if(own.has((a + da) + ',' + (b + db))) continue;
        const cx = a * P + da * P / 2, cz = b * P + db * P / 2, along = da !== 0 ? 'z' : 'x';
        for(let k = 0; k <= 5; k++){ const o = -P / 2 + k * P / 5; posts.push([along === 'x' ? cx + o : cx, cz + (along === 'z' ? o : 0)]); }
        rails.push([cx, cz, along]);
      }
    }
    fenceObj = new THREE.Group();
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3();
    const pm = new THREE.InstancedMesh(G.box, mat(0xffffff), Math.max(1, posts.length));
    posts.forEach((p, i) => pm.setMatrixAt(i, m4.compose(v.set(p[0], .45, p[1]), q.identity(), s.set(.22, .9, .22))));
    pm.count = posts.length; fenceObj.add(pm);
    const rm = new THREE.InstancedMesh(G.box, mat(0xf4f1ea), Math.max(1, rails.length * 2));
    let ri = 0; rails.forEach(r => { for(const y of [.35, .7]) rm.setMatrixAt(ri++, m4.compose(v.set(r[0], y, r[1]), q.identity(), r[2] === 'x' ? s.set(P, .1, .1) : s.set(.1, .1, P))); });
    rm.count = ri; fenceObj.add(rm);
    land.add(fenceObj);
    buildDecor(list, g, water);
    return fresh;
  }
  // flowers, bushes and trees in the corners of every owned plot (more as the yard level goes up)
  function buildDecor(list, g, water){
    if(decorObj){ land.remove(decorObj); decorObj.traverse(o => { if(o.isInstancedMesh) o.dispose(); }); }
    decorObj = new THREE.Group();
    const bush = [], fl1 = [], fl2 = [], trunk = [], leaf = [];
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for(const [a, b] of list){
      const cx = a * P, cz = b * P, i = Math.abs(a * 7 + b * 3);
      if(water.has(a + ',' + b) || (a === 0 && b === 0)) continue;
      const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
      corners.forEach(([sx, sz], k) => {
        const x = cx + sx * 4.15, z = cz + sz * 4.15;
        const useTree = g >= 2 && (k + i) % 2 === 0;
        if(useTree){ const s = .8 + rnd() * .35; trunk.push([x, 0, z, .22 * s, 1.4 * s]); leaf.push([x, 1.9 * s, z, 1.1 * s]); leaf.push([x + .3 * s, 2.5 * s, z - .2 * s, .75 * s]); }
        else bush.push([x, .35, z, .55 + rnd() * .2]);
        if(g >= 1) for(let f = 0; f < 5; f++){ const fx = x - sx * (.9 + rnd() * 1.4), fz = z - sz * (rnd() * 1.6); (f % 2 ? fl1 : fl2).push([fx, .25, fz, .16]); }
      });
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3();
    const inst = (geo, m, list, f) => { if(!list.length) return; const im = new THREE.InstancedMesh(geo, m, list.length); list.forEach((p, i) => im.setMatrixAt(i, f(p))); decorObj.add(im); };
    inst(G.ico, mat(0x4fae48, { flatShading:true }), bush, p => m4.compose(v.set(p[0], p[1], p[2]), q.identity(), s.set(p[3], p[3] * .8, p[3])));
    inst(G.lowSph, mat(0xff8fb8), fl1, p => m4.compose(v.set(p[0], p[1], p[2]), q.identity(), s.set(p[3], p[3], p[3])));
    inst(G.lowSph, mat(0xffffff), fl2, p => m4.compose(v.set(p[0], p[1], p[2]), q.identity(), s.set(p[3], p[3], p[3])));
    inst(G.cyl, mat(0x9a6a3e), trunk, p => m4.compose(v.set(p[0], p[4] / 2, p[2]), q.identity(), s.set(p[3], p[4], p[3])));
    inst(G.ico, mat(0x56bb4c, { flatShading:true }), leaf, p => m4.compose(v.set(p[0], p[1], p[2]), q.identity(), s.set(p[3], p[3], p[3])));
    land.add(decorObj);
  }

  /* ---------- fluffy creatures: Bobo (horns) and the helper friends ---------- */
  function fluffy(pal, o = {}){
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const r = o.r || .9;
    body.position.y = r; body.scale.setScalar(r);
    mesh(G.fluffy, pal.color, 0, 0, 0, 1, 1, 1, body);
    sph(body, pal.belly, 0, -.3, .74, .55, .48, .3);
    for(const s of [-1, 1]){
      sph(body, 0xffffff, s * .32, .2, .93, .22, .25, .13);
      sph(body, 0x2a1f4f, s * .32, .18, 1.04, .12, .14, .05);
      sph(body, 0xffffff, s * .28, .24, 1.08, .04, .04, .02);
      sph(body, 0xff9cc0, s * .58, -.06, .84, .14, .09, .06);
      sph(body, pal.belly, s * .4, -.92, .22, .26, .14, .32);   // feet
      sph(body, pal.color, s * .9, -.2, .18, .2, .2, .2);       // hands
      if(o.horns){ const h = mesh(G.cone, pal.light, s * .45, .92, 0, .17, .5, .17, body); h.rotation.z = -s * .45; }
    }
    const smile = mesh(G.arc, 0x2a1f4f, 0, -.02, 1.02, .13, .13, .3, body); smile.rotation.z = Math.PI;
    const open = sph(body, 0x2a1f4f, 0, -.08, 1.01, .13, .11, .05); open.visible = false;
    shadow(g, 0, 0, r * .9);
    bake(body, [smile, open]);
    g.userData = { body, smile, open, hat:null, r };
    return g;
  }
  const HAT = {
    cook(h){ cyl(h, 0xffffff, 0, .78, 0, .42, .3); sph(h, 0xffffff, 0, 1.18, 0, .5, .32, .5); },
    draw(h){ sph(h, 0xe8455a, -.05, .86, 0, .55, .17, .5); sph(h, 0xe8455a, 0, 1.02, 0, .08); },
    plant(h){ cyl(h, 0xf2cf6b, 0, .8, 0, .85, .06); cyl(h, 0xf2cf6b, 0, .82, 0, .42, .34); cyl(h, 0x6fbf5a, 0, .86, 0, .43, .08); },
    animals(h){ cyl(h, 0xc9a36a, 0, .8, 0, .75, .06); cyl(h, 0xc9a36a, 0, .82, 0, .4, .3); },
    build(h){ const d = mesh(G.half, 0xffc928, 0, .72, 0, .58, .5, .58, h); cyl(h, 0xffc928, 0, .72, .1, .66, .06); },
    science(h){ const b = mesh(G.torus, 0x3f86d8, 0, .62, 0, .86, .86, 1.6, h); b.rotation.x = Math.PI / 2; for(const s of [-1, 1]) sph(h, 0xbfe8ff, s * .3, .66, .76, .17, .17, .08); },
    sport(h){ const d = mesh(G.half, 0x3f86d8, 0, .62, 0, .62, .42, .62, h); box(h, 0x3f86d8, 0, .62, .55, .7, .06, .5); },
    travel(h){ const d = mesh(G.half, 0x2fae8a, 0, .66, 0, .6, .4, .6, h); box(h, 0x2fae8a, 0, .66, .55, .66, .06, .45); },
    stars(h){ const d = mesh(G.half, 0x34479a, 0, .62, 0, .64, .55, .64, h); sph(h, 0xffd23f, 0, 1.25, 0, .15); cyl(h, 0x34479a, 0, 1.1, 0, .03, .14); }
  };
  function setHat(f, id){
    const u = f.userData; if(u.hatId === id) return; u.hatId = id;
    if(u.hat) u.body.remove(u.hat);
    u.hat = new THREE.Group(); (HAT[id] || HAT.cook)(u.hat); u.body.add(u.hat);
  }

  /* ---------- pets ---------- */
  function legs(g, c, xs, zs, h, r = .08){ const L = []; for(const x of xs) for(const z of zs){ const l = new THREE.Group(); l.position.set(x, h, z); cyl(l, c, 0, -h, 0, r, h); g.add(l); L.push(l); } return L; }
  function eyes(g, x, y, z, gap, s = .05){ for(const k of [-1, 1]) sph(g, 0x2a1f4f, x + k * gap, y, z, s); }
  const PET = {
    cat(){ const g = new THREE.Group(), c = 0xff9a45; const L = legs(g, c, [-.16, .16], [-.22, .22], .22);
      sph(g, c, 0, .4, 0, .3, .24, .42); sph(g, 0xffd8b0, 0, .36, .1, .2, .16, .28); sph(g, c, 0, .62, .42, .24);
      for(const s of [-1, 1]){ const e = mesh(G.cone, c, s * .13, .86, .42, .08, .16, .08, g); e.rotation.z = -s * .3; }
      eyes(g, 0, .66, .64, .09); sph(g, 0xff7aa6, 0, .58, .66, .035);
      const t = cyl(g, c, 0, .4, -.45, .05, .5); t.rotation.x = -.6; return { g, L, h:.9 }; },
    dog(){ const g = new THREE.Group(), c = 0xe0a868; const L = legs(g, c, [-.18, .18], [-.26, .26], .26);
      sph(g, c, 0, .48, 0, .34, .28, .48); sph(g, c, 0, .78, .45, .27); sph(g, 0xfbe3c3, 0, .72, .68, .14, .11, .12);
      for(const s of [-1, 1]) sph(g, 0xa8693a, s * .26, .76, .42, .08, .2, .12);
      eyes(g, 0, .84, .68, .1); sph(g, 0x2a1f4f, 0, .76, .8, .05);
      const t = cyl(g, c, 0, .55, -.5, .05, .35); t.rotation.x = -.9; return { g, L, h:1.05, wag:t }; },
    parrot(){ const g = new THREE.Group(), c = 0x4fc98a; sph(g, c, 0, 0, 0, .2, .26, .2); sph(g, c, 0, .3, .05, .16);
      const bk = mesh(G.cone, 0xffb347, 0, .27, .24, .06, .14, .06, g); bk.rotation.x = Math.PI / 2; eyes(g, 0, .34, .17, .08, .03);
      const W = []; for(const s of [-1, 1]){ const w = new THREE.Group(); w.position.set(s * .17, .05, 0); sph(w, 0x2f9d6a, s * .15, 0, 0, .2, .06, .14); g.add(w); W.push(w); }
      const t = cyl(g, 0x2f9d6a, 0, -.45, -.12, .05, .3); t.rotation.x = .5; return { g, L:[], h:.6, wings:W, fly:true }; },
    turtle(){ const g = new THREE.Group(); const L = legs(g, 0x8fd16a, [-.2, .2], [-.18, .18], .12, .07);
      mesh(G.half, 0x3f9a3f, 0, .1, 0, .36, .26, .4, g); cyl(g, 0x5fbf5a, 0, .06, 0, .38, .06); sph(g, 0x8fd16a, 0, .2, .45, .13); eyes(g, 0, .24, .56, .06, .025); return { g, L, h:.5, slow:true }; },
    rabbit(){ const g = new THREE.Group(), c = 0xf6f2ee; const L = legs(g, c, [-.12, .12], [-.12, .14], .14);
      sph(g, c, 0, .32, 0, .24, .24, .3); sph(g, c, 0, .58, .22, .2); sph(g, 0xffffff, 0, .32, -.32, .1);
      for(const s of [-1, 1]){ const e = sph(g, c, s * .08, .9, .18, .06, .2, .05); e.rotation.z = -s * .15; sph(g, 0xffc2d6, s * .08, .9, .21, .035, .15, .02); }
      eyes(g, 0, .62, .39, .08, .035); sph(g, 0xff7aa6, 0, .55, .41, .03); return { g, L, h:1, hop:true }; },
    pony(){ const g = new THREE.Group(), c = 0xc98a5a; const L = legs(g, c, [-.22, .22], [-.38, .38], .55, .09);
      sph(g, c, 0, .8, 0, .36, .32, .62); const n = cyl(g, c, 0, .9, .5, .15, .5); n.rotation.x = .5; sph(g, c, 0, 1.38, .72, .2, .2, .3);
      box(g, 0x7a4a2a, 0, 1.05, .45, .08, .5, .3).rotation.x = .5; for(const s of [-1, 1]) mesh(G.cone, c, s * .1, 1.6, .64, .05, .14, .05, g);
      eyes(g, 0, 1.44, .9, .13, .04); const t = cyl(g, 0x7a4a2a, 0, .55, -.62, .07, .45); t.rotation.x = -.3; return { g, L, h:1.7 }; },
    panda(){ const g = new THREE.Group(); const L = legs(g, 0x2b2b33, [-.2, .2], [-.22, .22], .25, .11);
      sph(g, 0xffffff, 0, .52, 0, .4, .36, .46); sph(g, 0xffffff, 0, .9, .36, .3);
      for(const s of [-1, 1]){ sph(g, 0x2b2b33, s * .2, 1.14, .32, .09); sph(g, 0x2b2b33, s * .12, .94, .6, .08, .1, .04); }
      for(const s of [-1, 1]) sph(g, 0xffffff, s * .12, .96, .63, .03); sph(g, 0x2b2b33, 0, .84, .65, .05); return { g, L, h:1.2, slow:true }; }
  };

  /* ---------- vehicles ---------- */
  function wheel(p, x, y, z, r, w = .2, axis = 'x'){ for(const [c, rr, ww] of [[0x34394a, r, w], [0xc8cfd8, r * .45, w + .02]]){ const m = cyl(p, c, x, 0, z, rr, ww); m.position.y = y; if(axis === 'x') m.rotation.z = Math.PI / 2; else m.rotation.x = Math.PI / 2; } }
  const RIDE = {
    bike(p){ const g = new THREE.Group(); p.add(g); for(const z of [-.55, .55]){ const t = mesh(G.torus, 0x34394a, 0, .42, z, .38, .38, .5, g); t.rotation.y = Math.PI / 2; }
      const f = box(g, 0xe8455a, 0, .45, 0, .06, .06, 1.1); const s = box(g, 0xe8455a, 0, .45, .2, .06, .5, .06); box(g, 0x34394a, 0, .95, -.2, .14, .06, .3); box(g, 0x34394a, 0, 1.0, .5, .6, .06, .06); box(g, 0xe8455a, 0, .45, .5, .06, .55, .06); return g; },
    scooter(p){ const g = new THREE.Group(); p.add(g); box(g, 0x3f86d8, 0, .18, 0, .3, .08, 1.1); box(g, 0x3f86d8, 0, .2, .5, .06, 1, .06); box(g, 0x34394a, 0, 1.2, .5, .6, .06, .06); wheel(g, 0, .15, -.45, .15, .1); wheel(g, 0, .15, .5, .15, .1); return g; },
    car(p){ const g = new THREE.Group(); p.add(g); box(g, 0x2fb3a8, 0, .35, 0, 1.7, .7, 3.2); box(g, 0x2fb3a8, 0, 1.0, -.25, 1.5, .65, 1.8); win(g, 0, 1.05, .67, 1.3, .5); win(g, 0, 1.05, -1.17, 1.3, .5);
      for(const s of [-1, 1]){ const w = box(g, 0xbfe8ff, s * .76, 1.05, -.25, .05, .45, 1.5); } for(const s of [-1, 1]) for(const z of [-1, 1.05]) wheel(g, s * .85, .38, z, .38, .3);
      for(const s of [-1, 1]) sph(g, 0xfff3b0, s * .55, .5, 1.6, .14, .1, .05); return g; },
    bus(p){ const g = new THREE.Group(); p.add(g); box(g, 0xffb42e, 0, .35, 0, 2.1, 2, 5.2); box(g, 0xf09a10, 0, .35, 0, 2.12, .35, 5.22);
      for(const s of [-1, 1]) box(g, 0xbfe8ff, s * 1.06, 1.35, -.2, .05, .7, 4); win(g, 0, 1.35, 2.62, 1.8, .8);
      for(const s of [-1, 1]) for(const z of [-1.7, 1.7]) wheel(g, s * 1.05, .42, z, .42, .3); return g; },
    boat(p){ const g = new THREE.Group(); p.add(g); const h = mesh(G.half, 0xffffff, 0, .5, 0, 1, 1, 2.4, g); h.rotation.x = Math.PI; box(g, 0x3f86d8, 0, .44, 0, 1.6, .12, 3.6);
      cyl(g, 0x9a6a3e, 0, .5, -.2, .07, 3.4); const s = mesh(G.roof, 0xfdf6e6, 0, .9, .4, 1.6, 2.6, .06, g); s.rotation.y = Math.PI / 2; s.scale.set(.06, 2.8, 1.8); return g; },
    heli(p){ const g = new THREE.Group(); p.add(g); sph(g, 0x3f86d8, 0, 1.3, 0, 1, .85, 1.3); win(g, 0, 1.45, 1.15, .9, .5); const tb = cyl(g, 0x3f86d8, 0, 1.4, -1.2, .16, 2.2); tb.rotation.x = Math.PI / 2; tb.position.set(0, 1.4, -2.2);
      box(g, 0x2f68ad, 0, 1.4, -3.3, .08, .7, .4); for(const s of [-1, 1]){ box(g, 0x4a5368, s * .7, .1, 0, .1, .1, 2.2); box(g, 0x4a5368, s * .6, .1, .5, .06, .6, .06); box(g, 0x4a5368, s * .6, .1, -.5, .06, .6, .06); }
      cyl(g, 0x4a5368, 0, 2.1, 0, .08, .25); const rot = box(g, 0x34394a, 0, 2.35, 0, .25, .05, 5); g.userData.rot = rot; bake(g, [rot]); return g; },
    balloon(p){ const g = new THREE.Group(); p.add(g); sph(g, 0xff8f4a, 0, 4, 0, 2.2, 2.6, 2.2); mesh(G.cone, 0xff8f4a, 0, 1.75, 0, 1.2, 1.4, 1.2, g).rotation.x = Math.PI;
      box(g, 0x9a6a3e, 0, 0, 0, .9, .7, .9); for(const [x, z] of [[-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]]) box(g, 0x7a5a3a, x, .7, z, .04, 1, .04); return g; }
  };

  /* ---------- things built for each level ---------- */
  const STU = [ { half:2.6, h:2.8 }, { half:3, h:3.1 }, { half:3.4, h:3.4 }, { half:3.8, h:3.6 }, { half:3.8, h:3.6 }, { half:3.8, h:3.6 }, { half:3.8, h:3.6 } ];
  const stuDim = lv => STU[clamp(lv, 0, STU.length - 1)];
  function buildStudio(lv){
    const g = new THREE.Group(), d = stuDim(lv), hw = d.half;
    const b = part(g, 'base' + Math.min(lv, 3));
    const wall = [0xfff1d6, 0xffe7c2, 0xe9f1ff, 0xf3f6fb][Math.min(lv, 3)], floor = [0xd8b07a, 0xcf9f68, 0x8fa3c0, 0x7d90ad][Math.min(lv, 3)];
    box(b, floor, 0, 0, 0, hw * 2, .16, hw * 2);
    box(b, wall, 0, 0, -hw, hw * 2, d.h, .25);                    // back wall
    box(b, wall, -hw, 0, 0, .25, d.h, hw * 2);                    // left wall
    if(lv >= 1) box(b, wall, hw, 0, -hw * .35, .25, d.h, hw * 1.3); // right wall (half: a doorway at the front)
    win(b, -hw * .45, 1.3, -hw + .14, 1.2, .9);
    if(lv === 0){ // a corner of a room: sofa, rug, lamp, plant
      box(b, 0x8fb6e8, -1.6, .16, -1.6, 1.6, .45, .8); box(b, 0x7aa3d8, -1.6, .6, -1.95, 1.6, .5, .2); box(b, 0xffd27a, 0, .16, .3, 2.4, .02, 2);
      cyl(b, 0x4a5368, 2.1, .16, -2.1, .04, 1.5); mesh(G.cone, 0xfff1c2, 2.1, 1.75, -2.1, .3, .35, .3, b); cyl(b, 0xd9744a, -2.15, .16, .9, .22, .4); sph(b, 0x4fae48, -2.15, .8, .9, .35);
    } else {
      // a backdrop panel and a little hanging rail with spotlights
      box(b, lv >= 2 ? 0xbfdcff : 0xffd9a8, hw * .2, .3, -hw + .16, hw * 1.1, d.h * .62, .06);
      box(b, 0x4a5368, 0, d.h - .2, 0, hw * 1.8, .08, .08);
      for(const x of [-hw * .5, 0, hw * .5]){ const sp = mesh(G.cone, 0x34394a, x, d.h - .45, .1, .18, .32, .18, b); sp.rotation.x = -.6; }
      if(lv >= 2) box(b, 0xff3b4f, hw * .7, d.h - .7, -hw + .15, .4, .25, .05);
    }
    if(lv >= 3){ // a two-floor studio building behind
      const k = part(g, 'back', 0, -hw - 1.1);
      box(k, 0xf7f9fc, 0, 0, 0, hw * 2, 6.2, 1.9); for(let i = 0; i < 4; i++) win(k, -hw + .9 + i * (hw * 2 - 1.8) / 3, 4.2, .98, .9, .9);
      box(k, 0xd9e1ec, 0, 6.2, 0, hw * 2 + .2, .25, 2.1); const st = mesh(G.cyl6, 0xffc23d, 0, 5.2, .98, .55, .08, .55, k); st.rotation.x = Math.PI / 2;
    }
    if(lv >= 4){ // a big filming hall with a round roof (plot behind)
      const h = part(g, 'hall', 0, -P);
      box(h, 0xfdf6ea, 0, 0, 0, 8, 3.6, 7); const r = mesh(G.cyl, 0x6c9bd6, 0, 3.6, 0, 4, 7, 2.2, h); r.rotation.x = Math.PI / 2;
      box(h, 0x8a5a34, 0, 0, 3.52, 2.2, 2.6, .1); for(const x of [-2.8, 2.8]) win(h, x, 1.5, 3.52, 1.2, 1);
    }
    if(lv >= 5){ // film town: two more sound stages and a little water tower
      for(const sx of [-1, 1]){ const h = part(g, 'stage' + sx, sx * P, -P);
        box(h, 0xfff1d6, 0, 0, 0, 6.5, 4.6, 6); roof(h, 0x3f86d8, 0, 4.6, 0, 6.8, 1.4, 6.2, 'x'); box(h, 0x8a5a34, 0, 0, 3.02, 2, 3, .1); box(h, 0xffc23d, 0, 3.4, 3.03, 1.2, .6, .05); }
      const wt = part(g, 'water', -P + 3.6, -P + 3.6); for(const [x, z] of [[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]]) box(wt, 0x8a5a34, x, 0, z, .14, 3.4, .14); cyl(wt, 0xdfe6ee, 0, 3.4, 0, 1, 1.4); mesh(G.cone, 0x6c9bd6, 0, 5.1, 0, 1.1, .6, 1.1, wt);
    }
    if(lv >= 6){ // the studio dome
      const h = part(g, 'dome', 0, -2 * P);
      cyl(h, 0xe9f1ff, 0, 0, 0, 4.4, 1.2); mesh(G.half, 0xf7fbff, 0, 1.2, 0, 4.2, 4, 4.2, h); const ring = mesh(G.torus, 0xffc23d, 0, 1.3, 0, 4.25, 4.25, 1.5, h); ring.rotation.x = Math.PI / 2;
      cyl(h, 0xffc23d, 0, 5.2, 0, .1, 1); sph(h, 0xffd23f, 0, 6.4, 0, .3);
    }
    return g;
  }
  function buildHome(lv){
    const g = new THREE.Group(); g.position.set(P, 0, 0);
    if(lv === 0){
      const t = mesh(G.pyr, 0xff8f4a, 0, 1.3, 0, 2.2, 2.6, 2.2, g); t.rotation.y = Math.PI / 4; const dr = mesh(G.roof, 0x5b3a22, 0, 0, 1.12, 1, 1.4, .1, g);
      cyl(g, 0x7a4a2a, 0, 2.5, 0, .04, .5); box(g, 0xffd23f, .22, 2.8, 0, .4, .25, .04); shadow(g, 0, 0, 2.2);
    } else if(lv === 1){
      box(g, 0xfff6e6, 0, .45, 0, 4.2, 2, 2.2); box(g, 0x4fc3b8, 0, .9, 0, 4.22, .35, 2.22); win(g, -1.2, 1.7, 1.12, .9, .6); win(g, 0, 1.7, 1.12, .9, .6); box(g, 0xffb347, 1.4, .5, 1.11, .7, 1.6, .05);
      for(const x of [-1.2, 1.2]) wheel(g, x, .45, 0, .45, 2.3, 'z'); box(g, 0xc8cfd8, 2.4, .5, 0, .6, .1, .1);
    } else if(lv === 2){
      box(g, 0xfff1d6, 0, 0, 0, 4.4, 2.6, 3.8); roof(g, 0xe8545e, 0, 2.6, 0, 5, 1.8, 4.4, 'x'); box(g, 0xb8343e, 1.3, 2.8, -.6, .5, 1.3, .5);
      box(g, 0x8a5a34, 0, 0, 1.92, .9, 1.7, .06); win(g, -1.4, 1.2, 1.92, .8, .8); win(g, 1.4, 1.2, 1.92, .8, .8); sph(g, 0x5fbf5a, -2.6, .5, 1.6, .6); sph(g, 0x5fbf5a, 2.6, .5, 1.6, .6);
    } else if(lv === 3){
      box(g, 0xfdf0dc, 0, 0, 0, 6, 4.6, 4.6); const r = mesh(G.pyr, 0x3f86d8, 0, 5.6, 0, 4.7, 2, 3.8, g); r.rotation.y = Math.PI / 4; r.scale.set(4.6, 2, 3.7);
      for(const x of [-2, -.7, .7, 2]) win(g, x, 3.2, 2.32, .8, .8); win(g, -2, 1.2, 2.32, .8, .8); win(g, 2, 1.2, 2.32, .8, .8);
      box(g, 0x8a5a34, 0, 0, 2.32, 1, 2, .06); box(g, 0xd9c8ad, 0, 0, 2.7, 1.8, .15, .8); for(const s of [-1, 1]) sph(g, 0x5fbf5a, s * 3.4, .6, 1.8, .8, .7, .8);
    } else if(lv === 4){
      for(const [x, z] of [[-4, -3.6], [4.1, -3.2]]) tree(g, x, z, 1.1);
      box(g, 0xfffaf0, 0, 0, 0, 7.4, 3, 5); box(g, 0xfffaf0, 0, 3, -.4, 5, 2.6, 3.8); box(g, 0xe0d2bb, 0, 2.95, 0, 7.6, .25, 5.2); box(g, 0xc96f4a, 0, 5.6, -.4, 5.2, .3, 4);
      for(const x of [-1.8, -.6, .6, 1.8]) win(g, x, 4.1, 1.52, .7, 1); win(g, -2.6, 1.3, 2.52, 1.2, 1.1); win(g, 2.6, 1.3, 2.52, 1.2, 1.1);
      box(g, 0x7a4a2a, 0, 0, 2.52, 1.2, 2.2, .06); for(let i = -2; i <= 2; i++) box(g, 0xffffff, i * .5, 3.2, 1.6, .06, .5, .06); box(g, 0xffffff, 0, 3.65, 1.6, 2.3, .06, .06);
      for(const x of [-3.3, -2, 2, 3.3]) box(g, 0x3f9a3f, x, 0, 3.1, 1.1, .6, .6);
    } else if(lv === 5){
      box(g, 0xfdf2df, 0, 0, 0, 6.2, 5, 5.2); roof(g, 0x6c9bd6, 0, 5, 0, 6.4, 1.6, 5.4, 'x');
      for(const s of [-1, 1]){ cyl(g, 0xfdf2df, s * 3.3, 0, .8, .95, 6.6); mesh(G.cone, 0x3f86d8, s * 3.3, 7.5, .8, 1.15, 1.8, 1.15, g); }
      for(const x of [-1.8, 0, 1.8]){ win(g, x, 3.4, 2.62, .8, 1); } win(g, -1.8, 1.2, 2.62, .8, 1); win(g, 1.8, 1.2, 2.62, .8, 1);
      const dr = mesh(G.half, 0x7a4a2a, 0, 0, 2.62, .8, 1.9, .1, g); box(g, 0x7a4a2a, 0, 0, 2.62, 1.6, 1.4, .1);
      box(g, 0xe9dcc6, 0, 0, 3.2, 2.4, .2, 1.1); box(g, 0xe9dcc6, 0, 0, 3.7, 3, .1, .6); for(const x of [-2.8, 2.8]) tree(g, x, 4.2, .8);
    } else {
      // Bobo Tower (and at the next level a twin tower with a sky bridge)
      const tower = (p, x, h) => { const t = new THREE.Group(); t.position.x = x; p.add(t);
        box(t, 0xf3f6fb, 0, 0, 0, 6.4, 3, 6.4); box(t, 0x8fd3ff, 0, 0, 3.22, 3, 2.4, .05);
        box(t, 0x9fd4f5, 0, 3, 0, 4.6, h, 4.6); for(let y = 3 + 1.6; y < 3 + h; y += 1.6) box(t, 0xffffff, 0, y, 0, 4.7, .14, 4.7);
        box(t, 0xffffff, 0, 3 + h, 0, 5, .4, 5); cyl(t, 0xdfe6ee, 0, 3.4 + h, 0, .08, 2.6); sph(t, 0xffd23f, 0, 6.2 + h, 0, .35); return t; };
      tower(g, 0, lv >= 7 ? 30 : 22);
      if(lv >= 7){ tower(g, P, 24); box(g, 0xf3f6fb, P / 2, 21, 0, 5.6, 1.2, 2); for(let i = 0; i < 4; i++) win(g, 2.8 + i * 1.5, 21.4, 1.02, .9, .5); }
    }
    return g;
  }
  function buildGarden(lv, rideLv){
    const g = new THREE.Group();
    if(lv >= 1) for(const x of [-3.6, 3.6]){ // flower beds in front of the studio
      const f = part(g, 'bed' + x, x, 4.45); box(f, 0x9a6a3e, 0, 0, 0, 1.6, .25, .7); for(let i = 0; i < 4; i++) sph(f, i % 2 ? 0xff8fb8 : 0xffffff, -.55 + i * .37, .38, 0, .16);
    }
    if(lv >= 2) for(const [x, z] of [[-3.9, 6.4], [3.9, 6.4]]) tree(part(g, 'tree' + x, x, z), 0, 0, .9);
    if(lv >= 3){ // fountain in the front yard
      const f = part(g, 'fountain', 0, P + .5);
      cyl(f, 0xc9cfd8, 0, 0, 0, 2, .5); cyl(f, 0x8fd3ff, 0, .05, 0, 1.75, .5); cyl(f, 0xc9cfd8, 0, .5, 0, .25, 1.2); cyl(f, 0xc9cfd8, 0, 1.6, 0, .8, .2); cyl(f, 0x8fd3ff, 0, 1.65, 0, .65, .2);
      g.userData.spout = sph(f, 0xbfe8ff, 0, 2.1, 0, .25);
    }
    if(lv >= 4){ // duck pond
      const p = part(g, 'pond', -P, P);
      cyl(p, 0xc9cfd8, 0, 0, 0, 3.6, .2); cyl(p, 0x6cc4ff, 0, .02, 0, 3.3, .22); for(const [x, z] of [[-1, .6], [1.1, -.4], [.2, 1.5]]){ sph(p, 0xffd84a, x, .38, z, .26, .2, .32); sph(p, 0xffd84a, x, .62, z + .22, .15); mesh(G.cone, 0xff9a3c, x, .6, z + .42, .06, .14, .06, p).rotation.x = Math.PI / 2; }
      for(const [x, z] of [[-2.8, -2.6], [2.9, 2.4]]) sph(p, 0x5fbf5a, x, .3, z, .6, .5, .6);
    }
    if(lv >= 5){ // little fun park: a ferris wheel and a merry-go-round
      const p = part(g, 'park', P, P);
      for(const sx of [-1, 1]){ const l = box(p, 0xdfe6ee, sx * 1.2, 0, -1, .2, 5.6, .2); l.rotation.z = sx * .22; }
      const wh = new THREE.Group(); wh.position.set(0, 5, -1); p.add(wh); mesh(G.torus, 0xffffff, 0, 0, 0, 3, 3, 2, wh);
      for(let i = 0; i < 8; i++){ const a = i / 8 * Math.PI * 2; const sp = mesh(G.box, 0xffffff, Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0, .08, 3, .08, wh); sp.rotation.z = a + Math.PI / 2;
        const cab = new THREE.Group(); cab.position.set(Math.cos(a) * 3, Math.sin(a) * 3, 0); box(cab, 0xff8fb1, 0, -.7, 0, .7, .6, .7); cyl(cab, 0xffffff, 0, -.1, 0, .03, .3); wh.add(cab); }
      g.userData.wheel = wh; g.userData.cabins = wh.children.filter(c => c.isGroup);
      const mg = new THREE.Group(); mg.position.set(-2.2, 0, 2.6); p.add(mg); cyl(mg, 0xfff1d6, 0, 0, 0, 1.8, .3); for(let i = 0; i < 6; i++){ const a = i / 6 * Math.PI * 2; cyl(mg, 0xffffff, Math.cos(a) * 1.4, .3, Math.sin(a) * 1.4, .05, 1.8); sph(mg, 0xff8fb1, Math.cos(a) * 1.4, .9, Math.sin(a) * 1.4, .28, .22, .4); }
      mesh(G.cone, 0xff8fb1, 0, 2.6, 0, 2.1, 1.2, 2.1, mg); cyl(mg, 0xffffff, 0, 2.0, 0, 2, .12); g.userData.merry = mg;
    }
    if(lv >= 6 || rideLv >= 5){ // water on the west edge: a little dock, or (with the lake) a big lake with an island
      const w = part(g, lv >= 6 ? 'lake' : 'dock', -2 * P, 0);
      if(lv >= 6){ cyl(w, 0x6cc4ff, 0, -.05, 0, 4.8, .25); cyl(w, 0xf2dfa8, 1.4, 0, -1.6, 1.4, .4); tree(w, 1.4, -1.6, .75); }
      else box(w, 0x6cc4ff, 0, -.05, 0, 7, .25, 6);
      box(w, 0xb07a4a, 3.6, .1, 2.2, 2.4, .15, 1);
    }
    return g;
  }
  function buildCams(lv){
    const g = new THREE.Group(), d = stuDim(0), z = 2.1;
    const tripod = (p, x, z2, h) => { for(const a of [0, 2.1, 4.2]){ const l = box(p, 0x4a5368, x + Math.cos(a) * .25, 0, z2 + Math.sin(a) * .25, .05, h, .05); l.rotation.set(Math.sin(a) * .15, 0, -Math.cos(a) * .15); } };
    const bigCam = (p, x, y, z2, s = 1) => { const c = new THREE.Group(); c.position.set(x, y, z2); p.add(c); box(c, 0x34394a, 0, 0, 0, .5 * s, .4 * s, .7 * s); const l = cyl(c, 0x22252f, 0, -.05, -.45 * s, .17 * s, .3 * s); l.rotation.x = Math.PI / 2; l.position.set(0, .2 * s, -.42 * s); box(c, 0x4a5368, 0, .4 * s, .1, .2 * s, .12 * s, .3 * s); return c; };
    g.userData.rec = null;
    if(lv === 1){ tripod(g, 0, z, 1.2); box(g, 0x34394a, 0, 1.15, z, .3, .5, .06); g.userData.rec = sph(g, 0xff3b4f, .1, 1.72, z, .05); }
    if(lv === 2 || lv === 3){ tripod(g, 0, z, 1.1); bigCam(g, 0, 1.1, z); g.userData.rec = sph(g, 0xff3b4f, .2, 1.6, z + .1, .06); }
    if(lv >= 3) for(const s of [-1, 1]){ const L = new THREE.Group(); L.position.set(s * 2, 0, 1); g.add(L); tripod(L, 0, 0, 2); const b = box(L, 0x34394a, 0, 2, 0, .8, .7, .3); b.rotation.y = s * .6; const f = box(L, 0xfffbe0, 0, 2.05, 0, .7, .6, .05); f.rotation.y = s * .6; f.material = basic(0xfffbe0); f.position.z = .17; f.position.x = -s * .1; }
    if(lv === 4 || lv === 6){ for(const x of [-.3, .3]) box(g, 0x8a9aae, x, 0, z + .3, .08, .08, 4).rotation.y = Math.PI / 2; const cg = new THREE.Group(); cg.position.z = z + .3; g.add(cg); box(cg, 0x4a5368, 0, .08, 0, .8, .2, .7); tripod(cg, 0, 0, 1.2); bigCam(cg, 0, 1.2, 0); g.userData.rail = cg; g.userData.rec = sph(cg, 0xff3b4f, .2, 1.7, .1, .06); }
    if(lv >= 5){ const cr = new THREE.Group(); cr.position.set(2.6, 0, 2.8); g.add(cr); cyl(cr, 0x4a5368, 0, 0, 0, .5, .4); cyl(cr, 0xffc23d, 0, .4, 0, .15, 2.2);
      const arm = new THREE.Group(); arm.position.y = 2.6; cr.add(arm); const a = box(arm, 0xffc23d, -1.3, 0, 0, 4.4, .16, .16); bigCam(arm, -3.3, -.6, 0, 1); box(arm, 0x34394a, 1.2, -.3, 0, .6, .6, .6); g.userData.crane = arm; }
    if(lv >= 6){ const dr = new THREE.Group(); dr.position.set(0, 3.2, 1.6); g.add(dr); box(dr, 0xf3f6fb, 0, 0, 0, .6, .18, .6); for(const [x, z2] of [[-.45, -.45], [.45, -.45], [-.45, .45], [.45, .45]]){ cyl(dr, 0x34394a, x, .05, z2, .03, .12); const pr = box(dr, 0x4a5368, x, .17, z2, .5, .02, .06); dr.userData[x + ',' + z2] = pr; } sph(dr, 0x22252f, 0, -.12, .25, .1); g.userData.drone = dr; g.userData.props = Object.values(dr.userData); }
    if(lv >= 7){ const dl = new THREE.Group(); dl.position.set(-1.2, 0, z + .2); g.add(dl); box(dl, 0x4a5368, 0, .2, 0, 1.2, .2, 1.4); for(const [x, z2] of [[-.5, -.6], [.5, -.6], [-.5, .6], [.5, .6]]) wheel(dl, x, .15, z2, .15, .1); cyl(dl, 0x4a5368, 0, .3, 0, .1, 1); const bc = bigCam(dl, 0, 1.3, 0, 1.4); bc.rotation.y = .35; g.userData.rec = sph(dl, 0xff3b4f, .3, 2, .1, .07); }
    return g;
  }
  function buildGear(gear, stuLv){
    const g = new THREE.Group(), d = stuDim(stuLv), hw = d.half;
    if(gear.desk){ const k = part(g, 'desk' + stuLv, hw - 1.15, -hw + 1.2); box(k, 0xd29a62, 0, .82, 0, 1.8, .1, .9); for(const [dx, dz] of [[-.8, -.35], [.8, -.35], [-.8, .35], [.8, .35]]) box(k, 0xb67b4a, dx, .16, dz, .08, .66, .08);
      if(gear.pc){ const c = part(k, 'pc', -.2, -.15); box(c, 0x4a5368, 0, .92, 0, .1, .25, .1); box(c, 0x34394a, 0, 1.15, -.05, 1, .65, .07); box(c, basic(0x8fd3ff), 0, 1.2, -.01, .9, .55, .02); }
      if(gear.mic){ const m = part(k, 'mic', .6, .1); cyl(m, 0x4a5368, 0, .92, 0, .02, .45); sph(m, 0x5a6478, 0, 1.45, 0, .1, .16, .1); } }
    if(gear.green) box(part(g, 'green' + stuLv, 0, -hw + .3), 0x45c46a, 0, .4, 0, Math.min(4.2, hw * 1.5), 2.4, .06);
    if(gear.edit){ const e = part(g, 'edit' + stuLv, -hw - 1.25, 1); box(e, 0x5a6478, 0, 0, 0, 2.2, 2.4, 2.2); box(e, 0x8a5a34, 1.12, 0, .3, .05, 1.8, .8); box(e, basic(0x8fd3ff), 0, 1.4, 1.12, 1.4, .7, .04); }
    if(gear.wall){ const sy = stuLv >= 3 ? 6.5 : d.h + .3, sz = stuLv >= 3 ? -hw - 1.1 : -hw; const w = part(g, 'wall' + stuLv, 0, sz, sy);
      for(const s of [-1, 1]) box(w, 0x4a5368, s * 2.6, -sy, -.2, .25, sy, .25); box(w, 0x34394a, 0, 0, 0, 6, 3.4, .3);
      box(w, basic(0x9fdcff), 0, .15, .16, 5.6, 3.1, .02); sph(w, basic(0x7fd36b), 0, .2, .2, 2.8, .9, .02); sph(w, basic(0xffe066), 1.6, 2.4, .2, .45, .45, .02); }
    return g;
  }
  function buildShelf(n, stuLv){
    const g = new THREE.Group(); if(!n) return g; const hw = stuDim(stuLv).half;
    box(g, 0xc48b58, -hw * .45, 2.0, -hw + .3, 2.2, .08, .4);
    for(let i = 0; i < n; i++){ const x = -hw * .45 - .95 + (i % 9) * .24, y = 2.08 + Math.floor(i / 9) * .45; const big = i === n - 1 && n >= 11;
      cyl(g, 0xd69a00, x, y, -hw + .3, .07, .06); cyl(g, 0xffc23d, x, y + .06, -hw + .3, .03, .1); const c = mesh(G.cone, 0xffd23f, x, y + .26, -hw + .3, big ? .13 : .09, big ? -.2 : -.14, big ? .13 : .09, g); }
    return g;
  }
  function buildProp(id){
    const g = new THREE.Group(); g.position.set(1.45, 0, .5);
    const table = () => { box(g, 0xc48b58, 0, .7, 0, .9, .08, .6); for(const [x, z] of [[-.38, -.24], [.38, -.24], [-.38, .24], [.38, .24]]) box(g, 0xa8754a, x, 0, z, .06, .7, .06); };
    if(id === 'cook'){ table(); cyl(g, 0x8fa0b4, 0, .78, 0, .25, .28); g.userData.steam = [0, 1, 2].map(i => sph(g, 0xffffff, -.1 + i * .1, 1.2, 0, .08)); }
    else if(id === 'draw'){ for(const [x, r] of [[-.25, .15], [.25, -.15]]){ const l = box(g, 0xa8754a, x, 0, 0, .05, 1.4, .05); l.rotation.z = r; } const c = box(g, 0xffffff, 0, .7, .05, .8, .65, .04); box(g, 0x7fd36b, 0, .72, .08, .74, .2, .01); sph(g, 0xffc23d, .22, 1.18, .08, .07, .07, .01); }
    else if(id === 'plant'){ cyl(g, 0xd9744a, 0, 0, 0, .22, .35); const st = cyl(g, 0x4fa04a, 0, .35, 0, .03, .6); g.userData.plant = st; g.userData.flower = sph(g, 0xffd23f, 0, 1, 0, .12); }
    else if(id === 'animals'){ box(g, 0xa8754a, 0, 0, 0, .7, .35, .5); g.userData.chick = sph(g, 0xffd84a, 0, .5, 0, .17); }
    else if(id === 'build'){ g.userData.blocks = [0, 1, 2, 3, 4, 5].map(i => box(g, i % 2 ? 0xb67b4a : 0xd29a62, (i % 2 ? .08 : -.08), i * .2, 0, .45, .2, .3)); }
    else if(id === 'science'){ table(); cyl(g, 0xbfe8ff, -.15, .78, 0, .1, .3); sph(g, 0x8fd3ff, .2, .9, 0, .14); cyl(g, 0xdfe6ee, .2, 1.0, 0, .04, .2); }
    else if(id === 'sport'){ g.userData.ball = sph(g, 0xffffff, 0, .25, 0, .25); sph(g, 0x34394a, 0, .25, .2, .08, .08, .06); }
    else if(id === 'travel'){ box(g, 0x2fae8a, 0, 0, 0, .7, .55, .3); box(g, 0x34394a, 0, .55, 0, .3, .1, .05); }
    else if(id === 'stars'){ for(const a of [0, 2.1, 4.2]){ const l = box(g, 0x4a5368, Math.cos(a) * .2, 0, Math.sin(a) * .2, .04, .8, .04); l.rotation.set(Math.sin(a) * .2, 0, -Math.cos(a) * .2); } const t = cyl(g, 0x34479a, 0, .8, 0, .12, .9); t.rotation.x = -.9; t.position.set(0, 1.0, -.1); }
    return g;
  }

  /* ---------- the live state ---------- */
  const world = new THREE.Group(); scene.add(world);
  const slots = {};          // key → { key, obj }
  const popping = [];
  function popIn(o, list){ o.userData.pop = 0; o.scale.setScalar(.001); popping.push(o); if(list) list.push(o); }
  function setSlot(name, key, make, popList){
    const s = slots[name];
    if(s && s.key === key) return s.obj;
    const before = new Set();
    if(s && s.obj){ s.obj.traverse(o => { if(o.userData.part) before.add(o.userData.part); }); world.remove(s.obj); unbake(s.obj); }
    const obj = make(); world.add(obj);
    const ud = obj.userData, keep = [];
    for(const k in ud){ const v = ud[k]; if(v && v.isObject3D) keep.push(v); else if(Array.isArray(v)) v.forEach(x => x && x.isObject3D && keep.push(x)); }
    bake(obj, keep); keep.forEach(k => bake(k, keep));   // moving pieces are merged inside themselves too
    if(s){
      // only what is new pops in; pieces that were already there stay put
      const walk = o => { for(const c of o.children){ if(c.userData.part){ if(!before.has(c.userData.part)) popIn(c, popList); else walk(c); } } };
      let anyPart = false; obj.traverse(o => { if(o.userData.part) anyPart = true; });
      if(anyPart) walk(obj); else popIn(obj, popList);
    }
    slots[name] = { key, obj }; return obj;
  }
  const pal = (opt.palette && opt.palette()) || { color:'#9b6bff', light:'#d2bcff', belly:'#b993ff' };
  const bobo = fluffy({ color:new THREE.Color(pal.color).getHex(), light:new THREE.Color(pal.light).getHex(), belly:new THREE.Color(pal.belly).getHex() }, { horns:true });
  bobo.position.set(0, .16, 0); world.add(bobo);
  const phone = new THREE.Group(); box(phone, 0x34394a, 0, 0, 0, .3, .5, .06); const phoneScr = box(phone, 0x6cc4ff, 0, .04, .035, .24, .42, .01); phone.position.set(.98, .95, .45); phone.rotation.y = Math.PI; bobo.add(phone);
  const phoneRec = sph(phone, 0xff3b4f, .08, .56, 0, .05);
  const FR = {
    editor:{ pal:{ color:0x4fc98a, light:0xbdf0d3, belly:0x86e0ae }, acc(f){ const b = f.userData.body; mesh(G.arc, 0x34394a, 0, .15, 0, .92, .92, .5, b); for(const s of [-1, 1]) sph(b, 0x34394a, s * .9, .1, 0, .16, .24, .2); } },
    cam:{ pal:{ color:0xff9a45, light:0xffd8b0, belly:0xffbb7a }, acc(f){ const b = f.userData.body; mesh(G.half, 0x3f86d8, 0, .62, 0, .55, .38, .55, b); const c = new THREE.Group(); c.position.set(.75, .1, .55); b.add(c); box(c, 0x34394a, 0, 0, 0, .4, .32, .5); f.userData.rec = sph(c, 0xff3b4f, .12, .36, .1, .05); } },
    planner:{ pal:{ color:0x5aa8ff, light:0xcfe6ff, belly:0x9ccbff }, acc(f){ const b = f.userData.body; box(b, 0xc48b58, .7, -.5, .6, .45, .6, .05); box(b, 0xffffff, .7, -.45, .63, .38, .48, .01); } },
    crew:{ pal:{ color:0xffc23d, light:0xfff1c2, belly:0xffdb80 }, acc(f){ const b = f.userData.body; mesh(G.half, 0xffffff, 0, .62, 0, .5, .3, .5, b); } }
  };
  const FPOS = { editor:[2.9, 2.4, -.4], cam:[-1.6, 2.6, .5], planner:[3.2, 4.1, -.8], crew:[-3.4, 4.2, .7] };
  const friends = {}, pets = {};
  let avoid = [];
  let state = { topic:'', studio:-1 }, yardBounds = { x0:-3.5, x1:3.5, z0:1.5, z1:4.5 };

  function sync(s){
    const pop = [];
    const list = ownedPlots(s), n = list.length, water = new Set(); if((s.garden | 0) >= 6 || (s.ride | 0) >= 5) water.add('-2,0');
    const plotKey = list.map(q => q.join(',')).join(';') + '|' + (s.garden | 0) + '|' + [...water].join();
    if(state.plotKey !== plotKey){
      // plots that are no longer owned (a new game) go away
      const own = new Set(list.map(q => q[0] + ',' + q[1])); for(const [k, t] of tiles) if(!own.has(k)){ land.remove(t); tiles.delete(k); }
      pop.push(...buildPlots(list, s.garden | 0, water, !!state.ready)); state.plotKey = plotKey;
    }
    const stu = s.studio | 0;
    setSlot('studio', 'st' + stu, () => buildStudio(stu), pop);
    setSlot('home', 'h' + (s.home | 0), () => buildHome(s.home | 0), pop);
    setSlot('garden', 'g' + (s.garden | 0) + '|' + ((s.ride | 0) >= 5 ? 1 : 0), () => buildGarden(s.garden | 0, s.ride | 0), pop);
    setSlot('cams', 'c' + (s.cam | 0), () => buildCams(s.cam | 0), pop);
    const gk = 'g' + Object.keys(s.gear || {}).sort().join() + '|' + stu;
    setSlot('gear', gk, () => buildGear(s.gear || {}, stu), pop);
    const nt = (s.ms | 0) + (s.cms | 0);
    setSlot('shelf', 'sh' + nt + '|' + stu, () => buildShelf(nt, stu), []);
    // rides: everything up to the level stays parked on the west plot (boat on the water, helicopter on its pad, balloon up high)
    const rl = s.ride | 0;
    setSlot('rides', 'r' + rl, () => {
      const g = new THREE.Group();
      if(rl >= 1) box(part(g, 'lot', -P, 0), 0xd8d2c4, 0, 0, 0, 7.4, .08, 7.4);
      const put = (name, make, x, z, ry, y = 0) => { const k = part(g, name, x, z, y); const v = make(k); v.rotation.y = ry; return v; };
      if(rl >= 1) put('bike', RIDE.bike, -P + 2.6, 2.2, .3);
      if(rl >= 2) put('scooter', RIDE.scooter, -P + 1.5, 2.4, .3);
      if(rl >= 3){ const c = put('car', RIDE.car, -P - 1.6, 1.4, .15); shadow(c, 0, 0, 1.8); }
      if(rl >= 4) put('bus', RIDE.bus, -P + 1.2, -1.6, Math.PI / 2);
      if(rl >= 5) g.userData.boat = put('boat', RIDE.boat, -2 * P + .5, 1.2, 0);
      if(rl >= 6){ const pad = part(g, 'heli', 0, 2 * P); cyl(pad, 0x8a9aae, 0, 0, 0, 3.6, .1); box(pad, 0xffffff, -.8, .1, 0, .3, .02, 2.2); box(pad, 0xffffff, .8, .1, 0, .3, .02, 2.2); box(pad, 0xffffff, 0, .1, 0, 1.6, .02, .3); const h = RIDE.heli(pad); h.rotation.y = .8; g.userData.heli = h; }
      if(rl >= 7) g.userData.balloon = put('balloon', RIDE.balloon, -P, -P, 0, 14);
      return g;
    }, pop);
    // pets and friends: one each, added when bought
    for(const id in PET){
      const own = !!(s.pets && s.pets[id]);
      if(own && !pets[id]){ const p = PET[id](); p.sh = shadow(p.g, 0, 0, .45 * (p.h || 1)); bake(p.g, [...p.L, ...(p.wings || []), p.wag, p.sh]); world.add(p.g); p.id = id; p.x = rnd2(yardBounds.x0, yardBounds.x1); p.z = rnd2(yardBounds.z0, yardBounds.z1); p.tx = p.x; p.tz = p.z; p.wait = 1; p.jump = 0; p.cd = 0; p.ph = Math.random() * 6; if(state.ready) popIn(p.g, pop); pets[id] = p; }
      if(!own && pets[id]){ world.remove(pets[id].g); delete pets[id]; }
    }
    for(const id in FR){
      const own = !!(s.help && s.help[id]);
      if(own && !friends[id]){
        const make = () => { const f = fluffy(FR[id].pal, { r:id === 'crew' ? .5 : .62 }); FR[id].acc(f); bake(f.userData.body, [f.userData.smile, f.userData.open, f.userData.rec]); return f; };
        const g = new THREE.Group(); const [x, z, ry] = FPOS[id]; g.position.set(x, .16, z); g.rotation.y = ry;
        if(id === 'crew'){ for(const [dx, dz] of [[0, 0], [1.1, .3], [-.4, 1]]){ const f = make(); f.position.set(dx, 0, dz); g.add(f); } } else g.add(make());
        if(state.ready) popIn(g, pop); world.add(g); friends[id] = { g, jump:0, cd:0 };
      }
      if(!own && friends[id]){ world.remove(friends[id].g); delete friends[id]; }
    }
    // Bobo's hat, the topic prop and where pets can walk
    if(state.topic !== s.topic){ setHat(bobo, s.topic); state.topic = s.topic; }
    setSlot('prop', 'p' + s.topic, () => buildProp(s.topic), pop);
    phone.visible = (s.cam | 0) === 0;
    const front = list.some(q => q[0] === 0 && q[1] === 1);
    avoid = [{ x:0, z:.2, r:1.4 }, { x:0, z:2.1, r:.7 }]; if((s.garden | 0) >= 3) avoid.push({ x:0, z:P + .5, r:2.5 });
    yardBounds = front ? { x0:-4.2, x1:4.2, z0:2.2, z1:P + 4 } : { x0:-3.2, x1:3.2, z0:1.8, z1:stuDim(stu).half + 1.6 };
    frameWanted(s, list);
    state.ready = true;
    // where new things appeared (for sparkles), in screen pixels
    return pop.map(o => { o.updateMatrixWorld(true); const c = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld); return toScreen(c.x, c.y + 1.5, c.z); });
  }
  const rnd2 = (a, b) => a + Math.random() * (b - a);

  /* ---------- camera: orbit around the land, framing it as it grows ---------- */
  const cam = { yaw:.55, pitch:.5, zoom:1, tx:0, ty:1, tz:0, dist:12, want:{ tx:0, ty:1, tz:0, dist:12 }, auto:0 };
  let VW = 1, VH = 1, view = { x:0, y:0, w:1, h:1 }, maxH = 3;
  function frameWanted(s, list){
    const hl = s.home | 0; maxH = hl >= 7 ? 36 : hl >= 6 ? 28 : hl >= 5 ? 9 : 5;
    if(list.length === 1){ cam.want = { tx:0, ty:1.2, tz:.2, r:3.6 }; return; }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for(const [a, b] of list){ x0 = Math.min(x0, a * P - P / 2); x1 = Math.max(x1, a * P + P / 2); z0 = Math.min(z0, b * P - P / 2); z1 = Math.max(z1, b * P + P / 2); }
    const w = x1 - x0, d = z1 - z0;
    // the middle of the land, pulled a bit towards Bobo; the far corners may go off the screen (drag or pinch to see them)
    cam.want = { tx:(x0 + x1) / 2 * .6, ty:Math.min(5, 1 + maxH * .12), tz:(z0 + z1) / 2 * .6 + 1, r:Math.max(5.5, Math.hypot(w, d) * .3, maxH * .5) };
  }
  function setView(r, w, h){
    VW = w; VH = h; view = r;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.setViewOffset(w, h, w / 2 - (r.x + r.w / 2), h / 2 - (r.y + r.h / 2), w, h);
    camera.updateProjectionMatrix();
  }
  function fitDist(R){
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const tv = t * view.h / VH, th = t * view.w / VH;
    return R / Math.min(tv, th * 1.3) * 1.05;   // a narrow (upright) screen may cut the far sides a little
  }
  function placeCamera(dt){
    const k = 1 - Math.exp(-dt * 3), W = cam.want;
    cam.tx = lerp(cam.tx, W.tx, k); cam.ty = lerp(cam.ty, W.ty, k); cam.tz = lerp(cam.tz, W.tz, k);
    const want = fitDist(W.r || 5) * cam.zoom; cam.dist = cam.dist ? lerp(cam.dist, want, k) : want;
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    camera.position.set(cam.tx + Math.sin(cam.yaw) * cp * cam.dist, cam.ty + sp * cam.dist, cam.tz + Math.cos(cam.yaw) * cp * cam.dist);
    camera.lookAt(cam.tx, cam.ty, cam.tz);
    scene.fog.near = cam.dist * 1.3; scene.fog.far = cam.dist * 3.2 + 120;
  }
  function orbit(dx, dy){ cam.yaw -= dx * .008; cam.pitch = clamp(cam.pitch + dy * .005, .22, 1.3); }
  function zoomBy(f){ cam.zoom = clamp(cam.zoom * f, .35, 1.8); }

  /* ---------- every frame ---------- */
  const v3 = new THREE.Vector3();
  let t = 0;
  function tick(dt, st){
    t += dt;
    placeCamera(dt);
    clouds.rotation.y += dt * .004;
    // pop-in of new things and plots
    for(let i = popping.length - 1; i >= 0; i--){ const o = popping[i], u = o.userData; u.pop = Math.min(1, u.pop + dt * 2.2); o.scale.setScalar(Math.max(.001, easeBack(u.pop))); if(u.pop >= 1){ o.scale.setScalar(1); popping.splice(i, 1); } }
    for(const tl of tiles.values()){ const u = tl.userData; if(u.pop < 1){ u.pop = Math.min(1, u.pop + dt * 1.8); tl.position.y = u.base - (1 - easeBack(u.pop)) * 2; } }
    // Bobo
    const u = bobo.userData, sq = 1 + Math.sin(t * 3) * .03 + st.boboSq * .12;
    u.body.scale.set(u.r / Math.sqrt(sq), u.r * sq, u.r / Math.sqrt(sq));
    bobo.rotation.y = .4 + (st.topicAnim > 0 ? Math.sin(st.topicAnim * Math.PI) * Math.PI * 2 : Math.sin(t * .7) * .15);
    u.smile.visible = !st.film; u.open.visible = st.film;
    phoneRec.visible = st.rec && Math.floor(t * 4) % 2 === 0;
    const cs = slots.cams && slots.cams.obj.userData;
    if(cs){ if(cs.rec) cs.rec.visible = st.rec && Math.floor(t * 4) % 2 === 0; if(cs.rail) cs.rail.position.x = Math.sin(t * .5) * 1.4; if(cs.crane) cs.crane.rotation.y = Math.sin(t * .35) * .6 - .2;
      if(cs.drone){ cs.drone.position.set(Math.sin(t * .6) * 2.4, 3.2 + Math.sin(t * 1.7) * .2, 1.6 + Math.cos(t * .6) * 1.2); cs.drone.rotation.y = Math.PI + Math.sin(t * .6); cs.props.forEach(pr => { pr.rotation.y = t * 30; }); } }
    const gd = slots.garden && slots.garden.obj.userData;
    if(gd){ if(gd.spout) gd.spout.position.y = 2.1 + Math.abs(Math.sin(t * 3)) * .3; if(gd.wheel) gd.wheel.rotation.z = t * .25; if(gd.cabins) gd.cabins.forEach(c => { c.rotation.z = -t * .25; }); if(gd.merry) gd.merry.rotation.y = t * .5; }
    const rd = slots.rides && slots.rides.obj.userData;
    if(rd){ if(rd.boat){ rd.boat.position.y = Math.sin(t * 1.3) * .08; rd.boat.rotation.z = Math.sin(t * 1.1) * .05; } if(rd.heli) rd.heli.userData.rot.rotation.y = t * 1.5; if(rd.balloon) rd.balloon.position.y = 14 + Math.sin(t * .4) * 1.2; }
    const pr = slots.prop && slots.prop.obj.userData;
    if(pr){ if(pr.steam) pr.steam.forEach((s, i) => { const p = (t * .6 + i / 3) % 1; s.position.y = 1.15 + p * .9; s.scale.setScalar(.06 + p * .1); });
      if(pr.plant){ const gr = .4 + .6 * ((st.propStep % 10) / 9); pr.plant.scale.y = .6 * gr; pr.plant.position.y = .35 + .3 * gr; pr.flower.position.y = .35 + .6 * gr; pr.flower.visible = gr > .7; }
      if(pr.chick) pr.chick.position.y = .5 + (st.film ? Math.abs(Math.sin(t * 10)) * .15 : 0);
      if(pr.blocks) pr.blocks.forEach((b, i) => { b.visible = i <= st.propStep % 6; });
      if(pr.ball) pr.ball.position.y = .25 + Math.abs(Math.sin(t * 3)) * (st.film ? .5 : .1); }
    // pets wander in the yard
    for(const id in pets){
      const p = pets[id]; p.jump = Math.max(0, p.jump - dt * 2.2); p.cd = Math.max(0, p.cd - dt); p.ph += dt;
      if(p.fly){
        const a = t * .5; p.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * Math.sin(t * 14) * .6; }); p.x = Math.cos(a) * 2.6; p.z = .8 + Math.sin(a) * 2; p.g.position.set(p.x, 2.6 + Math.sin(t * 2) * .2 + Math.sin(p.jump * Math.PI) * 1, p.z); p.g.rotation.y = -a; p.sh.visible = false;
        continue;
      }
      if(p.wait > 0){ p.wait -= dt; if(p.wait <= 0){ p.tx = rnd2(yardBounds.x0, yardBounds.x1); p.tz = rnd2(yardBounds.z0, yardBounds.z1); } }
      else {
        const dx = p.tx - p.x, dz = p.tz - p.z, dd = Math.hypot(dx, dz), sp = (p.slow ? .35 : id === 'pony' ? 1.1 : .8) * dt;
        if(dd < .1){ p.wait = rnd2(1, 4); } else { p.x += dx / dd * Math.min(sp, dd); p.z += dz / dd * Math.min(sp, dd); p.g.rotation.y = Math.atan2(dx, dz); }
      }
      // keep clear of Bobo, the camera and the fountain
      for(const o of avoid){ const ox = p.x - o.x, oz = p.z - o.z, od = Math.hypot(ox, oz); if(od < o.r){ const k = o.r / Math.max(.01, od); p.x = o.x + ox * k; p.z = o.z + oz * k; if(p.wait <= 0) p.wait = .2; } }
      const moving = p.wait <= 0, hop = p.hop && moving ? Math.abs(Math.sin(p.ph * 8)) * .15 : 0;
      p.g.position.set(p.x, .16 + Math.sin(p.jump * Math.PI) * .9 + hop, p.z);
      p.L.forEach((l, i) => { l.rotation.x = moving ? Math.sin(p.ph * 10 + (i % 2 ? 0 : Math.PI) + (i > 1 ? Math.PI : 0)) * .5 : 0; });
      if(p.wag) p.wag.rotation.z = Math.sin(t * 12) * .5;
    }
    for(const id in friends){ const f = friends[id]; f.jump = Math.max(0, f.jump - dt * 2.2); f.g.position.y = .16 + Math.sin(f.jump * Math.PI) * .7; f.g.children.forEach((c, i) => { if(c.userData.body) c.userData.body.position.y = c.userData.r * (1 + Math.sin(t * 3 + i) * .02); if(c.userData.rec) c.userData.rec.visible = st.rec && Math.floor(t * 4) % 2 === 1; }); }
    renderer.render(scene, camera);
  }

  /* ---------- screen helpers ---------- */
  function toScreen(x, y, z){ v3.set(x, y, z).project(camera); return { x:(v3.x + 1) / 2 * VW, y:(1 - v3.y) / 2 * VH, z:v3.z }; }
  function boboScreen(dy = 2.1){ return toScreen(bobo.position.x, bobo.position.y + dy, bobo.position.z); }
  function radiusPx(x, y, z, r){ const a = toScreen(x, y, z), b = toScreen(x, y + r, z); return Math.max(26, Math.abs(a.y - b.y)); }
  function pick(sx, sy){
    let best = null, bd = 1e9;
    for(const id in pets){ const p = pets[id], gp = p.g.position, c = toScreen(gp.x, gp.y + .4, gp.z), d = Math.hypot(c.x - sx, c.y - sy), r = radiusPx(gp.x, gp.y + .4, gp.z, .7); if(d < r && d < bd){ bd = d; best = { kind:'pet', id, x:c.x, y:c.y }; } }
    for(const id in friends){ const g = friends[id].g, c = toScreen(g.position.x, .8, g.position.z), d = Math.hypot(c.x - sx, c.y - sy), r = radiusPx(g.position.x, .8, g.position.z, .7); if(d < r && d < bd){ bd = d; best = { kind:'friend', id, x:c.x, y:c.y }; } }
    return best;
  }
  function poke(kind, id){ const o = kind === 'pet' ? pets[id] : friends[id]; if(o && o.jump <= 0){ o.jump = 1; return true; } return false; }
  function setQuality(f){ dpr = clamp(f, 1, 1.5); renderer.setPixelRatio(dpr); renderer.setSize(VW, VH, false); }
  function info(){
    let meshes = 0; scene.traverse(o => { if(o.isMesh) meshes++; });
    const cnt = o => { let n = 0; o.traverse(c => { if(c.isMesh && c.visible) n++; }); return n; };
    const parts = { land:cnt(land), clouds:cnt(clouds), world:cnt(world), bobo:cnt(bobo) };
    for(const k in slots) parts[k] = cnt(slots[k].obj); for(const k in pets) parts['pet_' + k] = cnt(pets[k].g); for(const k in friends) parts['fr_' + k] = cnt(friends[k].g);
    return { parts, plots:plotsShown, plotList:plotList.map(q => q.join(',')), slots:Object.fromEntries(Object.entries(slots).map(([k, v]) => [k, v.key])), pets:Object.keys(pets), friends:Object.keys(friends), meshes, calls:renderer.info.render.calls, dpr };
  }
  return { sync, tick, setView, orbit, zoomBy, pick, poke, toScreen, boboScreen, setQuality, info, get dpr(){ return dpr; } };
}
