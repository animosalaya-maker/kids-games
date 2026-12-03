/* «بلدة بوبو» — our own city (x → east, z → south; north = −z). About 420 × 420 m.
   Layout: a wide main boulevard (z = 0) with a downtown strip of glass-front shops on both sides; a pedestrian plaza with a fountain
   north of it; the civic row (hospital, police, fire station, school) on the north road; the airport and a football field beyond it;
   a playground park and a picnic garden behind the shops; two long residential streets (20 houses, 5 styles); a beach and the sea in the south.
   Everything you can walk into is built in a local frame (front = local +z) and turned to face its street.
   Draw calls are kept low: static geometry is merged into a few layers (the big casters in 105 m chunks so far ones are culled),
   every roof / upper storey sits in one "hideable" layer (a per-vertex building id + one uniform hides the one you are inside),
   all house walls share one paintable mesh, all shop signs share one texture atlas, trees / palms / lamps are instanced. */
export function makeTown(THREE, C, scene, T){
  const { Merge, G, MAT } = C;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const WORLD = 210, SEA = 172;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
  const UPV = new THREE.Vector3(0, 1, 0);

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

  /* ---------- materials and layers ---------- */
  const HIDE = { value:-1 };                       // the building id whose roof / upper storeys are hidden (the one I am inside)
  function hideable(mat){
    mat.onBeforeCompile = sh => {
      sh.uniforms.uHide = HIDE;
      sh.vertexShader = 'attribute float hid;\nuniform float uHide;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nif(abs(hid - uHide) < .5) transformed = vec3(0.0);');
    };
    mat.customProgramCacheKey = () => 'hid' + mat.type;
    return mat;
  }
  const ROOFMAT = hideable(new THREE.MeshLambertMaterial({ vertexColors:true }));
  const ROOFDEPTH = hideable(new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking }));
  const winMat = hideable(new THREE.MeshLambertMaterial({ vertexColors:true, emissive:0xffd890, emissiveIntensity:0 }));
  const neonMat = new THREE.MeshBasicMaterial({ vertexColors:true, toneMapped:false });
  const glassMat = new THREE.MeshLambertMaterial({ color:0x9fd2ec, transparent:true, opacity:.42, depthWrite:false, emissive:0xffd9a0, emissiveIntensity:0 });
  class Layer{
    constructor(mat, o = {}){ this.mat = mat; this.cs = o.chunk || 0; this.tagged = !!o.tag; this.cast = !!o.cast; this.recv = o.recv !== false; this.depth = o.depth || null; this.map = new Map(); this.tag = 0; this.meshes = []; this.ro = o.ro || 0; }
    at(x, z){ const k = this.cs ? Math.floor((x + 1000) / this.cs) * 1000 + Math.floor((z + 1000) / this.cs) : 0; let m = this.map.get(k); if(!m){ m = new Merge(this.tagged); this.map.set(k, m); } m.tag = this.tag; return m; }
    bake(){ for(const m of this.map.values()){ if(m.empty) continue; const mesh = new THREE.Mesh(m.geometry(), this.mat); mesh.castShadow = this.cast; mesh.receiveShadow = this.recv; mesh.renderOrder = this.ro; if(this.depth) mesh.customDepthMaterial = this.depth; scene.add(mesh); this.meshes.push(mesh); } }
  }
  const CH = 105;
  const RD = new Layer(MAT, { recv:true });                         // ground paint: roads, sidewalks, floors, lines (flat quads)
  const SH = new Layer(MAT, { chunk:CH, cast:true });              // solid static stuff
  const LOW = new Layer(MAT, { chunk:CH });                         // small things that need no shadow
  const ROOF = new Layer(ROOFMAT, { chunk:CH, cast:true, tag:true, depth:ROOFDEPTH });
  const WIN = new Layer(winMat, { tag:true, recv:false });
  const NEON = new Layer(neonMat, { recv:false });
  const GLASS = new Layer(glassMat, { recv:false, ro:2 });
  const one = M => ({ at:() => M });                               // a "layer" that is just one merge (interiors, house walls)
  const HW_M = new Merge(), HWL = one(HW_M);                  // every house wall (paintable per house)

  /* ---------- shape helpers (world) ---------- */
  function bx(L, x0, x1, y0, y1, z0, z1, col, coll, tag){ const a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(z0, z1), d = Math.max(z0, z1); L.at((a + b) / 2, (c + d) / 2).b((a + b) / 2, (y0 + y1) / 2, (c + d) / 2, b - a, y1 - y0, d - c, col); return coll ? addBox(a, b, y0, y1, c, d, tag) : null; }
  /* flat ground paint; long strips are cut into ≤ 20 m pieces (huge triangles lose depth precision on some phones) */
  function quad(L, x0, x1, z0, z1, y, col){
    if(x0 > x1) [x0, x1] = [x1, x0]; if(z0 > z1) [z0, z1] = [z1, z0];
    const nx = Math.ceil((x1 - x0) / 20), nz = Math.ceil((z1 - z0) / 20), dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
    for(let i = 0; i < nx; i++) for(let j = 0; j < nz; j++){ const a = x0 + i * dx, c = z0 + j * dz; L.at(a + dx / 2, c + dz / 2).add(G.plane, a + dx / 2, y, c + dz / 2, dx, dz, 1, -Math.PI / 2, 0, 0, col); }
  }
  function disc(L, x, z, r, y, col, seg){ L.at(x, z).add(seg === 6 ? G.cyl6 : G.cyl, x, y, z, r, .02, r, 0, 0, 0, col); }
  const SPOTS = [];
  const spot = (k, x, y, z, f, o = {}) => { const s = Object.assign({ k, x, y, z, f }, o); SPOTS.push(s); return s; };
  /* local frame: front = local +z, turned to face `side` (s = +z, n = −z, e = +x, w = −x) */
  function frame(x, z, side){
    const th = { s:0, e:Math.PI / 2, n:Math.PI, w:-Math.PI / 2 }[side] || 0, c = Math.round(Math.cos(th)), s = Math.round(Math.sin(th));
    return { x, z, th, c, s, side, p:(lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c] };
  }
  function lb(F, L, lx0, lx1, y0, y1, lz0, lz1, col, coll, tag){ const [ax, az] = F.p(lx0, lz0), [bx2, bz2] = F.p(lx1, lz1); return bx(L, ax, bx2, y0, y1, az, bz2, col, coll, tag); }
  function lq(F, L, lx0, lx1, lz0, lz1, y, col){ const [ax, az] = F.p(lx0, lz0), [bx2, bz2] = F.p(lx1, lz1); quad(L, ax, bx2, az, bz2, y, col); }
  function ls(F, L, geo, lx, y, lz, sx, sy, sz, rx, ry, rz, col){
    const [x, z] = F.p(lx, lz);
    _q.setFromEuler(_e.set(rx, ry, rz)); _q2.setFromAxisAngle(UPV, F.th).multiply(_q); _e.setFromQuaternion(_q2, 'XYZ');
    L.at(x, z).add(geo, x, y, z, sx, sy, sz, _e.x, _e.y, _e.z, col);
  }
  const lspot = (F, k, lx, y, lz, lf, o) => { const [x, z] = F.p(lx, lz); return spot(k, x, y, z, lf + F.th, o); };

  /* ---------- ground ---------- */
  const GRASS = 0x86c95e;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600, 40, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color:GRASS }));
  ground.position.y = -.06; ground.receiveShadow = true; scene.add(ground);

  /* ---------- roads: wide dark asphalt, double yellow centre lines, white dashed lanes, crossings, painted curbs, sidewalks ---------- */
  const ASPH = '#3e4149', SIDEW = '#cfd2d8', SIDEW2 = '#bfc3ca', CURB = '#9a9ea8', YEL = '#ffcc33', WHITE = '#f4f4f4';
  const HR = [ { z:0, hw:8, x0:-206, x1:206, lanes:2, paint:1 }, { z:-112, hw:6, x0:-206, x1:206 }, { z:80, hw:6, x0:-206, x1:206 }, { z:140, hw:6, x0:-206, x1:206 } ];
  const VR = [ { x:-160, hw:6, z0:-112, z1:140 }, { x:160, hw:6, z0:-112, z1:140 }, { x:0, hw:6, z0:0, z1:140 } ];
  const SW = 3.5;                                                    // sidewalk width
  const ROADS = [];
  for(const r of HR) ROADS.push({ x0:r.x0, x1:r.x1, z0:r.z - r.hw, z1:r.z + r.hw, ax:'x', hw:r.hw, c:r.z });
  for(const r of VR) ROADS.push({ x0:r.x - r.hw, x1:r.x + r.hw, z0:r.z0 - (r.z0 === -112 ? 6 : 8), z1:r.z1 + 6, ax:'z', hw:r.hw, c:r.x });
  // crossings: where a vertical road meets a horizontal one
  const XS = [];
  for(const h of HR) for(const v of VR) if(h.z >= v.z0 - .1 && h.z <= v.z1 + .1) XS.push({ x:v.x, z:h.z, hx:v.hw, hz:h.hw });
  const inX = (x, z, m) => XS.some(q => Math.abs(x - q.x) < q.hx + m && Math.abs(z - q.z) < q.hz + m);
  // asphalt + sidewalks
  for(const r of HR){ quad(RD, r.x0, r.x1, r.z - r.hw, r.z + r.hw, .05, ASPH); for(const s of [-1, 1]) quad(RD, r.x0, r.x1, r.z + s * r.hw, r.z + s * (r.hw + SW), .04, SIDEW); }
  for(const r of VR){ const z0 = r.z0 - (r.z0 === -112 ? 6 : 8), z1 = r.z1 + 6; quad(RD, r.x - r.hw, r.x + r.hw, z0, z1, .051, ASPH); for(const s of [-1, 1]) quad(RD, r.x + s * r.hw, r.x + s * (r.hw + SW), z0 - SW, z1 + SW, .041, SIDEW); }
  // downtown: the paving runs up to the shop fronts
  quad(RD, -150, 150, -12.6, -11.5, .04, SIDEW); quad(RD, -150, 150, 11.5, 13.6, .04, SIDEW);
  // sidewalk joints (a tile look) on the downtown stretch
  for(let x = -150; x < 150; x += 3) for(const s of [-1, 1]) quad(RD, x, x + .06, s * 8, s * (8 + SW), .043, SIDEW2);
  // markings: horizontal roads
  function dashesX(z, x0, x1, len, gap, w, col, y = .062){ for(let x = x0; x < x1 - len; x += len + gap){ if(inX(x + len / 2, z, 1.5)) continue; quad(RD, x, x + len, z - w / 2, z + w / 2, y, col); } }
  function dashesZ(x, z0, z1, len, gap, w, col, y = .062){ for(let z = z0; z < z1 - len; z += len + gap){ if(inX(x, z + len / 2, 1.5)) continue; quad(RD, x - w / 2, x + w / 2, z, z + len, y, col); } }
  for(const r of HR){
    for(const o of [-.22, .22]) dashesX(r.z + o, r.x0, r.x1, 3.9, .1, .16, YEL);                     // double yellow (solid, cut at crossings)
    if(r.lanes) for(const o of [-4, 4]) dashesX(r.z + o, r.x0, r.x1, 3, 4, .16, WHITE);               // lane dashes
    for(const s of [-1, 1]) dashesX(r.z + s * (r.hw - .35), r.x0, r.x1, 3.9, .1, .14, WHITE);         // edge lines
  }
  for(const r of VR){ const z0 = r.z0 - 6, z1 = r.z1 + 6; for(const o of [-.22, .22]) dashesZ(r.x + o, z0, z1, 3.9, .1, .16, YEL); for(const s of [-1, 1]) dashesZ(r.x + s * (r.hw - .35), z0, z1, 3.9, .1, .14, WHITE); }
  // zebra crossings on every arm of every crossing, plus a few mid-block ones downtown
  function zebraX(x, z, hw){ for(let k = -hw + .6; k < hw - .4; k += 1.2) quad(RD, x - 1.6, x + 1.6, z + k, z + k + .6, .064, WHITE); }      // crosses a horizontal road at x
  function zebraZ(x, z, hw){ for(let k = -hw + .6; k < hw - .4; k += 1.2) quad(RD, x + k, x + k + .6, z - 1.6, z + 1.6, .064, WHITE); }
  for(const q of XS){ for(const s of [-1, 1]){ zebraX(q.x + s * (q.hx + 2.6), q.z, q.hz); const vr = VR.find(v => v.x === q.x); if(q.z + s * (q.hz + 2.6) > vr.z0 - 7 && q.z + s * (q.hz + 2.6) < vr.z1 + 7) zebraZ(q.x, q.z + s * (q.hz + 2.6), q.hx); } }
  for(const x of [-90, 90]) zebraX(x, 0, 8);
  zebraX(-12, -112, 6); zebraX(12, -112, 6);
  // curbs: a low strip at every road edge; red-and-white painted downtown
  for(const r of HR) for(const s of [-1, 1]){
    let x = r.x0; const z = r.z + s * r.hw;
    const xs = XS.filter(q => q.z === r.z).map(q => [q.x - q.hx - .2, q.x + q.hx + .2]);
    const runs = []; let a = r.x0; for(const [p, q] of xs.sort((u, v) => u[0] - v[0])){ runs.push([a, p]); a = q; } runs.push([a, r.x1]);
    for(const [p, q] of runs){ bx(LOW, p, q, 0, .14, z - .12, z + .12, CURB, false); if(r.paint) for(let k = Math.max(p, -150); k < Math.min(q, 150) - 1; k += 4) bx(LOW, k, k + 2, .141, .145, z - .13, z + .13, '#e8304f', false); }
    x = 0;
  }
  for(const r of VR) for(const s of [-1, 1]){
    const x = r.x + s * r.hw, z0 = r.z0 - (r.z0 === -112 ? 6 : 8), z1 = r.z1 + 6;
    const zs = XS.filter(q => q.x === r.x).map(q => [q.z - q.hz - .2, q.z + q.hz + .2]).sort((u, v) => u[0] - v[0]);
    let a = z0; for(const [p, q] of zs){ if(p > a) bx(LOW, x - .12, x + .12, 0, .14, a, p, CURB, false); a = q; } if(z1 > a) bx(LOW, x - .12, x + .12, 0, .14, a, z1, CURB, false);
  }

  /* ---------- signs: one canvas atlas for every sign (our own names only) ---------- */
  const SIGN_W = 512, SIGN_H = 128, ATL_C = 2, ATL_R = 12;
  const atlasCv = document.createElement('canvas'); atlasCv.width = SIGN_W * ATL_C; atlasCv.height = SIGN_H * ATL_R;
  const actx = atlasCv.getContext('2d');
  let signN = 0;
  const SIGNS_DEF = [];
  function signSlot(emoji, name, bg){ SIGNS_DEF.push([emoji, name, bg]); return drawSign(signN++, emoji, name, bg); }
  function drawSign(i, emoji, name, bg){
    const ox = (i % ATL_C) * SIGN_W, oy = Math.floor(i / ATL_C) * SIGN_H, x = actx;
    x.save(); x.translate(ox, oy);
    x.fillStyle = '#1d2230'; x.fillRect(0, 0, SIGN_W, SIGN_H);
    x.fillStyle = bg; x.beginPath(); x.roundRect ? x.roundRect(6, 6, SIGN_W - 12, SIGN_H - 12, 22) : x.rect(6, 6, SIGN_W - 12, SIGN_H - 12); x.fill();
    x.lineWidth = 6; x.strokeStyle = '#ffffff'; x.stroke();
    x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const fam = '"Baloo Bhaijaan 2", Tajawal, system-ui, sans-serif';
    let s = 64; x.font = '800 ' + s + 'px ' + fam; const tx = emoji + ' ' + name;
    while(x.measureText(tx).width > SIGN_W - 50 && s > 28){ s -= 4; x.font = '800 ' + s + 'px ' + fam; }
    x.direction = (window.I18N && I18N.dir) || 'rtl'; x.fillText(tx, SIGN_W / 2, SIGN_H / 2 + 5);
    x.restore();
    const u0 = ox / atlasCv.width, u1 = (ox + SIGN_W) / atlasCv.width, v1 = 1 - oy / atlasCv.height, v0 = 1 - (oy + SIGN_H) / atlasCv.height;
    return [u0 + .001, v0 + .002, u1 - .001, v1 - .002];
  }
  const sgP = [], sgU = [];
  function signQuad(F, lx, y, lz, w, h, uv){
    // a quad facing local +z, centred at (lx, y, lz)
    const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([a, b]) => { const [x, z] = F.p(lx + a, lz); return [x, y + b, z]; });
    const uvs = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]];
    for(const i of [0, 1, 2, 0, 2, 3]){ sgP.push(...pts[i]); sgU.push(...uvs[i]); }
  }

  /* ---------- walls with door gaps and windows (local frame) ---------- */
  const WT = .3;
  function lwalls(F, L, w, d, h, col, doors, wins, skipFront){
    const hw = w / 2, hd = d / 2;
    const sides = { f:[true, hd, -hw, hw], b:[true, -hd, -hw, hw], l:[false, -hw, -hd, hd], r:[false, hw, -hd, hd] };
    for(const nm of Object.keys(sides)){
      if(nm === 'f' && skipFront) continue;
      const [horiz, f, a0, a1] = sides[nm], dr = doors[nm];
      const seg = (b0, b1, y0, y1) => horiz ? lb(F, L, b0, b1, y0, y1, f - WT / 2, f + WT / 2, col, true) : lb(F, L, f - WT / 2, f + WT / 2, y0, y1, b0, b1, col, true);
      if(dr){ seg(a0, dr.c - dr.w / 2, 0, h); seg(dr.c + dr.w / 2, a1, 0, h); seg(dr.c - dr.w / 2, dr.c + dr.w / 2, dr.dh || 2.7, h); }
      else seg(a0, a1, 0, h);
      if(!wins) continue;
      const out = (nm === 'f' || nm === 'r') ? 1 : -1, ww = wins === 2 ? 2.2 : 1.4, step = wins === 2 ? 3.4 : 3.6;
      for(let a = a0 + 2; a < a1 - 1.4 - ww; a += step){
        if(dr && a + ww > dr.c - dr.w / 2 - .6 && a < dr.c + dr.w / 2 + .6) continue;
        for(const s of [out, -out]){ const off = f + s * (WT / 2 + .02); if(horiz) lb(F, WIN, a, a + ww, 1.2, 2.5, off - .02, off + .02, '#cfeaff'); else lb(F, WIN, off - .02, off + .02, 1.2, 2.5, a, a + ww, '#cfeaff'); }
        const o2 = f + out * (WT / 2 + .08); if(horiz) lb(F, L === HWL ? SH : L, a - .1, a + ww + .1, 1.1, 1.2, o2 - .08, o2 + .08, '#f4f4f4'); else lb(F, L === HWL ? SH : L, o2 - .08, o2 + .08, 1.1, 1.2, a - .1, a + ww + .1, '#f4f4f4');
      }
    }
  }
  /* a modern glass front on local +z: pillars, glass panes (solid), a door gap, a lintel, a lit sign box and a neon strip */
  function glassFront(F, w, d, h, o){
    const hw = w / 2, f = d / 2, gh = 3.2, dc = o.dc || 0, dw = o.dw || 2.6;
    for(const s of [-1, 1]) lb(F, SH, s * hw - .4, s * hw + .4, 0, h, f - .3, f + .1, o.trim, true);
    lb(F, SH, -hw, hw, gh, h, f - WT / 2, f + WT / 2, o.wall, true);                     // lintel
    const panes = [[-hw + .4, dc - dw / 2], [dc + dw / 2, hw - .4]];
    for(const [a, b] of panes){ if(b - a < .2) continue; lb(F, GLASS, a, b, .3, gh, f - .04, f + .04, '#ffffff', true); lb(F, SH, a, b, 0, .3, f - .12, f + .12, '#3b3f4a', true);
      for(let m = a + 3; m < b - .5; m += 3) lb(F, SH, m - .05, m + .05, .3, gh, f - .07, f + .07, '#3b3f4a', false); }
    for(const s of [-1, 1]) lb(F, SH, dc + s * dw / 2 - .08, dc + s * dw / 2 + .08, 0, gh, f - .1, f + .1, '#3b3f4a', false);
    lb(F, SH, -hw + .4, hw - .4, gh - .08, gh + .04, f - .12, f + .14, '#3b3f4a', false);
    lb(F, NEON, -hw + .4, hw - .4, gh + .06, gh + .14, f + .1, f + .18, o.neon, false);
    lb(F, NEON, -hw, hw, h - .2, h - .08, f + .14, f + .22, o.neon, false);
    // sign box
    const sw = Math.min(w * .62, 7.6), sh = sw / 4;
    lb(F, SH, dc - sw / 2 - .12, dc + sw / 2 + .12, gh + .3, gh + .42 + sh, f + .14, f + .46, '#1d2230', false);
    signQuad(F, dc, gh + .36 + sh / 2, f + .47, sw, sh, o.uv);
    if(o.awning){ ls(F, SH, G.box, dc, gh - .1, f + .9, Math.min(w - 2, 9), .12, 1.6, -.18, 0, 0, o.awning); }
  }
  /* upper storeys (hidden when you are inside): a mass with window bands, a parapet and roof boxes */
  function upper(F, w, d, h, H, o){
    const hw = w / 2, hd = d / 2;
    lb(F, ROOF, -hw, hw, h, H, -hd, hd, o.upper || o.wall, false);
    lb(F, ROOF, -hw - .15, hw + .15, H, H + .35, -hd - .15, hd + .15, o.trim, false);
    lb(F, ROOF, -hw - .15, hw + .15, h - .02, h + .3, -hd - .15, hd + .15, o.trim, false);
    for(let y = h + .9; y + 1.6 < H - .3; y += 3.2){
      lb(F, WIN, -hw + .8, hw - .8, y, y + 1.6, hd, hd + .05, '#cfeaff');
      for(let m = -hw + .8 + 2.6; m < hw - 1; m += 2.6) lb(F, ROOF, m - .07, m + .07, y, y + 1.6, hd, hd + .09, o.trim, false);
      for(const s of [-1, 1]) lb(F, WIN, s * hw - .03 * s - .025, s * hw + .025 + .03 * s, y, y + 1.6, -hd + 1, hd - 1, '#cfeaff');
    }
    lb(F, ROOF, -2, 1, H + .35, H + 1.3, -hd + 1, -hd + 3, '#c8ccd4', false);
  }

  /* ---------- public buildings and shops ---------- */
  const BUILD = [];
  let HID = 0;
  function building(o){
    const F = frame(o.x, o.z, o.side), w = o.w, d = o.d, h = o.h, hw = w / 2, hd = d / 2;
    const hid = ++HID; ROOF.tag = WIN.tag = hid;
    const [ax, az] = F.p(-hw, -hd), [bx2, bz2] = F.p(hw, hd);
    const x0 = Math.min(ax, bx2), x1 = Math.max(ax, bx2), z0 = Math.min(az, bz2), z1 = Math.max(az, bz2);
    const IN = new Merge(), INL = one(IN);
    const doors = Object.assign({}, o.doors || {}); const fd = { c:o.dc || 0, w:o.dw || 2.6, dh:3.2 };
    if(!o.glass) doors.f = Object.assign({}, fd, o.fdoor || {});
    lwalls(F, SH, w, d, h, o.wall, doors, 1, !!o.glass);
    if(o.glass) glassFront(F, w, d, h, { trim:o.trim, wall:o.wall, neon:o.neon || o.sign, dc:fd.c, dw:fd.w, uv:signSlot(o.e, T(o.n[0], o.n[1], o.n[2]), o.sign), awning:o.awning });
    else {
      const sw = Math.min(w * .5, 7.6), sh = sw / 4, uv = signSlot(o.e, T(o.n[0], o.n[1], o.n[2]), o.sign), sy = Math.min(h - .4 - sh / 2, (fd.dh || 3.2) + .5 + sh / 2);
      lb(F, SH, fd.c - sw / 2 - .12, fd.c + sw / 2 + .12, sy - sh / 2 - .1, sy + sh / 2 + .1, hd + .14, hd + .4, '#1d2230', false); signQuad(F, fd.c, sy, hd + .41, sw, sh, uv);
      lb(F, NEON, -hw, hw, h - .2, h - .08, hd + .14, hd + .22, o.neon || o.sign, false);
    }
    // floor, roof / upper storeys
    lq(F, INL, -hw + .15, hw - .15, -hd + .15, hd - .15, .07, o.floor);
    if(o.up) upper(F, w, d, h, h + o.up, o); else { lb(F, ROOF, -hw - .2, hw + .2, h, h + .35, -hd - .2, hd + .2, o.roof || '#dfe3ea', false); for(const s of [-1, 1]){ lb(F, ROOF, -hw - .2, hw + .2, h + .35, h + .8, s * hd - .15, s * hd + .15, o.trim, false); lb(F, ROOF, s * hw - .15, s * hw + .15, h + .35, h + .8, -hd, hd, o.trim, false); } lb(F, ROOF, -1.5, 1.5, h + .35, h + 1.3, -hd + 2, -hd + 4, '#c8ccd4', false); }
    // a step / mat outside the door
    lq(F, RD, fd.c - 1.6, fd.c + 1.6, hd, hd + 1.2, .065, '#8a8f99');
    const [dX, dZ] = F.p(fd.c, hd), [tX, tZ] = F.p(fd.c, hd + 4.2);
    const B = { id:o.id, e:o.e, n:o.n, x:o.x, z:o.z, w, d, h, x0, x1, z0, z1, hid, F, int:null, door:{ x:dX, z:dZ }, tp:{ x:tX, z:tZ, f:Math.PI + F.th }, shop:!!o.shop };
    const ib = (a, b, y0, y1, c, d2, col, coll = true) => lb(F, INL, a, b, y0, y1, c, d2, col, coll);
    o.inside && o.inside(B, F, ib, IN, INL);
    B.int = new THREE.Mesh(IN.geometry(), MAT); B.int.receiveShadow = true; scene.add(B.int);
    ROOF.tag = WIN.tag = 0;
    BUILD.push(B); return B;
  }
  function chair(F, ib, lx, lz, f, col){
    ib(lx - .28, lx + .28, 0, .45, lz - .28, lz + .28, col);
    const bx_ = -Math.sin(f) * .25, bz_ = -Math.cos(f) * .25;
    if(Math.abs(bz_) > .1) ib(lx - .28, lx + .28, .45, 1.0, lz + bz_ - .05, lz + bz_ + .05, col, false); else ib(lx + bx_ - .05, lx + bx_ + .05, .45, 1.0, lz - .28, lz + .28, col, false);
    lspot(F, 'sit', lx, -.05, lz, f);
  }
  function plant(F, L, lx, lz){ lb(F, L, lx - .3, lx + .3, 0, .5, lz - .3, lz + .3, '#c2703a', true); ls(F, L, G.sph6, lx, 1.0, lz, .5, .6, .5, 0, 0, 0, '#4fb85a'); }

  /* --- the civic row on the north road (fronts face north) --- */
  building({ id:'hospital', e:'🏥', n:['المستشفى', 'Hospital', 'Hastane'], x:-122, z:-89, w:38, d:24, h:5, up:6.4, side:'n', glass:1, wall:'#f4f7fb', trim:'#d8dee8', upper:'#eef2f7', floor:'#d8f4ea', sign:'#e8508a', neon:'#ff7aa8',
    inside(B, F, ib){
      ib(-3.5, 3.5, 0, 1.1, 7.6, 8.8, '#ffffff'); ib(-3.5, 3.5, 1.1, 1.2, 7.5, 8.9, '#ff8fb1', false);
      for(let i = 0; i < 5; i++){ const lx = -14 + i * 4.4;
        ib(lx - .9, lx + .9, 0, .55, -11.6, -9, '#ffffff'); ib(lx - .85, lx + .85, .55, .7, -11.5, -9.1, '#a6e3ff', false); ib(lx - .7, lx + .7, .7, .85, -11.4, -10.8, '#ffffff', false);
        ib(lx + 1.6, lx + 1.7, 0, 2.2, -11.6, -8.6, '#c9a6ff', false); lspot(F, 'bed', lx, .5, -10.3, 0, { b:'hospital' }); }
      for(let i = 0; i < 5; i++) chair(F, ib, 6 + i * 1.6, 9.4, Math.PI, '#5ed66a');
      ib(13, 16.6, 0, 2.2, -11.6, -11, '#ffffff'); for(let k = 0; k < 3; k++) ib(13.2, 16.4, .5 + k * .6, .56 + k * .6, -11.4, -11.0, '#e8304f', false);
      ib(-1, 1, 2.6, 4.4, -11.85, -11.8, '#ff8fb1', false); ib(-1.6, -.2, 3.4, 4.6, -11.87, -11.82, '#ff8fb1', false); ib(.2, 1.6, 3.4, 4.6, -11.87, -11.82, '#ff8fb1', false);
    } });
  building({ id:'police', e:'👮', n:['مركز الشرطة', 'Police station', 'Polis merkezi'], x:-70, z:-90, w:26, d:22, h:4.8, up:3.4, side:'n', glass:1, wall:'#dfe8ff', trim:'#2b3f8f', upper:'#cdd9f5', floor:'#e4e8f2', sign:'#2b3f8f', neon:'#5a8cff',
    inside(B, F, ib){
      ib(-6, 6, 0, 1.1, 6.2, 7.2, '#2b3f8f'); ib(-6.2, 6.2, 1.1, 1.2, 6.1, 7.3, '#e9eef6', false);
      for(let i = 0; i < 2; i++){ const lx = -7 + i * 7; ib(lx - 1.3, lx + 1.3, 0, .75, -3.8, -2.2, '#8a5a2b'); chair(F, ib, lx, -4.6, 0, '#3b3f4a'); }
      ib(-12.6, -12.4, 1.0, 3.0, -6, 0, '#f4e1b0', false); ib(-12.65, -12.45, 1.4, 1.8, -5, -3.5, '#3a8fd0', false); ib(-12.65, -12.45, 2.1, 2.6, -3, -2, '#ff8a3d', false);
      for(let i = 0; i < 4; i++) ib(6 + i * 1.2, 6.9 + i * 1.2, 0, 2, -10.7, -10, '#9ab0d8');
      for(let i = 0; i < 4; i++) chair(F, ib, -10 + i * 1.3, 9.6, Math.PI, '#3a8fd0');
    } });
  building({ id:'fire', e:'🚒', n:['مركز الإطفاء', 'Fire station', 'İtfaiye'], x:58, z:-90, w:30, d:22, h:5.6, up:3.2, side:'n', wall:'#e8504f', trim:'#ffffff', upper:'#d94446', floor:'#c8ccd4', sign:'#c22a40', neon:'#ff6060',
    dc:-4, dw:9, fdoor:{ dh:4.6 },
    inside(B, F, ib, IN){
      ib(11, 12.6, 0, 2.2, -10, -4, '#e8304f');
      for(let i = 0; i < 4; i++) ib(10.85, 11, 1.6, 2.0, -9.6 + i * 1.4, -9.2 + i * 1.4, '#ffd23f', false);
      const [px, pz] = F.p(9, 4); IN.add(G.cyl, px, 2.8, pz, .1, 5.6, .1, 0, 0, 0, '#c8ccd4'); addCirc(px, pz, .15, 5.6);
      ls(F, one(IN), G.cyl, 11.5, .8, 8.5, .8, .4, .8, Math.PI / 2, 0, 0, '#ffd23f'); ib(11, 12, 0, .4, 7.9, 9.1, '#3b3f4a');
      for(let i = 0; i < 3; i++) chair(F, ib, 6 + i * 1.3, -9.6, 0, '#3a8fd0');
      ib(-6, -2, 0, .02, -10, 9, '#ffd23f', false); ib(-5.85, -2.15, .02, .03, -9.8, 8.8, '#c8ccd4', false);
    } });
  building({ id:'school', e:'🏫', n:['المدرسة', 'School', 'Okul'], x:122, z:-90, w:34, d:24, h:5, up:3.4, side:'n', glass:1, wall:'#ffe3a6', trim:'#ff8a3d', upper:'#ffd98a', floor:'#d9b38a', sign:'#ff8a3d', neon:'#ffb347',
    inside(B, F, ib, IN){
      ib(-6, 6, 1.2, 3.4, -11.8, -11.6, '#2f6a4a', false); ib(-6, 6, 1.1, 1.2, -11.85, -11.5, '#c8a070', false);
      ib(-1.2, 1.2, 0, .8, -9.4, -8.2, '#8a5a2b'); chair(F, ib, 0, -10.2, 0, '#3a8fd0');
      for(let r = 0; r < 3; r++) for(let c = 0; c < 4; c++){ const lx = -7.5 + c * 5, lz = -4.5 + r * 3.4; ib(lx - .7, lx + .7, 0, .72, lz - .5, lz + .5, '#c9a070'); chair(F, ib, lx, lz + 1.0, Math.PI, ['#e8304f', '#3a8fd0', '#5ed66a'][r]); }
      ib(14, 16.4, 0, 2.2, -10, -6, '#8a5a2b'); for(let k = 0; k < 4; k++) ib(14.1, 16.3, .3 + k * .5, .7 + k * .5, -9.8, -6.2, '#3a8fd0', false);
      ls(F, one(IN), G.sph, -14, 1.2, -9, .5, .5, .5, 0, 0, 0, '#3a8fd0'); ib(-14.2, -13.8, 0, .8, -9.2, -8.8, '#8a5a2b');
    } });
  /* --- the airport terminal north of the north road (front faces the road, back door to the runway) --- */
  building({ id:'airport', e:'✈️', n:['المطار', 'Airport', 'Havalimanı'], x:-122, z:-136, w:40, d:24, h:5.6, up:2.4, side:'s', glass:1, wall:'#e9eef6', trim:'#3a8fd0', upper:'#d3e2f2', floor:'#f4f1ea', sign:'#3a8fd0', neon:'#5ab4ff',
    doors:{ b:{ c:10, w:3.2 } },
    inside(B, F, ib){
      for(let i = 0; i < 3; i++){ const lx = -12 + i * 5; ib(lx - 1.6, lx + 1.6, 0, 1.1, -4.5, -3.5, '#3a8fd0'); ib(lx - 1.6, lx + 1.6, .25, .3, -3.5, -2.6, '#3b3f4a', false); }
      ib(-15.5, -8.5, 2.8, 4.2, -11.85, -11.7, '#1d2230', false);
      for(let k = 0; k < 4; k++) ib(-15, -9, 3.0 + k * .3, 3.1 + k * .3, -11.9, -11.86, '#ffd23f', false);
      for(let r = 0; r < 2; r++) for(let i = 0; i < 6; i++) chair(F, ib, 4 + i * 1.3, 5.5 - r * 2.4, r ? Math.PI : 0, '#ff8a3d');
      ib(8.4, 11.6, 0, .02, -11.8, -9, '#ffd23f', false);
    } });

  /* --- downtown: 12 shops of our own (fronts face the boulevard), the supermarket and the café --- */
  const SHOPS = [
    { e:'🍦', n:['بوظة الغيمة', 'Cloud Ice Cream', 'Bulut Dondurma'], c:'#ff8fb1', w:'#fff1f6', k:'ice' },
    { e:'🍕', n:['فرن الزيتونة', 'Olive Oven', 'Zeytin Fırını'], c:'#e8504f', w:'#f6e6d8', k:'food' },
    { e:'🧸', n:['دكانة الدبدوب', 'Teddy Corner', 'Ayıcık Köşesi'], c:'#ff8a3d', w:'#fff3e0', k:'toys' },
    { e:'👗', n:['أزياء نجمة', 'Najma Fashion', 'Necme Moda'], c:'#c77dff', w:'#f4ecff', k:'clothes' },
    { e:'📚', n:['مكتبة القمر', 'Moon Books', 'Ay Kitabevi'], c:'#2b3f8f', w:'#e8ecf7', k:'books' },
    { e:'💐', n:['زهور الربيع', 'Spring Flowers', 'Bahar Çiçekçisi'], c:'#2f9c55', w:'#eaf7ee', k:'flowers' },
    { e:'🥐', n:['مخبز السنابل', 'Wheat Bakery', 'Başak Fırını'], c:'#c98a2b', w:'#fbf1dc', k:'food' },
    { e:'🐠', n:['أصحاب الحيوانات', 'Pet Pals', 'Evcil Dostlar'], c:'#2fb7a6', w:'#e6f7f5', k:'pets' },
    { e:'✂️', n:['صالون المشط', 'Comb Salon', 'Tarak Kuaför'], c:'#7d5cff', w:'#efeaff', k:'salon' },
    { e:'🎮', n:['ركن الألعاب', 'Game Corner', 'Oyun Köşesi'], c:'#3a8fd0', w:'#e6f1fa', k:'games' },
    { e:'👟', n:['خطوة سريعة', 'Quick Step', 'Hızlı Adım'], c:'#3b3f4a', w:'#eceef2', k:'shoes' },
    { e:'🍋', n:['عصير الليمونة', 'Lemon Juice', 'Limon Suyu'], c:'#e0b000', w:'#fffbe0', k:'juice' }
  ];
  const SLOT = [   // x, z, front side, width, upper storeys
    [-137, -20, 's', 24, 6.4], [-105, -20, 's', 26, 3.2], [-73, -20, 's', 24, 9.6], [-41, -20, 's', 24, 3.2],
    [41, -20, 's', 24, 3.2], [73, -20, 's', 24, 6.4], [105, -20, 's', 26, 9.6], [137, -20, 's', 24, 3.2],
    [-137, 21, 'n', 24, 3.2], [-58, 21, 'n', 22, 6.4], [62, 21, 'n', 24, 6.4], [137, 21, 'n', 24, 9.6]
  ];
  const UPC = ['#e9eef6', '#c8ccd4', '#3b3f4a', '#f4efe6', '#9aa4b8', '#5b6070'];
  function shopInside(S, B, F, ib, IN, w, d){
    const hw = w / 2, hd = d / 2, c = S.c, INL = one(IN);
    ib(-hw + 1.5, -hw + 6.5, 0, 1.05, -hd + 2.2, -hd + 3.2, '#ffffff'); ib(-hw + 1.4, -hw + 6.6, 1.05, 1.12, -hd + 2.1, -hd + 3.3, c, false);   // counter
    ib(-hw + .4, hw - .4, 0, 2.4, -hd + .35, -hd + .9, '#f4f1ea');                                                                          // back shelves
    for(let k = 0; k < 3; k++) for(let x = -hw + 1; x < hw - 1; x += 1.1) ib(x, x + .7, .5 + k * .65, .85 + k * .65, -hd + .9, -hd + 1.0, [c, '#ffffff'][(Math.round(x) + k) % 2], false);
    for(const sx of [-1, 1]){ const lx = sx * (hw - 4); ib(lx - .5, lx + .5, 0, 1.6, -1.5, 2.5, '#e9eef6'); for(let k = 0; k < 3; k++) ib(lx - .55, lx + .55, .35 + k * .45, .55 + k * .45, -1.4, 2.4, k === 1 ? c : '#ffd23f', false); }
    if(S.k === 'ice' || S.k === 'food' || S.k === 'juice'){ for(const tx of [-2.2, 2.2]){ ls(F, INL, G.cyl, tx, .74, 3.2, .65, .06, .65, 0, 0, 0, '#ffffff'); ls(F, INL, G.cyl, tx, .37, 3.2, .07, .74, .07, 0, 0, 0, '#3b3f4a'); const [cx, cz] = F.p(tx, 3.2); addCirc(cx, cz, .65, .78); chair(F, ib, tx - 1.1, 3.2, Math.PI / 2, c); chair(F, ib, tx + 1.1, 3.2, -Math.PI / 2, c); } }
    else if(S.k === 'clothes' || S.k === 'shoes'){ for(const tx of [-2, 2]){ ib(tx - 1, tx + 1, 0, .8, 2.4, 3.6, '#ffffff'); for(let i = 0; i < 3; i++) ib(tx - .8 + i * .6, tx - .5 + i * .6, .8, 1.05, 2.8, 3.2, [c, '#ffffff', '#ffd23f'][i], false); } }
    else if(S.k === 'salon'){ for(const tx of [-2.4, 0, 2.4]){ ib(tx - .5, tx + .5, 1.2, 2.3, -hd + 1.0, -hd + 1.08, '#cfeaff', false); chair(F, ib, tx, -hd + 2.6, Math.PI, c); } }
    else if(S.k === 'games'){ for(const tx of [-2.5, 0, 2.5]){ ib(tx - .6, tx + .6, 0, 1.8, 1.6, 2.4, '#1d2230'); ib(tx - .45, tx + .45, 1.0, 1.6, 2.4, 2.42, c, false); } }
    else if(S.k === 'pets'){ for(const tx of [-2.2, 2.2]){ ib(tx - 1, tx + 1, 0, .8, 1.8, 3.2, '#c8ccd4'); ib(tx - .95, tx + .95, .8, 1.7, 1.85, 3.15, '#a6e3ff', false); } }
    else if(S.k === 'flowers'){ for(let i = 0; i < 6; i++){ const tx = -3 + (i % 3) * 3, tz = 1.4 + Math.floor(i / 3) * 2.2; ib(tx - .4, tx + .4, 0, .5, tz - .4, tz + .4, '#c2703a'); ls(F, INL, G.sph6, tx, .8, tz, .45, .4, .45, 0, 0, 0, ['#ff8fb1', '#ffd23f', '#e8304f'][i % 3]); } }
    else { for(const tx of [-2.2, 2.2]){ ib(tx - 1, tx + 1, 0, .75, 2.2, 3.4, '#8a5a2b'); for(let i = 0; i < 3; i++) ib(tx - .8 + i * .55, tx - .45 + i * .55, .75, .82, 2.5, 3.1, [c, '#ffffff', '#3a8fd0'][i], false); } chair(F, ib, 0, 1, Math.PI, c); }
    ib(-hw + .3, -hw + .9, 0, .5, hd - 1.2, hd - .6, '#c2703a'); ls(F, INL, G.sph6, -hw + .6, .9, hd - .9, .4, .5, .4, 0, 0, 0, '#4fb85a');
  }
  SLOT.forEach(([x, z, side, w, up], i) => {
    const S = SHOPS[i], d = 15;
    building({ id:'shop' + i, e:S.e, n:S.n, x, z, w, d, h:4.6, up, side, glass:1, shop:1, wall:S.w, trim:i % 3 === 2 ? '#3b3f4a' : '#e9eef6', upper:UPC[i % UPC.length], floor:['#e9eef6', '#f4e1b0', '#d9dce4'][i % 3], sign:S.c, neon:S.c,
      awning:i % 4 === 1 ? S.c : null, inside(B, F, ib, IN){ shopInside(S, B, F, ib, IN, w, d); } });
  });
  building({ id:'market', e:'🛒', n:['السوبرماركت', 'Supermarket', 'Süpermarket'], x:-98, z:22, w:38, d:17, h:5, up:0, side:'n', glass:1, wall:'#e6f7ea', trim:'#2f9c55', roof:'#cfe8d6', floor:'#f6f6f2', sign:'#2f9c55', neon:'#4fd27a', dc:-8, dw:3.4,
    inside(B, F, ib){
      const fam = ['#3a8fd0', '#ffffff', '#ff8a3d', '#ffffff', '#5ed66a'];
      for(let i = 0; i < 5; i++){ const lx = -13 + i * 4.6; ib(lx - .5, lx + .5, 0, 1.8, -6.5, .5, '#e9eef6');
        for(let k = 0; k < 3; k++) for(let j = 0; j < 6; j++) for(const s of [-1, 1]) ib(lx + s * .35 - .15, lx + s * .35 + .15, .3 + k * .55, .6 + k * .55, -6.1 + j * 1.1, -5.5 + j * 1.1, fam[i], false); }
      ib(13, 17.5, 0, 2.2, -8.1, -7.3, '#ffffff'); ib(13.1, 17.4, .4, 2.0, -7.32, -7.28, '#bfe6ff', false);
      for(let i = 0; i < 3; i++){ const lx = 2 + i * 4.5; ib(lx - .5, lx + .5, 0, .95, 4.2, 6.2, '#2f9c55'); ib(lx - .45, lx + .45, .95, 1.0, 4.2, 6.2, '#3b3f4a', false); }
      ib(-17.5, -16.7, 0, .9, 5, 6.6, '#c8ccd4');
    } });
  building({ id:'cafe', e:'☕', n:['المقهى', 'Café', 'Kafe'], x:28, z:21, w:22, d:15, h:4.6, up:3.2, side:'n', glass:1, wall:'#f6e2cf', trim:'#8a5a2b', upper:'#e8d2bc', floor:'#e8c9a0', sign:'#8a5a2b', neon:'#ffb070', awning:'#8a5a2b',
    inside(B, F, ib, IN){
      const INL = one(IN);
      ib(-9, 0, 0, 1.1, -6.1, -4.9, '#8a5a2b'); ib(-9, 0, 1.1, 1.18, -6.2, -4.8, '#f4f1ea', false);
      ib(-7, -4.5, 1.18, 1.7, -5.9, -5.1, '#cfe9ff', false); for(let k = 0; k < 3; k++) ls(F, INL, G.cyl, -6.4 + k * .8, 1.35, -5.5, .25, .2, .25, 0, 0, 0, ['#ff8fb1', '#fff4e0', '#ffd23f'][k]);
      ib(-3, -2, 1.18, 1.9, -6, -5.4, '#3b3f4a', false);
      ib(-8.5, -.5, 2.4, 3.6, -7.34, -7.3, '#5a3418', false);
      for(const [tx, tz] of [[3, -3], [7, -3], [3, 1.5], [7, 1.5], [-4, 3.5]]){
        ls(F, INL, G.cyl, tx, .72, tz, .7, .06, .7, 0, 0, 0, '#ffffff'); ls(F, INL, G.cyl, tx, .36, tz, .08, .72, .08, 0, 0, 0, '#5a3418'); const [cx, cz] = F.p(tx, tz); addCirc(cx, cz, .7, .75);
        chair(F, ib, tx - 1.2, tz, Math.PI / 2, '#ff8a3d'); chair(F, ib, tx + 1.2, tz, -Math.PI / 2, '#ff8a3d'); }
      plant(F, INL, 10, -6.5); plant(F, INL, 10, 6);
    } });
  // café terrace on the sidewalk side street
  /* --- buildings with no inside: back blocks behind the downtown shops (fill the skyline), the control tower --- */
  for(const [x0, x1, z0, z1, hh, col] of [[-150, -124, -40, -28, 14, '#c8ccd4'], [-118, -92, -42, -28, 18, '#9aa4b8'], [92, 118, -42, -28, 16, '#e9eef6'], [124, 150, -40, -28, 12, '#5b6070'],
    [-150, -124, 31, 41, 10, '#e9eef6'], [124, 150, 31, 41, 15, '#c8ccd4'], [-34, -16, 31, 41, 8, '#f4efe6'], [46, 78, 31, 41, 9, '#9aa4b8']]){
    bx(SH, x0, x1, 0, hh, z0, z1, col, true);
    for(let y = 2; y < hh - 1.5; y += 3.2) for(const zz of [z0 - .03, z1 + .03]) bx(WIN, x0 + .8, x1 - .8, y, y + 1.6, zz - .02, zz + .02, '#cfeaff', false);
    for(let y = 2; y < hh - 1.5; y += 3.2) for(const xx of [x0 - .03, x1 + .03]) bx(WIN, xx - .02, xx + .02, y, y + 1.6, z0 + .8, z1 - .8, '#cfeaff', false);
    bx(SH, x0 - .15, x1 + .15, hh, hh + .4, z0 - .15, z1 + .15, '#e9eef6', false);
  }
  // the control tower next to the terminal
  SH.at(-90, -140).add(G.cyl, -92, 8, -142, 2.2, 16, 2.2, 0, 0, 0, '#e9eef6'); addCirc(-92, -142, 2.2, 16);
  SH.at(-90, -140).add(G.cyl, -92, 17.4, -142, 3.6, 2.8, 3.6, 0, 0, 0, '#5ab4ff'); SH.at(-90, -140).add(G.cyl, -92, 19, -142, 3.9, .4, 3.9, 0, 0, 0, '#3b3f4a');

  /* ---------- airport: runway, taxiway, apron ---------- */
  quad(RD, -206, -40, -186, -164, .045, '#5a5f6a');
  for(let x = -198; x < -48; x += 9) quad(RD, x, x + 4.5, -175.3, -174.7, .055, WHITE);
  for(const z of [-184.8, -165.2]) quad(RD, -206, -40, z - .25, z + .25, .055, YEL);
  for(let k = 0; k < 8; k++) quad(RD, -202, -196, -183 + k * 2.4, -182 + k * 2.4, .056, WHITE);
  quad(RD, -114, -106, -164, -148, .045, '#5a5f6a'); quad(RD, -110.2, -109.8, -164, -148, .055, YEL);
  quad(RD, -150, -94, -160, -148, .044, '#6a6f7a');
  /* ---------- football field (north-east) ---------- */
  const FIELD = { x0:50, x1:140, z0:-190, z1:-134 };
  quad(RD, FIELD.x0, FIELD.x1, FIELD.z0, FIELD.z1, .03, '#5fb44a');
  for(let i = 0; i < 9; i++) if(i % 2) quad(RD, FIELD.x0 + i * 10, FIELD.x0 + i * 10 + 10, FIELD.z0, FIELD.z1, .032, '#6cc055');
  const lineF = (x0, x1, z0, z1) => quad(RD, x0, x1, z0, z1, .036, WHITE);
  lineF(53, 137, -187, -186.7); lineF(53, 137, -137.3, -137); lineF(53, 53.3, -187, -137); lineF(136.7, 137, -187, -137); lineF(94.85, 95.15, -187, -137);
  for(let a = 0; a < 24; a++){ const t0 = a / 24 * Math.PI * 2, t1 = (a + 1) / 24 * Math.PI * 2; const cx = 95 + Math.cos(t0) * 8, cz = -162 + Math.sin(t0) * 8; quad(RD, cx - .15, cx + .15, cz - .15, cz + .15, .037, WHITE); }
  for(const gx of [53, 137]){ const s = gx < 95 ? -1 : 1; for(const gz of [-165, -159]) { SH.at(gx, gz).add(G.cyl6, gx + s * .1, 1.2, gz, .1, 2.4, .1, 0, 0, 0, '#ffffff'); addCirc(gx + s * .1, gz, .12, 2.4); } bx(SH, gx + s * .1 - .08, gx + s * .1 + .08, 2.32, 2.48, -165, -159, '#ffffff', false); bx(LOW, gx + s * 1.6 - .04, gx + s * 1.6 + .04, 0, 2.4, -165, -159, '#e9eef6', false); }

  /* ---------- the plaza (north of the boulevard): tiles, a big fountain, benches, planters ---------- */
  const PLAZA = { x0:-22, x1:22, z0:-100, z1:-11.5 }, FOUNT = { x:0, z:-56, r:6 };
  quad(RD, PLAZA.x0, PLAZA.x1, PLAZA.z0, PLAZA.z1, .035, '#e6dccb');
  for(let x = PLAZA.x0 + 4; x < PLAZA.x1; x += 4) quad(RD, x - .05, x + .05, PLAZA.z0, PLAZA.z1, .037, '#d4c6ae');
  for(let z = PLAZA.z0 + 4; z < PLAZA.z1; z += 4) quad(RD, PLAZA.x0, PLAZA.x1, z - .05, z + .05, .037, '#d4c6ae');
  disc(RD, FOUNT.x, FOUNT.z, 13, .04, '#d9cbb2');
  SH.at(0, -56).add(G.cyl, FOUNT.x, .4, FOUNT.z, FOUNT.r, .8, FOUNT.r, 0, 0, 0, '#e9eef6'); addCirc(FOUNT.x, FOUNT.z, FOUNT.r, .8);
  RD.at(0, -56).add(G.cyl, FOUNT.x, .76, FOUNT.z, FOUNT.r - .4, .04, FOUNT.r - .4, 0, 0, 0, '#6fd2ff');
  SH.at(0, -56).add(G.cyl, FOUNT.x, 1.5, FOUNT.z, .6, 2.4, .6, 0, 0, 0, '#e9eef6'); SH.at(0, -56).add(G.cyl, FOUNT.x, 2.7, FOUNT.z, 2, .3, 2, 0, 0, 0, '#e9eef6'); RD.at(0, -56).add(G.cyl, FOUNT.x, 2.87, FOUNT.z, 1.8, .04, 1.8, 0, 0, 0, '#6fd2ff');
  const fountainJet = new THREE.Mesh(new THREE.ConeGeometry(.6, 1.6, 10, 1, true), new THREE.MeshLambertMaterial({ color:0xbfeaff, transparent:true, opacity:.7, emissive:0x2a6a8a }));
  fountainJet.position.set(FOUNT.x, 3.6, FOUNT.z); scene.add(fountainJet);
  function bench(x, z, f, col = '#b07a50'){
    const c = Math.abs(Math.sin(f)) > .5;
    if(!c){ bx(SH, x - 1, x + 1, 0, .45, z - .3, z + .3, col, true); const bz = z - Math.cos(f) * .3; bx(SH, x - 1, x + 1, .45, .95, bz - .05, bz + .05, col, false); spot('sit', x - .5, -.05, z, f); spot('sit', x + .5, -.05, z, f); }
    else { bx(SH, x - .3, x + .3, 0, .45, z - 1, z + 1, col, true); const bx_ = x - Math.sin(f) * .3; bx(SH, bx_ - .05, bx_ + .05, .45, .95, z - 1, z + 1, col, false); spot('sit', x, -.05, z - .5, f); spot('sit', x, -.05, z + .5, f); }
  }
  for(let i = 0; i < 6; i++){ const a = i / 6 * Math.PI * 2 + Math.PI / 6, x = FOUNT.x + Math.sin(a) * 10.5, z = FOUNT.z + Math.cos(a) * 10.5; if(Math.abs(Math.cos(a)) > .7) bench(x, z, Math.cos(a) > 0 ? Math.PI : 0); else bench(x, z, Math.sin(a) > 0 ? -Math.PI / 2 : Math.PI / 2); }
  for(const z of [-30, -82]) for(const s of [-1, 1]) bench(s * 17, z, s > 0 ? -Math.PI / 2 : Math.PI / 2);
  const PLANTERS = [];
  for(const z of [-20, -40, -72, -92]) for(const s of [-1, 1]) PLANTERS.push([s * 14, z]);

  /* ---------- the playground park (west, behind the shops) ---------- */
  const PARK = { x0:-150, x1:-30, z0:-74, z1:-34 };
  quad(RD, PARK.x0, PARK.x1, PARK.z0, PARK.z1, .025, '#7cc45a');
  quad(RD, PARK.x0 + 2, PARK.x1 - 2, -55, -53, .03, '#e2cda4'); quad(RD, -91, -89, PARK.z0 + 2, PARK.z1 - 2, .03, '#e2cda4');
  const fenceSeg = (x0, x1, z0, z1) => { bx(SH, x0, x1, 0, .7, z0, z1, '#ffffff', true); };
  fenceSeg(PARK.x0, -92, PARK.z0 - .1, PARK.z0 + .1); fenceSeg(-88, PARK.x1, PARK.z0 - .1, PARK.z0 + .1); fenceSeg(PARK.x0, -92, PARK.z1 - .1, PARK.z1 + .1); fenceSeg(-88, PARK.x1, PARK.z1 - .1, PARK.z1 + .1);
  fenceSeg(PARK.x0 - .1, PARK.x0 + .1, PARK.z0, -56); fenceSeg(PARK.x0 - .1, PARK.x0 + .1, -52, PARK.z1); fenceSeg(PARK.x1 - .1, PARK.x1 + .1, PARK.z0, -56); fenceSeg(PARK.x1 - .1, PARK.x1 + .1, -52, PARK.z1);
  // swings
  for(const sx of [-136, -128]){
    for(const s of [-1, 1]){ SH.at(sx, -66).add(G.box, sx + s * 2.2, 1.4, -67, .18, 2.9, .18, 0, 0, s * .12, '#ff8a3d'); SH.at(sx, -66).add(G.box, sx + s * 2.2, 1.4, -65, .18, 2.9, .18, 0, 0, s * .12, '#ff8a3d'); addCirc(sx + s * 2.3, -67, .2, 2.8); addCirc(sx + s * 2.3, -65, .2, 2.8); }
    SH.at(sx, -66).add(G.box, sx, 2.8, -66, 4.8, .16, 2.3, 0, 0, 0, '#ff8a3d');
    for(const s of [-1, 1]){ const x = sx + s * 1; for(const c of [-.3, .3]) LOW.at(x, -66).add(G.box, x + c, 1.68, -66, .03, 2.2, .03, 0, 0, 0, '#c8ccd4'); SH.at(x, -66).add(G.box, x, .55, -66, .8, .08, .45, 0, 0, 0, '#e8304f'); spot('swing', x, .05, -66, Math.PI, { pv:2.8 }); }
  }
  function slide(x, z){
    bx(SH, x - .7, x + .7, 2.0, 2.15, z - 1, z + .2, '#3a8fd0', true);
    for(const s of [-1, 1]){ SH.at(x, z).b(x + s * .7, 1.1, z - 1, .12, 2.3, .12, '#3a8fd0'); SH.at(x, z).b(x + s * .7, 1.1, z + .2, .12, 2.3, .12, '#3a8fd0'); }
    for(let k = 0; k < 5; k++) SH.at(x, z).b(x, .35 + k * .4, z - 1.1, 1.3, .06, .1, '#ffd23f');
    SH.at(x, z).add(G.box, x, 1.15, z + 1.85, 1.1, .1, 3.6, Math.atan2(1.85, 3.2), 0, 0, '#ffd23f');
    for(const s of [-1, 1]) SH.at(x, z).add(G.box, x + s * .55, 1.3, z + 1.85, .08, .3, 3.6, Math.atan2(1.85, 3.2), 0, 0, '#ffd23f');
    addBox(x - .75, x + .75, 0, 2.0, z - 1.05, z + .25);
    spot('slide', x, 0, z - 1.8, 0, { top:{ x, y:2.15, z:z - .3 }, end:{ x, y:0, z:z + 3.9 } });
  }
  slide(-112, -70); slide(-106, -70);
  // sandbox, flower beds, benches
  bx(SH, -126, -120, 0, .3, -48, -47.7, '#c98a5a', true); bx(SH, -126, -120, 0, .3, -42.3, -42, '#c98a5a', true); bx(SH, -126, -125.7, 0, .3, -48, -42, '#c98a5a', true); bx(SH, -120.3, -120, 0, .3, -48, -42, '#c98a5a', true);
  quad(RD, -125.7, -120.3, -47.7, -42.3, .1, '#f3dfa6');
  bench(-100, -58, 0); bench(-80, -58, 0); bench(-100, -50, Math.PI); bench(-80, -50, Math.PI); bench(-60, -66, 0); bench(-45, -45, Math.PI);
  for(const [x, z, c] of [[-70, -44, '#ff8fb1'], [-64, -44, '#ffd23f'], [-140, -42, '#e8304f']]){ bx(SH, x - 1.4, x + 1.4, 0, .35, z - 1.4, z + 1.4, '#c98a5a', true); for(let i = 0; i < 6; i++) LOW.at(x, z).add(G.sph6, x - .8 + (i % 3) * .8, .5, z - .4 + Math.floor(i / 3) * .8, .3, .25, .3, 0, 0, 0, c); }
  /* ---------- the picnic garden (east, behind the shops) + parking ---------- */
  const GARDEN = { x0:92, x1:150, z0:-74, z1:-48 };
  quad(RD, GARDEN.x0, GARDEN.x1, GARDEN.z0, GARDEN.z1, .025, '#7fca5e');
  for(const [x, z] of [[100, -66], [112, -56], [126, -66], [140, -56]]){ bx(SH, x - 1.2, x + 1.2, .7, .8, z - .6, z + .6, '#b07a50', true); bx(SH, x - 1.1, x - .9, 0, .7, z - .1, z + .1, '#8a5a2b', false); bx(SH, x + .9, x + 1.1, 0, .7, z - .1, z + .1, '#8a5a2b', false);
    for(const s of [-1, 1]){ bx(SH, x - 1.2, x + 1.2, 0, .45, z + s * 1 - .2, z + s * 1 + .2, '#b07a50', true); spot('sit', x - .5, -.05, z + s * 1, s > 0 ? Math.PI : 0); spot('sit', x + .5, -.05, z + s * 1, s > 0 ? Math.PI : 0); } }
  quad(RD, 30, 86, -74, -36, .03, '#55585f');
  for(let x = 32; x < 84; x += 3.2) for(const z of [-74, -41]) quad(RD, x, x + .14, z, z + 5, .034, WHITE);
  for(let x = 32; x < 84; x += 3.2) quad(RD, x, x + .14, -60, -50, .034, WHITE);
  // bus stops on the boulevard
  function busStop(x, z, s){ bx(SH, x - 3, x + 3, 2.6, 2.75, z - .9 * s, z + .9 * s, '#3a8fd0', false); for(const px of [x - 2.8, x + 2.8]) bx(SH, px - .08, px + .08, 0, 2.6, z + .7 * s - .1, z + .7 * s + .1, '#c8ccd4', true); bx(GLASS, x - 3, x + 3, .2, 2.5, z + .75 * s - .03, z + .75 * s + .03, '#ffffff', true); bench(x, z + .1 * s, s > 0 ? Math.PI : 0, '#c8ccd4'); }
  busStop(-20, -10.4, -1); busStop(20, 10.4, 1);

  /* ---------- the beach and the sea (south) ---------- */
  quad(RD, -206, 206, 149.5, SEA + 2, .03, '#f1dca3');
  quad(RD, -206, 206, 149.5, 152, .033, '#d9c08a');
  const waterU = { t:{ value:0 }, c1:{ value:new THREE.Color(0x1f9ad6) }, c2:{ value:new THREE.Color(0x7fd8ff) } };
  const waterMat = new THREE.ShaderMaterial({ uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog, waterU]), fog:true,
    vertexShader:'varying vec2 vw;\n#include <fog_pars_vertex>\nvoid main(){ vec4 w = modelMatrix * vec4(position, 1.0); vw = w.xz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader:'uniform float t; uniform vec3 c1; uniform vec3 c2; varying vec2 vw;\n#include <fog_pars_fragment>\nvoid main(){ float a = sin(vw.x * .5 + t * 1.3) * sin(vw.y * .45 - t * 1.1) + sin((vw.x + vw.y) * .3 + t * .7) * .5; vec3 c = mix(c1, c2, smoothstep(.4, 1.3, a)); c += vec3(.22) * smoothstep(1.2, 1.45, a); float sh = smoothstep(' + (SEA + 5).toFixed(1) + ', ' + SEA.toFixed(1) + ', vw.y); c = mix(c, vec3(.75, .93, 1.0), sh * .6); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n#include <fog_fragment>\n}' });
  waterU.t = waterMat.uniforms.t;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 700).rotateX(-Math.PI / 2), waterMat); water.position.set(0, .07, SEA + 350); scene.add(water);
  const isWater = (x, z, m = 0) => z > SEA + m;
  const WADE = SEA + 1.4;
  // pier, lifeguard hut, umbrellas (one colour each) and towels
  bx(SH, 58, 62, .25, .45, SEA - 6, SEA + 26, '#b07a50', true); for(let z = SEA; z < SEA + 26; z += 4) for(const s of [-1, 1]) SH.at(60, z).add(G.cyl6, 60 + s * 1.8, .1, z, .15, 1.2, .15, 0, 0, 0, '#8a5a2b');
  bx(SH, -42, -38, 0, 2.2, 158, 162, '#ffffff', false); for(const [px, pz] of [[-42, 158], [-38, 158], [-42, 162], [-38, 162]]) addCirc(px, pz, .2, 2.2);
  bx(SH, -43, -37, 2.2, 4.6, 157, 163, '#e8304f', true); bx(SH, -43.4, -36.6, 4.6, 4.9, 156.6, 163.4, '#ffffff', false);
  for(const [x, z, c] of [[-120, 160, '#ff8a3d'], [-90, 164, '#3a8fd0'], [-60, 158, '#ff8fb1'], [-12, 163, '#ffd23f'], [20, 158, '#2fb7a6'], [96, 162, '#e8304f'], [130, 158, '#7d5cff'], [160, 164, '#ff8a3d']]){
    SH.at(x, z).add(G.cyl6, x, 1.3, z, .06, 2.6, .06, 0, 0, 0, '#ffffff'); SH.at(x, z).add(G.cone, x, 2.7, z, 1.7, .7, 1.7, 0, 0, 0, c);
    bx(LOW, x + .6, x + 2.6, .04, .07, z - .5, z + .5, c, false); addCirc(x, z, .25, 2.6);
  }
  /* beach promenade benches */
  for(const x of [-150, -75, 75, 150]) bench(x, 151.2, Math.PI, '#c8ccd4');

  /* ---------- houses: 20, five modern styles; walls share one paintable mesh ---------- */
  const PAINT = ['#f6e7c8', '#ffd0dc', '#cfe9ff', '#d6f5c8', '#fff3a6', '#e6d4ff', '#ffd2a6', '#ffffff', '#c8ccd4', '#a6e3ff', '#e9e4da', '#d9cbb2', '#9aa4b8', '#5b6070'];
  const HDEF = [];
  [-133, -99, -65, -31, 31, 65, 99, 133].forEach((x, i) => HDEF.push({ x, fz:64, side:'s', st:i % 5 }));
  [-133, -99, -65, -31, 31, 65, 99, 133].forEach((x, i) => HDEF.push({ x, fz:96, side:'n', st:(i + 2) % 5 }));
  [-116, -48, 48, 116].forEach((x, i) => HDEF.push({ x, fz:124, side:'s', st:(i + 4) % 5 }));
  const ROOFC = ['#3b3f4a', '#c2502a', '#5b6070', '#8a5a2b', '#2f5f7a'];
  const HNAME = [['بيت حديث', 'Modern house', 'Modern ev'], ['بيت القرميد', 'Gable house', 'Kiremitli ev'], ['بيت طابقين', 'Two-storey house', 'İki katlı ev'], ['بيت البرندة', 'Porch house', 'Verandalı ev'], ['بيت السقف المايل', 'Slope-roof house', 'Eğik çatılı ev']];
  const STREET = [['شارع النخيل', 'Palm St', 'Palmiye Sk'], ['شارع الغروب', 'Sunset St', 'Günbatımı Sk']];
  const doorGeo = (() => { const M = new Merge(); M.b(.8, 1.25, 0, 1.6, 2.5, .12, '#8a5a2b'); M.b(.8, 1.25, .065, 1.2, 2.1, .02, '#a6744a'); M.add(G.sph6, 1.4, 1.2, .1, .07, .07, .07, 0, 0, 0, '#ffd23f'); M.add(G.sph6, 1.4, 1.2, -.1, .07, .07, .07, 0, 0, 0, '#ffd23f'); return M.geometry(); })();
  HDEF.forEach((hd, i) => {
    const st = hd.st, w = [14, 13, 15, 16, 14][st], d = 11, h = 3.8, hw = w / 2, hdp = d / 2;
    const cz = hd.side === 's' ? hd.fz - hdp : hd.fz + hdp, F = frame(hd.x, cz, hd.side), hid = ++HID; ROOF.tag = WIN.tag = hid;
    const dc = st === 3 ? 0 : st === 1 ? -hw / 3 : -hw / 2.6;
    const v0 = HW_M.count;
    lwalls(F, HWL, w, d, h, '#ffffff', { f:{ c:dc, w:1.6, dh:2.5 } }, st === 0 || st === 4 ? 2 : 1);
    const v1 = HW_M.count;
    lq(F, RD, -hw + .15, hw - .15, -hdp + .15, hdp - .15, .07, ['#d9b38a', '#e9eef6', '#c98a5a', '#f4e1b0', '#d8d2c4'][i % 5]);
    // plinth and corner trims
    for(const sd of [-1, 1]){ lb(F, SH, -hw - .3, hw + .3, 0, .3, sd * (hdp + .15), sd * (hdp + .3), '#9aa0aa', false); lb(F, SH, sd * (hw + .15), sd * (hw + .3), 0, .3, -hdp, hdp, '#9aa0aa', false); }
    const rc = ROOFC[i % ROOFC.length];
    if(st === 0){   // flat modern box: overhanging slab, wood accent panel, big window
      lb(F, ROOF, -hw - .6, hw + .6, h, h + .35, -hdp - .6, hdp + 1.2, '#f4f4f4', false); lb(F, ROOF, -hw - .6, hw + .6, h + .35, h + .6, hdp + 1.0, hdp + 1.2, rc, false);
      lb(F, SH, hw - 4.2, hw - .4, .3, h - .1, hdp + .15, hdp + .22, '#b07a50', false);
      lb(F, SH, hw - 3.9, hw - .7, 1.0, 2.8, hdp + .22, hdp + .26, '#2f3640', false);
    } else if(st === 1){   // gable cottage
      const span = d, len = w + .8, pitch = .62, half = span / 2 + .45, sl = half / Math.cos(pitch), rh = Math.tan(pitch) * half;
      for(const s of [-1, 1]) ls(F, ROOF, G.box, 0, h + rh / 2, s * half / 2, len, .22, sl, s * pitch, 0, 0, rc);
      for(const s of [-1, 1]) for(let k = 0; k < 6; k++){ const f = (k + .5) / 6, ww = span * (1 - f), yy = h + rh * f * .92; lb(F, ROOF, s * (hw - .1) - .1, s * (hw - .1) + .1, yy - rh * .09, yy + rh * .09, -ww / 2, ww / 2, '#ffffff', false); }
      lb(F, ROOF, -hw + 1.5, -hw + 2.3, h + rh * .5, h + rh * 1.1, -1.5, -.7, '#a85a3a', false);
    } else if(st === 2){   // two storeys: a darker upper box that juts out over the door
      lb(F, ROOF, -hw, hw * .3, h, h + 3.2, -hdp, hdp + 1.4, '#3b3f4a', false);
      lb(F, ROOF, hw * .3, hw + .3, h, h + .35, -hdp - .3, hdp + .3, '#f4f4f4', false);
      lb(F, ROOF, -hw - .2, hw * .3 + .2, h + 3.2, h + 3.5, -hdp - .2, hdp + 1.6, '#f4f4f4', false);
      lb(F, WIN, -hw + .8, hw * .3 - .8, h + 1, h + 2.6, hdp + 1.4, hdp + 1.45, '#cfeaff');
      for(const s of [-1]) lb(F, WIN, s * hw - .05, s * hw + .0, h + 1, h + 2.6, -hdp + 1.5, hdp - 1, '#cfeaff');
      lb(F, SH, -hw - .05, -hw + 2.2, .3, h, hdp + .15, hdp + .22, '#b07a50', false);
    } else if(st === 3){   // hip roof with a porch
      ls(F, ROOF, G.cone6.__pyr || (G.cone6.__pyr = new THREE.ConeGeometry(1, 1, 4, 1).rotateY(Math.PI / 4)), 0, h + 1.1, 0, (hw + .6) * 1.414, 2.2, (hdp + .6) * 1.414, 0, 0, 0, rc);
      lb(F, ROOF, -hw - .6, hw + .6, h - .05, h + .05, -hdp - .6, hdp + .6, '#ffffff', false);
      lb(F, SH, dc - 3.2, dc + 3.2, 0, .22, hdp, hdp + 2.6, '#c98a5a', false); for(const s of [-1, 1]) lb(F, SH, dc + s * 3 - .1, dc + s * 3 + .1, .2, 2.7, hdp + 2.3, hdp + 2.5, '#ffffff', true);
      lb(F, SH, dc - 3.3, dc + 3.3, 2.7, 2.9, hdp - .1, hdp + 2.7, rc, false);
    } else {   // slope roof (higher at the back), tall glass corner
      const rise = 1.8, ang = Math.atan2(rise, d + 1);
      ls(F, ROOF, G.box, 0, h + rise / 2 + .15, 0, w + .8, .22, Math.hypot(rise, d + 1) + .2, ang, 0, 0, rc);
      for(const s of [-1, 1]) for(let k = 0; k < 5; k++){ const f = (k + .5) / 5, lz = -hdp + (1 - f) * d, top = h + rise * f; lb(F, ROOF, s * (hw - .1) - .1, s * (hw - .1) + .1, h, top, lz - d / 10, lz + d / 10, '#ffffff', false); }
      lb(F, ROOF, -hw - .4, hw + .4, h - .05, h + .1, -hdp - .3, hdp + .3, '#ffffff', false);
      lb(F, SH, hw - .3, hw + .05, .3, h, hdp - 3, hdp + .05, '#2f3640', false);
    }
    // front yard: path, low hedge, bushes, mailbox, driveway, a palm
    const yard = 6.5;
    lq(F, RD, dc - 1, dc + 1, hdp, hdp + yard, .036, '#d9cbb2');
    lq(F, RD, hw + 1.5, hw + 5, hdp - 6, hdp + yard, .034, '#9aa0aa');
    for(const [a, b] of [[-16, dc - 1.4], [dc + 1.4, hw + 1.2]]) lb(F, LOW, a, b, 0, .75, hdp + yard - .55, hdp + yard - .15, '#4fa84a', true);
    for(const s of [-1, 1]){ const [bX, bZ] = F.p(dc + s * 1.8, hdp + .9); LOW.at(bX, bZ).add(G.sph6, bX, .45, bZ, .6, .5, .6, 0, 0, 0, '#4fb85a'); addCirc(bX, bZ, .5, .8); }
    const [mX, mZ] = F.p(dc + 2.2, hdp + yard - 1.2); SH.at(mX, mZ).b(mX, .6, mZ, .1, 1.2, .1, '#ffffff'); SH.at(mX, mZ).b(mX, 1.3, mZ, .4, .3, .5, rc); addCirc(mX, mZ, .25, 1.4);
    const [x0a, z0a] = F.p(-hw, -hdp), [x1a, z1a] = F.p(hw, hdp);
    const x0 = Math.min(x0a, x1a), x1 = Math.max(x0a, x1a), z0 = Math.min(z0a, z1a), z1 = Math.max(z0a, z1a);
    const [ix0, iz0] = F.p(-hw + .5, -hdp + .5), [ix1, iz1] = F.p(hw - .5, hdp - .5);
    const [dX, dZ] = F.p(dc, hdp + 1.4), [tX, tZ] = F.p(dc, hdp + 4.5), [iX, iZ] = F.p(dc, hdp - 2);
    const [hX, hZ] = F.p(dc - .8, hdp);
    const H = { i, st, n:HNAME[st], street:i < 16 ? 0 : 1, x0, x1, z0, z1, h, cx:hd.x, cz, face:hd.side, F, dc, hid, v0, v1,
      defC:i % 10, dyn:[], fspots:[], doorSolid:false,
      ix0:Math.min(ix0, ix1), ix1:Math.max(ix0, ix1), iz0:Math.min(iz0, iz1), iz1:Math.max(iz0, iz1),
      door:{ x:dX, z:dZ, f:F.th }, tp:{ x:tX, z:tZ, f:Math.PI + F.th }, inPt:{ x:iX, z:iZ, f:Math.PI + F.th } };
    // the door (on a hinge): closed when locked
    const hinge = new THREE.Group(), sw = new THREE.Group(), dm = new THREE.Mesh(doorGeo, MAT);
    hinge.position.set(hX, 0, hZ); hinge.rotation.y = F.th; hinge.add(sw); sw.add(dm); scene.add(hinge); H.hinge = sw; H.hingeG = hinge;
    const [da, db] = [F.p(dc - .8, hdp - .15), F.p(dc + .8, hdp + .15)];
    H.doorBox = { x0:Math.min(da[0], db[0]), x1:Math.max(da[0], db[0]), y0:0, y1:2.5, z0:Math.min(da[1], db[1]), z1:Math.max(da[1], db[1]) };
    H.furn = null; H.fItems = [];
    ROOF.tag = WIN.tag = 0;
    HOUSES.push(H);
  });
  // back gardens: a low fence line between the rows
  for(const z of [52.4, 109.6]) for(let x = -150; x < 150; x += 34) if(Math.abs(x + 17) > 10) bx(LOW, x + .5, x + 33.5, 0, .9, z - .05, z + .05, '#e9e4da', false);
  const houseWalls = new THREE.Mesh(HW_M.geometry(), new THREE.MeshLambertMaterial({ vertexColors:true }));
  houseWalls.castShadow = houseWalls.receiveShadow = true; scene.add(houseWalls);
  function setHouseLook(H, paint, open){
    const col = houseWalls.geometry.attributes.color, a = col.array; _c.set(paint);
    for(let v = H.v0; v < H.v1; v++){ a[v * 3] = _c.r; a[v * 3 + 1] = _c.g; a[v * 3 + 2] = _c.b; }
    col.needsUpdate = true;
    H.hinge.rotation.y = open ? Math.PI / 2 * .9 : 0;
  }
  HOUSES.forEach(H => setHouseLook(H, PAINT[H.defC], true));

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
      case 'rug': P(0, .085, 0, 2.2, .03, 1.5, '#c77dff'); break;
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
  /* saves from the first town (8 houses on a small square): move the furniture into the same-numbered new house, same place relative to the door */
  const OLD_H = [[-84, 60, 'n', 11], [-60, 60, 'n', 11], [-36, 60, 'n', 11], [-12, 60, 'n', 9], [12, 60, 'n', 13], [36, 60, 'n', 11], [-68, 16, 'e', 11], [-68, 36, 'e', 11]];
  const OLD_TH = { s:0, e:Math.PI / 2, n:Math.PI, w:-Math.PI / 2 };
  function oldFurn(i, items){
    const o = OLD_H[i], H = HOUSES[i]; if(!o || !H || !Array.isArray(items)) return [];
    const d = OLD_TH[H.face] - OLD_TH[o[2]], c = Math.round(Math.cos(d)), s = Math.round(Math.sin(d)), q = Math.round(d / (Math.PI / 2));
    const out = [];
    for(const it of items){ if(!Array.isArray(it)) continue; const lx = +it[1] - o[0], lz = +it[2] - o[1]; if(!isFinite(lx) || !isFinite(lz)) continue;
      let x = H.cx + lx * c + lz * s, z = H.cz - lx * s + lz * c; const r = ((((it[3] | 0) + q) % 4) + 4) % 4, k = it[0] | 0, F = FURN[k]; if(!F) continue;
      const ww = (r % 2 ? F.d : F.w) / 2, dd = (r % 2 ? F.w : F.d) / 2; x = clamp(x, H.ix0 + ww, H.ix1 - ww); z = clamp(z, H.iz0 + dd, H.iz1 - dd);
      out.push([k, Math.round(x * 10) / 10, Math.round(z * 10) / 10, r]); }
    return out;
  }

  /* ---------- street lamps, palms, trees (instanced) ---------- */
  const LAMPS = [], PALMS = [], TREES = [];
  const doorsNear = (x, z, r) => BUILD.some(b => Math.hypot(b.door.x - x, b.door.z - z) < r) || HOUSES.some(h => Math.hypot(h.door.x - x, h.door.z - z) < r + 3);
  for(const r of HR) for(const s of [-1, 1]){ const z = r.z + s * (r.hw + .6); for(let x = r.x0 + 6; x < r.x1 - 4; x += 24){ if(inX(x, z, 5) || doorsNear(x, z, 3.2)) continue; LAMPS.push([x, z, s > 0 ? Math.PI : 0]); } }
  for(const r of VR) for(const s of [-1, 1]){ const x = r.x + s * (r.hw + .6); for(let z = r.z0 + 12; z < r.z1 - 4; z += 24){ if(inX(x, z, 5)) continue; LAMPS.push([x, z, s > 0 ? -Math.PI / 2 : Math.PI / 2]); } }
  for(let i = 0; i < 8; i++){ const a = i / 8 * Math.PI * 2; LAMPS.push([FOUNT.x + Math.sin(a) * 15, FOUNT.z + Math.cos(a) * 15, a + Math.PI]); }
  for(const z of [-24, -88]) for(const s of [-1, 1]) LAMPS.push([s * 20, z, s > 0 ? -Math.PI / 2 : Math.PI / 2]);
  // palms: downtown sidewalks (in planters), the plaza, the beach, front yards
  for(const s of [-1, 1]) for(let x = -146; x < 148; x += 24){ const z = s * (8 + 2.4); if(Math.abs(x) < 26 && s < 0) continue; if(inX(x, z, 4) || doorsNear(x, z, 3.5) || Math.abs(x - 20 * s) < 5) continue; PALMS.push([x, z, 1 + (Math.abs(x) % 3) * .08]); }
  for(const [x, z] of PLANTERS) PALMS.push([x, z, 1.1]);
  for(let x = -196; x < 200; x += 15 + (Math.abs(x * 7) % 9)){ if(Math.abs(x - 60) < 5 || Math.abs(x + 40) < 6) continue; PALMS.push([x, 154 + (Math.abs(x) % 5) * 1.6, .9 + (Math.abs(x) % 4) * .1]); }
  for(const H of HOUSES){ if(H.i % 3) continue; const [x, z] = H.F.p(-(H.x1 - H.x0) / 2 - 3, (H.face === 's' || H.face === 'n' ? 11 : 11) / 2 + 3.5); PALMS.push([x, z, 1]); }
  for(const [x, z] of [[-26, -95], [26, -95], [-26, -16], [26, -16]]) PALMS.push([x, z, 1.2]);
  // planters under the downtown palms and the plaza palms
  for(const [x, z] of PALMS) if(Math.abs(z) < 12 || (Math.abs(x) < 23 && z > -101 && z < -11)){ bx(SH, x - .7, x + .7, 0, .45, z - .7, z + .7, '#9aa0aa', false); LOW.at(x, z).add(G.sph6, x, .5, z, .55, .2, .55, 0, 0, 0, '#5fae4a'); }
  // round trees: parks, back gardens, the edges of town
  const NOTREE = [];
  const noT = (x0, x1, z0, z1) => NOTREE.push({ x0, x1, z0, z1 });
  for(const r of ROADS) noT(r.x0 - SW - 2, r.x1 + SW + 2, r.z0 - SW - 2, r.z1 + SW + 2);
  for(const b of BUILD) noT(b.x0 - 3, b.x1 + 3, b.z0 - 3, b.z1 + 3);
  for(const h of HOUSES) noT(h.x0 - 6, h.x1 + 6, h.z0 - 8, h.z1 + 8);
  noT(PLAZA.x0 - 2, PLAZA.x1 + 2, PLAZA.z0 - 2, PLAZA.z1); noT(-206, -36, -190, -160); noT(-152, -90, -162, -146); noT(FIELD.x0 - 3, FIELD.x1 + 3, FIELD.z0 - 3, FIELD.z1 + 3);
  noT(28, 88, -76, -34); noT(-140, -100, -72, -60); noT(-130, -116, -50, -40); noT(-120, -100, -74, -62); noT(-152, 152, -44, 46); noT(-206, 206, 146, 300);
  noT(PARK.x0 + 2, PARK.x1 - 2, -57, -51); noT(-93, -87, PARK.z0, PARK.z1);
  noT(-160, 160, -30, -24); noT(-160, 160, 26, 30);
  const treeBlocked = (x, z) => Math.abs(x) > WORLD - 3 || z < -WORLD + 3 || NOTREE.some(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
  for(let n = 0; n < 9000 && TREES.length < 240; n++){
    const x = (rnd() * 2 - 1) * (WORLD - 4), z = -WORLD + 4 + rnd() * (WORLD + 146);
    if(treeBlocked(x, z)) continue;
    if(TREES.some(t => Math.abs(t[0] - x) < 6 && Math.abs(t[1] - z) < 6)) continue;
    if(PALMS.some(t => Math.abs(t[0] - x) < 4 && Math.abs(t[1] - z) < 4)) continue;
    TREES.push([x, z, .8 + rnd() * .6, rnd() < .25 ? 1 : 0]);
  }
  const _mm = new THREE.Matrix4();
  const trunkM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.22, .3, 1, 6).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color:0x8a5a2b }), TREES.length);
  const crownM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color:0xffffff }), TREES.length);
  TREES.forEach(([x, z, s, pine], i) => {
    trunkM.setMatrixAt(i, _mm.compose(_v.set(x, 0, z), _q.identity(), _s.set(s, 2.2 * s, s)));
    crownM.setMatrixAt(i, _mm.compose(_v.set(x, 2.2 * s + 1.1 * s, z), _q.setFromAxisAngle(UPV, x * 1.7), _s.set(1.5 * s, (pine ? 2.2 : 1.4) * s, 1.5 * s)));
    crownM.setColorAt(i, _c.set(pine ? 0x3f9e4a : [0x5cc45a, 0x4fb85a, 0x6fd06a][i % 3]));
    addCirc(x, z, .35 * s, 3);
  });
  trunkM.castShadow = crownM.castShadow = true; scene.add(trunkM); scene.add(crownM);
  // palms: a slightly curved trunk and a crown of drooping leaves (two instanced meshes)
  const palmTrunkG = (() => { const M = new Merge(); for(let k = 0; k < 4; k++){ const y = k * 1.6 + .8; M.add(G.cyl6, Math.sin(k * .5) * .25, y, 0, .2 - k * .02, 1.65, .2 - k * .02, 0, 0, -.06, k % 2 ? '#a77a4e' : '#946a42'); } return M.geometry(); })();
  const palmLeafG = (() => { const M = new Merge(); for(let k = 0; k < 7; k++){ const a = k / 7 * Math.PI * 2; M.add(G.box, Math.sin(a) * 1.3, -.35, Math.cos(a) * 1.3, .55, .07, 2.8, -.45, a, 0, k % 2 ? '#3f9e4a' : '#4fb85a'); } M.add(G.sph6, 0, 0, 0, .35, .3, .35, 0, 0, 0, '#6a4a2a'); return M.geometry(); })();
  const palmT = new THREE.InstancedMesh(palmTrunkG, MAT, PALMS.length), palmL = new THREE.InstancedMesh(palmLeafG, MAT, PALMS.length);
  PALMS.forEach(([x, z, s], i) => {
    const r = (x * 3.1 + z * 1.7) % 6.28;
    palmT.setMatrixAt(i, _mm.compose(_v.set(x, 0, z), _q.setFromAxisAngle(UPV, r), _s.set(s, s, s)));
    palmL.setMatrixAt(i, _mm.compose(_v.set(x + Math.cos(r) * Math.sin(1.5) * .25 * s, 6.5 * s, z - Math.sin(r) * Math.sin(1.5) * .25 * s), _q.setFromAxisAngle(UPV, r), _s.set(s, s, s)));
    addCirc(x, z, .3, 6);
  });
  palmT.castShadow = palmL.castShadow = true; scene.add(palmT); scene.add(palmL);
  // a soft hedge of big round bushes along the land edges
  const EDGE = [];
  for(let a = -WORLD; a <= WORLD; a += 7){ EDGE.push([a, -WORLD - 3]); if(a < SEA - 8){ EDGE.push([-WORLD - 3, a]); EDGE.push([WORLD + 3, a]); } }
  const edgeM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color:0x4fa84a }), EDGE.length);
  EDGE.forEach(([x, z], i) => edgeM.setMatrixAt(i, _mm.compose(_v.set(x, 1.2, z), _q.identity(), _s.set(4.2, 2.8 + (i % 3) * .6, 4.2))));
  scene.add(edgeM);
  // street lamps: a tall pole with an arm over the road (instanced pole + arm/head)
  const poleM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.08, .12, 6, 6).translate(0, 3, 0), new THREE.MeshLambertMaterial({ color:0x3b3f4a }), LAMPS.length);
  const lampMat = new THREE.MeshLambertMaterial({ vertexColors:true, emissive:0xffe9a0, emissiveIntensity:.05 });
  const headG = (() => { const M = new Merge(); M.b(0, 5.95, .7, .08, .08, 1.5, '#3b3f4a'); M.b(0, 5.85, 1.4, .36, .14, .6, '#fff7d6'); return M.geometry(); })();
  const headM = new THREE.InstancedMesh(headG, lampMat, LAMPS.length);
  const glowPos = [];
  LAMPS.forEach(([x, z, r], i) => { poleM.setMatrixAt(i, _mm.makeTranslation(x, 0, z)); headM.setMatrixAt(i, _mm.compose(_v.set(x, 0, z), _q.setFromAxisAngle(UPV, r), _s.set(1, 1, 1))); addCirc(x, z, .15, 6); glowPos.push(x + Math.sin(r) * 1.4, 5.75, z + Math.cos(r) * 1.4); });
  scene.add(poleM); scene.add(headM);
  const glowTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,240,190,1)'); g.addColorStop(.35, 'rgba(255,225,150,.5)'); g.addColorStop(1, 'rgba(255,220,140,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
  const glowG = new THREE.BufferGeometry(); glowG.setAttribute('position', new THREE.Float32BufferAttribute(glowPos, 3));
  const glow = new THREE.Points(glowG, new THREE.PointsMaterial({ map:glowTex, size:6, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, opacity:0 }));
  glow.visible = false; scene.add(glow);
  const poolM = new THREE.InstancedMesh(new THREE.CircleGeometry(4.2, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map:glowTex, transparent:true, depthWrite:false, opacity:.5, blending:THREE.AdditiveBlending }), LAMPS.length);
  LAMPS.forEach(([x, z, r], i) => poolM.setMatrixAt(i, _mm.makeTranslation(x + Math.sin(r) * 1.4, .09, z + Math.cos(r) * 1.4))); poolM.visible = false; scene.add(poolM);

  /* ---------- bake the layers ---------- */
  for(const L of [RD, SH, LOW, ROOF, WIN, NEON, GLASS]) L.bake();
  const signTex = new THREE.CanvasTexture(atlasCv); signTex.colorSpace = THREE.SRGBColorSpace; signTex.anisotropy = 4;
  const signG = new THREE.BufferGeometry(); signG.setAttribute('position', new THREE.Float32BufferAttribute(sgP, 3)); signG.setAttribute('uv', new THREE.Float32BufferAttribute(sgU, 2)); signG.computeBoundingSphere();
  const signMat = new THREE.MeshBasicMaterial({ map:signTex, toneMapped:false, color:0xdddddd });
  const signs = new THREE.Mesh(signG, signMat); scene.add(signs);
  // fonts can arrive late: redraw the atlas once they are ready
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(() => { try{ actx.clearRect(0, 0, atlasCv.width, atlasCv.height); SIGNS_DEF.forEach((d, i) => drawSign(i, d[0], d[1], d[2])); signTex.needsUpdate = true; }catch(e){} });

  /* ---------- places (map teleports) ---------- */
  const bOf = id => BUILD.find(b => b.id === id);
  const PLACES = [
    { id:'square', e:'⛲', n:['الساحة', 'Town square', 'Meydan'], x:0, z:-40, f:Math.PI },
    { id:'downtown', e:'🛍️', n:['وسط البلد', 'Downtown', 'Şehir merkezi'], x:-60, z:-9.8, f:Math.PI / 2 },
    ...['hospital', 'police', 'fire', 'school', 'market', 'cafe', 'airport'].map(id => { const b = bOf(id); return { id, e:b.e, n:b.n, x:b.tp.x, z:b.tp.z, f:b.tp.f }; }),
    { id:'park', e:'🛝', n:['الحديقة', 'Park', 'Park'], x:-90, z:-54, f:Math.PI / 2 },
    { id:'garden', e:'🌷', n:['الجنينة', 'Garden', 'Bahçe'], x:120, z:-61, f:0 },
    { id:'homes', e:'🏘️', n:['الحارة', 'Neighbourhood', 'Mahalle'], x:-48, z:72, f:Math.PI / 2 },
    { id:'beach', e:'🏖️', n:['البحر والشط', 'Beach', 'Plaj'], x:0, z:156, f:0 },
    { id:'field', e:'⚽', n:['ملعب الكرة', 'Football field', 'Futbol sahası'], x:95, z:-130, f:Math.PI }
  ];
  const VISIT = ['hospital', 'fire', 'airport', 'school', 'police', 'market', 'cafe', 'park'];

  /* where to put a spawned vehicle: the nearest road point (heading along the road, in a lane) */
  function nearestRoad(x, z){
    let best = null, bd = 1e9;
    for(const r of ROADS){
      const ax = r.ax === 'x', lane = r.hw / 2;
      const cx = ax ? clamp(x, r.x0 + 4, r.x1 - 4) : r.c + lane, cz = ax ? r.c + lane : clamp(z, r.z0 + 4, r.z1 - 4);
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
  const waterSpot = (x, z) => ({ x:clamp(x, -WORLD + 8, WORLD - 8), z:SEA + 6, h:Math.PI / 2 });
  const AIRSTRIP = { x:-196, z:-175, h:Math.PI / 2 };

  /* ---------- the big map picture ---------- */
  function drawMap(ctx, W){
    const s = W / (WORLD * 2 + 8), P = v => (v + WORLD + 4) * s;
    const rect = (x0, x1, z0, z1, c) => { ctx.fillStyle = c; ctx.fillRect(P(x0), P(z0), (x1 - x0) * s, (z1 - z0) * s); };
    ctx.fillStyle = '#86c95e'; ctx.fillRect(0, 0, W, W);
    rect(-206, 206, 149.5, SEA, '#f1dca3'); rect(-214, 214, SEA, 220, '#3aa6e0');
    rect(-206, -40, -186, -164, '#7a7f8a'); rect(FIELD.x0, FIELD.x1, FIELD.z0, FIELD.z1, '#5fb44a');
    rect(PARK.x0, PARK.x1, PARK.z0, PARK.z1, '#6fbe50'); rect(GARDEN.x0, GARDEN.x1, GARDEN.z0, GARDEN.z1, '#74c255'); rect(30, 86, -74, -36, '#8a8f99');
    rect(PLAZA.x0, PLAZA.x1, PLAZA.z0, PLAZA.z1, '#e6dccb');
    for(const r of HR) rect(r.x0, r.x1, r.z - r.hw - SW, r.z + r.hw + SW, '#d9dce4');
    for(const r of VR) rect(r.x - r.hw - SW, r.x + r.hw + SW, r.z0 - 8, r.z1 + 8, '#d9dce4');
    for(const r of ROADS) rect(r.x0, r.x1, r.z0, r.z1, '#4a4e58');
    ctx.fillStyle = '#6fd2ff'; ctx.beginPath(); ctx.arc(P(FOUNT.x), P(FOUNT.z), FOUNT.r * s, 0, 7); ctx.fill();
    for(const b of BUILD) rect(b.x0, b.x1, b.z0, b.z1, b.shop ? '#ffe9c2' : '#ffffff');
    for(const h of HOUSES) rect(h.x0, h.x1, h.z0, h.z1, '#ffd2a6');
    ctx.fillStyle = '#3f9e4a'; for(const [x, z] of TREES){ ctx.beginPath(); ctx.arc(P(x), P(z), 1.6 * s, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#2f8a3e'; for(const [x, z] of PALMS){ ctx.beginPath(); ctx.arc(P(x), P(z), 1.2 * s, 0, 7); ctx.fill(); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = Math.round(11 * s) + 'px system-ui, sans-serif';
    for(const b of BUILD) if(!b.shop) ctx.fillText(b.e, P(b.x), P(b.z));
    ctx.font = Math.round(7 * s) + 'px system-ui, sans-serif';
    for(const b of BUILD) if(b.shop) ctx.fillText(b.e, P(b.x), P(b.z));
    ctx.font = Math.round(11 * s) + 'px system-ui, sans-serif';
    ctx.fillText('🛝', P(-90), P(-54)); ctx.fillText('🛩️', P(-120), P(-175)); ctx.fillText('⚽', P(95), P(-162)); ctx.fillText('🏖️', P(0), P(160)); ctx.fillText('🌷', P(120), P(-61)); ctx.fillText('🅿️', P(58), P(-55));
  }
  const toMap = (W, x, z) => { const s = W / (WORLD * 2 + 8); return [(x + WORLD + 4) * s, (z + WORLD + 4) * s]; };

  /* ---------- NPC walking loops (sidewalks, the plaza, the park, the beach) ---------- */
  const circ = (cx, cz, r, n = 12) => Array.from({ length:n }, (_, i) => [cx + Math.sin(i / n * Math.PI * 2) * r, cz + Math.cos(i / n * Math.PI * 2) * r]);
  const rectP = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const NPC_PATHS = [
    rectP(-152, -9.4, 152, 9.4),                 // 0 downtown, both sidewalks
    circ(FOUNT.x, FOUNT.z, 15.5, 16),            // 1 around the fountain
    rectP(-152, 72.6, 152, 87.4),                // 2 Palm Street
    [[-7.4, 12], [-7.4, 128], [7.4, 128], [7.4, 12]],   // 3 Central Avenue
    rectP(-146, -70, -34, -38),                  // 4 the park
    [[-196, 151.5], [196, 151.5], [196, 154], [-196, 154]],   // 5 the beach promenade
    rectP(-152, -119.4, 152, -104.6),            // 6 the north road
    rectP(-152, 132.6, 152, 147.4),              // 7 Sunset Street
    [[-20, -14], [-20, -98], [20, -98], [20, -14]]   // 8 the plaza edges
  ];

  /* ---------- per frame: roofs, interiors, night ---------- */
  let night = 0;
  function update(px, py, pz, camX, camZ, t){
    waterU.t.value = t; fountainJet.scale.y = 1 + Math.sin(t * 3) * .08;
    let hide = -1;
    for(const b of BUILD){
      if(inRect(b, px, pz, -.2) && py < b.h) hide = b.hid;
      b.int.visible = Math.abs(b.x - camX) < 75 && Math.abs(b.z - camZ) < 75;
    }
    for(const h of HOUSES){
      if(inRect(h, px, pz, -.2) && py < h.h) hide = h.hid;
      const on = Math.abs(h.cx - camX) < 70 && Math.abs(h.cz - camZ) < 70;
      h.hingeG.visible = on; if(h.furn) h.furn.visible = on;
    }
    HIDE.value = hide;
  }
  function setNight(k){
    night = k;
    lampMat.emissiveIntensity = .05 + k * 1.6; winMat.emissiveIntensity = k * 1.0; glassMat.emissiveIntensity = k * .7; glassMat.opacity = .42 + k * .2;
    neonMat.color.setScalar(.82 + k * .5); signMat.color.setScalar(.86 + k * .4);
    glow.visible = k > .05; glow.material.opacity = k; poolM.visible = k > .05; poolM.material.opacity = .5 * k;
  }
  return { WORLD, SEA, WADE, BOXES, near, BUILD, HOUSES, PAINT, FURN, setFurniture, validFurn, oldFurn, setHouseLook, SPOTS, isWater, waterSpot, AIRSTRIP, PLACES, VISIT, nearestRoad, whereAmI, inRect, drawMap, toMap,
    NPC_PATHS, update, setNight, hidden:() => HIDE.value, ROADS, PARK, STREET, fountain:{ x:FOUNT.x, z:FOUNT.z, r:FOUNT.r }, START:{ x:0, z:-18, f:0 }, MENU:{ x:0, z:-40, r:70, h:34 },
    stats:() => ({ lamps:LAMPS.length, palms:PALMS.length, trees:TREES.length, boxes:BOXES.length, houses:HOUSES.length, shops:BUILD.filter(b => b.shop).length }) };
}
