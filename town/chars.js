/* «بلدة بوبو» — our own blocky townsfolk: big box heads with a face drawn on a canvas, box body, box limbs on pivots.
   Avatar = small object of integer choices (validated with normAv). Roles swap the outfit and give a tool.
   Held items (toys, food, role tools) sit in the right hand. All outfits are modest (long skirts/dresses, knee shorts at most). */
export function makeChars(THREE){
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _c = new THREE.Color();
  class Merge{
    constructor(){ this.p = []; this.n = []; this.c = []; }
    add(geo, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, color = 0xffffff){
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.applyMatrix4(_m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)));
      const pa = g.attributes.position.array, na = g.attributes.normal.array; _c.set(color);
      for(let i = 0; i < pa.length; i++){ this.p.push(pa[i]); this.n.push(na[i]); }
      for(let i = 0; i < pa.length / 3; i++) this.c.push(_c.r, _c.g, _c.b);
      g.dispose(); return this;
    }
    b(x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0){ return this.add(G.box, x, y, z, sx, sy, sz, rx, ry, rz, color); }
    get empty(){ return !this.p.length; }
    geometry(){ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeBoundingSphere(); return g; }
  }
  const G = { box:new THREE.BoxGeometry(1, 1, 1), cyl:new THREE.CylinderGeometry(1, 1, 1, 10), cone:new THREE.ConeGeometry(1, 1, 10), sph:new THREE.SphereGeometry(1, 12, 9), frus:new THREE.CylinderGeometry(.75, 1, 1, 4, 1).rotateY(Math.PI / 4), torus:new THREE.TorusGeometry(1, .2, 6, 14) };
  const MAT = new THREE.MeshLambertMaterial({ vertexColors:true });

  /* ---------- choices ---------- */
  const SKIN = ['#ffdcbd', '#f3c49a', '#d9a173', '#b07a50', '#7d4f31', '#5a3620', '#8fd0ff', '#9be38a', '#ffd75e', '#c9a6ff'];
  const COLS = ['#e8304f', '#ff8a3d', '#ffd23f', '#5ed66a', '#2fb7a6', '#3a8fd0', '#2b3f8f', '#7d5cff', '#c77dff', '#ff8fb1', '#ffffff', '#3b3f4a', '#8a5a2b', '#a6e3ff'];
  const HAIRC = ['#2a1a10', '#5a3418', '#9a5a28', '#e2b868', '#c2502a', '#141414', '#d2d2d2', '#6a4a8a'];
  const HAIR = ['none', 'short', 'spiky', 'bob', 'long', 'pony', 'curly', 'bun', 'wrap'];
  const SHIRT = ['tee', 'long', 'hoodie', 'jacket', 'dress', 'sweater'];
  const PANTS = ['long', 'shorts', 'skirt', 'overalls'];
  const HAT = ['none', 'cap', 'beanie', 'sunhat', 'bow', 'flower', 'crown', 'band'];
  const ACC = ['none', 'glasses', 'shades', 'backpack', 'scarf', 'bowtie', 'cape'];
  const FACES = 6;
  const AVK = { b:SKIN.length, f:FACES, h:HAIR.length, hc:HAIRC.length, sc:COLS.length, s:SHIRT.length, c1:COLS.length, p:PANTS.length, c2:COLS.length, t:HAT.length, c3:COLS.length, a:ACC.length };
  const DEF_AV = { b:1, f:0, h:1, hc:1, sc:9, s:0, c1:5, p:0, c2:6, t:0, c3:0, a:0 };
  function normAv(o){
    const r = {};
    for(const k of Object.keys(AVK)){ const v = o && typeof o === 'object' ? o[k] : undefined; r[k] = (typeof v === 'number' && isFinite(v)) ? clamp(Math.floor(v), 0, AVK[k] - 1) : DEF_AV[k]; }
    return r;
  }
  function randAv(rnd){ const r = {}; for(const k of Object.keys(AVK)) r[k] = Math.floor(rnd() * AVK[k]); if(r.b > 5 && rnd() < .7) r.b = Math.floor(rnd() * 6); if(rnd() < .6) r.t = 0; if(rnd() < .5) r.a = 0; return r; }

  /* ---------- roles: outfit + one tool ---------- */
  const ROLES = [
    { id:'kid',     e:'🧒', n:['ولد', 'Kid', 'Çocuk'],              tool:'bubbles', tn:['فقاعات', 'Bubbles', 'Baloncuk'] },
    { id:'doctor',  e:'🩺', n:['دكتور', 'Doctor', 'Doktor'],        tool:'check',   tn:['فحص بيلمع', 'Sparkle check-up', 'Parıltılı muayene'],  o:{ s:'jacket', c1:10, p:'long', c2:13, x:'stetho' } },
    { id:'police',  e:'👮', n:['شرطي', 'Police officer', 'Polis'],   tool:'whistle', tn:['صفّارة الأمان', 'Safety whistle', 'Güvenlik düdüğü'],  o:{ s:'long', c1:6, p:'long', c2:6, hat:'pcap', hcol:6, x:'badge' } },
    { id:'fire',    e:'🧑‍🚒', n:['إطفائي', 'Firefighter', 'İtfaiyeci'], tool:'hose',  tn:['خرطوم مي', 'Water hose', 'Su hortumu'],  o:{ s:'jacket', c1:0, p:'long', c2:11, hat:'helmet', hcol:2 } },
    { id:'teacher', e:'📚', n:['أستاذ', 'Teacher', 'Öğretmen'],      tool:'star',    tn:['نجمة ذهبية', 'Gold star', 'Altın yıldız'],  o:{ s:'sweater', c1:4, p:'skirt', c2:12, x:'glasses' } },
    { id:'chef',    e:'🧑‍🍳', n:['طبّاخ', 'Chef', 'Aşçı'],            tool:'cook',    tn:['اطبخ أكلة', 'Cook a snack', 'Atıştırmalık pişir'],  o:{ s:'long', c1:10, p:'long', c2:11, hat:'chef', hcol:10, x:'apron' } },
    { id:'pilot',   e:'🧑‍✈️', n:['طيّار', 'Pilot', 'Pilot'],          tool:'paper',   tn:['طيّارة ورق', 'Paper plane', 'Kağıt uçak'],  o:{ s:'jacket', c1:6, p:'long', c2:6, hat:'pcap', hcol:11, x:'wings' } },
    { id:'shop',    e:'🛒', n:['بيّاع', 'Shop worker', 'Market görevlisi'], tool:'scan', tn:['قارئ الأسعار', 'Price scanner', 'Barkod okuyucu'],  o:{ s:'tee', c1:3, p:'long', c2:11, hat:'cap', hcol:3, x:'apronG' } }
  ];
  /* titles shown above the head: a FIXED list (no typing) */
  const TITLES = [
    ['بدون لقب', 'No title', 'Unvan yok'], ['طبيب', 'Doctor', 'Doktor'], ['طبيبة', 'Doctor', 'Doktor'], ['معلّم', 'Teacher', 'Öğretmen'], ['معلّمة', 'Teacher', 'Öğretmen'],
    ['عيلة', 'Family', 'Aile'], ['بابا', 'Dad', 'Baba'], ['ماما', 'Mum', 'Anne'], ['أخ كبير', 'Big brother', 'Ağabey'], ['أخت كبيرة', 'Big sister', 'Abla'],
    ['بيبي', 'Baby', 'Bebek'], ['جار', 'Neighbour', 'Komşu'], ['شرطي', 'Police', 'Polis'], ['إطفائي', 'Firefighter', 'İtfaiyeci'], ['طبّاخ', 'Chef', 'Aşçı'],
    ['طيّار', 'Pilot', 'Pilot'], ['بيّاع', 'Shopkeeper', 'Satıcı'], ['طالب', 'Student', 'Öğrenci'], ['سائق باص', 'Bus driver', 'Otobüs şoförü'], ['سائح', 'Tourist', 'Turist']
  ];
  /* items for the hand. give:true = can be handed to someone */
  const ITEMS = [
    null,
    { id:'ball', e:'⚽', n:['طابة', 'Ball', 'Top'], give:true },
    { id:'icecream', e:'🍦', n:['بوظة', 'Ice cream', 'Dondurma'], give:true, eat:true },
    { id:'balloon', e:'🎈', n:['بالون', 'Balloon', 'Balon'], give:true },
    { id:'camera', e:'📷', n:['كاميرا', 'Camera', 'Kamera'] },
    { id:'torch', e:'🔦', n:['ضو', 'Flashlight', 'El feneri'] },
    { id:'book', e:'📖', n:['كتاب', 'Book', 'Kitap'], give:true },
    { id:'teddy', e:'🧸', n:['دبدوب', 'Teddy', 'Ayıcık'], give:true },
    { id:'phone', e:'📱', n:['تلفون لعبة', 'Toy phone', 'Oyuncak telefon'] },
    { id:'sandwich', e:'🥪', n:['سندويشة', 'Sandwich', 'Sandviç'], give:true, eat:true },
    { id:'juice', e:'🧃', n:['عصير', 'Juice', 'Meyve suyu'], give:true, eat:true },
    { id:'apple', e:'🍎', n:['تفاحة', 'Apple', 'Elma'], give:true, eat:true },
    { id:'cupcake', e:'🧁', n:['كب كيك', 'Cupcake', 'Kek'], give:true, eat:true },
    { id:'bag', e:'🛍️', n:['كيس أغراض', 'Shopping bag', 'Alışveriş poşeti'], give:true },
    { id:'hose', e:'💦', n:['خرطوم', 'Hose', 'Hortum'] },
    { id:'scanner', e:'📟', n:['قارئ', 'Scanner', 'Okuyucu'] },
    { id:'wand', e:'⭐', n:['نجمة', 'Star', 'Yıldız'] }
  ];
  const TOY_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const CHEF_FOOD = [9, 11, 12, 2, 10];
  const itemIdx = id => ITEMS.findIndex(i => i && i.id === id);

  /* ---------- faces (canvas), shared per skin+face ---------- */
  const faceCache = new Map();
  function faceMat(skin, f){
    const k = skin + '|' + f; if(faceCache.has(k)) return faceCache.get(k);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
    x.fillStyle = skin; x.fillRect(0, 0, 128, 128);
    const ink = '#2b1a12';
    x.fillStyle = 'rgba(255,110,130,.38)'; for(const s of [-1, 1]){ x.beginPath(); x.ellipse(64 + s * 38, 80, 11, 7, 0, 0, 6.3); x.fill(); }
    for(const s of [-1, 1]){
      const ex = 64 + s * 24, ey = 56;
      if(f === 1 || f === 4){ x.strokeStyle = ink; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.arc(ex, ey + 6, 9, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); continue; }
      if(f === 3){ x.fillStyle = ink; x.fillRect(ex - 9, ey - 2, 18, 6); continue; }
      const rw = f === 2 ? 11 : f === 5 ? 8 : 9, rh = f === 2 ? 13 : f === 5 ? 8 : 12;
      x.fillStyle = ink; x.beginPath(); x.ellipse(ex, ey, rw, rh, 0, 0, 6.3); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(ex - 3, ey - 4, f === 2 ? 4.5 : 3.5, 0, 6.3); x.fill();
      if(f === 2){ x.beginPath(); x.arc(ex + 4, ey + 4, 2, 0, 6.3); x.fill(); }
    }
    x.strokeStyle = ink; x.fillStyle = ink; x.lineWidth = 5; x.lineCap = 'round';
    if(f === 4 || f === 2){ x.beginPath(); x.moveTo(50, 84); x.quadraticCurveTo(64, 104, 78, 84); x.closePath(); x.fillStyle = '#7a2a2a'; x.fill(); }
    else if(f === 5){ x.beginPath(); x.arc(64, 90, 6, 0, 6.3); x.fillStyle = '#7a2a2a'; x.fill(); }
    else { x.beginPath(); x.arc(64, 80, 12, .3, Math.PI - .3); x.stroke(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshLambertMaterial({ map:t }); faceCache.set(k, m); return m;
  }
  const faceGeo = new THREE.PlaneGeometry(.66, .62);

  /* ---------- the figure ---------- */
  const shade = (hex, k) => '#' + _c.set(hex).multiplyScalar(k).getHexString();
  function mesh(M){ const m = new THREE.Mesh(M.geometry(), MAT); return m; }
  function pivot(parent, x, y, z){ const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
  function outfitOf(av, role){
    const R = ROLES[role] || ROLES[0], o = R.o || {};
    return { shirt:o.s || SHIRT[av.s], c1:o.c1 != null ? COLS[o.c1] : COLS[av.c1], pants:o.p || PANTS[av.p], c2:o.c2 != null ? COLS[o.c2] : COLS[av.c2],
      hat:o.hat || HAT[av.t], hcol:o.hcol != null ? COLS[o.hcol] : COLS[av.c3], acc:o.x || ACC[av.a], role:R.id };
  }
  function build(avIn, role = 0, opt = {}){
    const av = normAv(avIn), O = outfitOf(av, role), skin = SKIN[av.b], hair = HAIRC[av.hc], scarfC = COLS[av.sc];
    const root = new THREE.Group(), body = pivot(root, 0, 0, 0);
    const shoe = '#3a2a22';
    const long = O.shirt === 'dress' || O.pants === 'skirt';
    // torso (+ skirt / dress / extras)
    const T = new Merge();
    T.b(0, .92, 0, .56, .6, .32, O.c1);
    if(O.shirt === 'hoodie'){ T.b(0, 1.16, -.2, .46, .26, .1, shade(O.c1, .9)); T.b(0, .78, .165, .36, .16, .02, shade(O.c1, .85)); }
    if(O.shirt === 'jacket'){ T.b(0, .95, .162, .16, .54, .02, O.role === 'doctor' ? '#cfe6ff' : '#f4f4f4'); T.b(-.12, .82, .165, .1, .1, .02, shade(O.c1, .85)); }
    if(O.shirt === 'sweater') T.b(0, 1.2, 0, .4, .06, .34, shade(O.c1, .8));
    if(O.shirt === 'dress') T.add(G.frus, 0, .36, 0, .43, .58, .3, 0, 0, 0, O.c1);
    else if(O.pants === 'skirt') T.add(G.frus, 0, .36, 0, .43, .58, .3, 0, 0, 0, O.c2);
    else T.b(0, .65, 0, .54, .1, .3, O.c2);
    if(O.pants === 'overalls'){ T.b(0, .86, .165, .36, .34, .02, O.c2); for(const s of [-1, 1]) T.b(s * .15, 1.08, .165, .06, .26, .02, O.c2); }
    if(O.acc === 'scarf'){ T.b(0, 1.2, 0, .5, .1, .36, scarfC); T.b(.12, 1.02, .175, .1, .3, .03, scarfC); }
    if(O.acc === 'bowtie'){ T.b(-.06, 1.16, .17, .1, .08, .03, '#e8304f'); T.b(.06, 1.16, .17, .1, .08, .03, '#e8304f'); }
    if(O.acc === 'backpack'){ T.b(0, .92, -.24, .4, .44, .16, COLS[av.c3]); T.b(0, .8, -.33, .3, .14, .04, shade(COLS[av.c3], .85)); }
    if(O.acc === 'cape') T.b(0, .78, -.18, .5, .78, .03, COLS[av.c3]);
    if(O.acc === 'stetho'){ T.add(G.torus, 0, 1.14, .05, .17, .17, .5, Math.PI / 2, 0, 0, '#4a5060'); T.b(.08, .96, .17, .06, .06, .03, '#9aa4b8'); }
    if(O.acc === 'badge') T.b(-.14, 1.04, .165, .09, .1, .02, '#ffd23f');
    if(O.acc === 'wings'){ T.b(-.14, 1.06, .165, .14, .04, .02, '#ffd23f'); for(const y of [.98, .88, .78]) T.b(0, y, .165, .04, .04, .02, '#ffd23f'); }
    if(O.acc === 'apron' || O.acc === 'apronG'){ const ac = O.acc === 'apron' ? '#ffffff' : '#2f9c55'; T.b(0, .82, .17, .42, .46, .02, ac); T.b(0, 1.1, .17, .3, .12, .02, ac); if(O.acc === 'apronG') T.b(-.1, 1.0, .182, .1, .05, .01, '#ffffff'); }
    if(O.shirt === 'dress' || O.pants === 'skirt') T.b(0, .1, 0, .01, .01, .01, O.c2);
    body.add(mesh(T));
    // legs
    const legs = [-1, 1].map(s => {
      const p = pivot(body, s * .13, .62, 0), Lg = new Merge();
      if(O.pants === 'shorts'){ Lg.b(0, -.15, 0, .22, .3, .24, O.c2); Lg.b(0, -.42, 0, .2, .26, .22, skin); }
      else Lg.b(0, -.28, 0, .22, .56, .24, long ? shade(O.c2, .95) : O.c2);
      Lg.b(0, -.57, .03, .24, .1, .3, shoe);
      p.add(mesh(Lg)); return p;
    });
    // arms
    const arms = [-1, 1].map(s => {
      const p = pivot(body, s * .37, 1.17, 0), A = new Merge();
      if(O.shirt === 'tee'){ A.b(0, -.1, 0, .18, .22, .2, O.c1); A.b(0, -.36, 0, .15, .32, .17, skin); }
      else { A.b(0, -.22, 0, .18, .46, .2, O.shirt === 'dress' ? O.c1 : O.c1); A.b(0, -.5, 0, .15, .1, .17, skin); }
      p.add(mesh(A)); return p;
    });
    const hand = pivot(arms[1], 0, -.56, .04);
    // head
    const head = pivot(body, 0, 1.22, 0), H = new Merge();
    H.b(0, .31, 0, .66, .62, .6, skin);
    const hairOn = HAIR[av.h];
    const hb = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => H.b(x, y, z, sx, sy, sz, hair, rx, ry, rz);
    if(hairOn === 'wrap'){
      const w = scarfC;
      H.b(0, .66, 0, .74, .12, .68, w); H.b(0, .3, -.33, .74, .8, .1, w); for(const s of [-1, 1]) H.b(s * .355, .3, .02, .06, .8, .66, w);
      H.b(0, -.03, .04, .74, .12, .62, w); H.b(0, .58, .31, .74, .1, .06, w); H.b(0, -.1, -.05, .62, .16, .44, w);
    } else if(hairOn !== 'none'){
      hb(0, .66, -.02, .7, .14, .66);
      if(hairOn !== 'spiky') hb(0, .58, .3, .7, .1, .06);
      if(hairOn === 'short' || hairOn === 'spiky' || hairOn === 'pony' || hairOn === 'bun'){ hb(0, .44, -.31, .7, .44, .08); for(const s of [-1, 1]) hb(s * .34, .5, -.08, .06, .28, .46); }
      if(hairOn === 'spiky') for(let i = 0; i < 5; i++) H.add(G.cone, -.24 + i * .12, .8, -.02 + (i % 2) * .08, .08, .2, .08, 0, 0, (i - 2) * .2, hair);
      if(hairOn === 'bob'){ hb(0, .34, -.31, .72, .6, .08); for(const s of [-1, 1]) hb(s * .35, .36, -.02, .06, .56, .6); }
      if(hairOn === 'long'){ hb(0, .1, -.33, .72, 1.0, .1); for(const s of [-1, 1]) hb(s * .35, .3, -.04, .06, .68, .56); }
      if(hairOn === 'pony'){ hb(0, .52, -.4, .14, .14, .14); hb(0, .28, -.44, .14, .42, .12); }
      if(hairOn === 'curly'){ for(let i = 0; i < 9; i++){ const a = i / 9 * Math.PI * 2; hb(Math.cos(a) * .3, .7, Math.sin(a) * .28 - .02, .2, .18, .2); } hb(0, .4, -.32, .7, .48, .1); for(const s of [-1, 1]) hb(s * .35, .44, -.06, .08, .4, .44); }
      if(hairOn === 'bun') hb(0, .82, -.12, .24, .2, .24);
    }
    const hc = O.hcol;
    const y0 = hairOn === 'none' ? .62 : hairOn === 'wrap' ? .72 : .73;
    switch(O.hat){
      case 'cap': H.b(0, y0 + .08, 0, .72, .18, .66, hc); H.b(0, y0 - .01, .42, .56, .04, .3, hc); break;
      case 'pcap': H.b(0, y0 + .1, 0, .76, .2, .7, hc); H.b(0, y0 - .02, .4, .6, .04, .24, '#1d2230'); H.b(0, y0 + .08, .356, .14, .1, .02, '#ffd23f'); break;
      case 'beanie': H.b(0, y0 + .08, 0, .74, .26, .68, hc); H.b(0, y0 + .26, 0, .12, .12, .12, shade(hc, .85)); break;
      case 'sunhat': H.b(0, y0 - .02, 0, 1.06, .04, 1.0, hc); H.b(0, y0 + .1, 0, .62, .2, .58, hc); break;
      case 'bow': H.b(-.12, y0 + .02, .05, .18, .14, .06, hc, 0, 0, .3); H.b(.12, y0 + .02, .05, .18, .14, .06, hc, 0, 0, -.3); H.b(0, y0 + .02, .05, .07, .08, .08, shade(hc, .8)); break;
      case 'flower': for(let i = 0; i < 5; i++){ const a = i / 5 * 6.283; H.b(.26 + Math.cos(a) * .07, y0 - .06 + Math.sin(a) * .07, .26, .07, .07, .04, hc); } H.b(.26, y0 - .06, .28, .05, .05, .04, '#ffd23f'); break;
      case 'crown': H.b(0, y0 + .04, 0, .58, .1, .54, hc); for(const [x, z] of [[-.22, .22], [.22, .22], [-.22, -.22], [.22, -.22]]) H.b(x, y0 + .14, z, .1, .14, .1, hc); break;
      case 'band': H.b(0, y0 - .04, 0, .74, .08, .68, hc); break;
      case 'helmet': H.b(0, y0 + .1, 0, .78, .28, .72, hc); H.b(0, y0 - .02, -.36, .82, .06, .2, hc); H.b(0, y0 + .14, .37, .16, .14, .04, '#e8304f'); break;
      case 'chef': H.b(0, y0 + .2, 0, .62, .44, .6, '#ffffff'); H.b(0, y0 + .46, 0, .72, .16, .7, '#ffffff'); break;
    }
    if(O.acc === 'glasses' || O.acc === 'shades'){
      const fr = O.acc === 'shades' ? '#1d1d24' : '#3b3f4a', ln = O.acc === 'shades' ? '#26303f' : '#d8f0ff';
      for(const s of [-1, 1]){ H.b(s * .16, .34, .305, .2, .16, .02, fr); H.b(s * .16, .34, .315, .15, .11, .02, ln); }
      H.b(0, .36, .31, .1, .03, .02, fr);
    }
    head.add(mesh(H));
    const face = new THREE.Mesh(faceGeo, faceMat(skin, av.f)); face.position.set(0, .3, .301); head.add(face);
    root.userData = { body, legs, arms, head, hand, face, role, item:0, itemObj:null, balloon:null };
    return root;
  }

  /* ---------- items in the hand ---------- */
  const itemGeoCache = new Map();
  function itemGeo(id){
    if(itemGeoCache.has(id)) return itemGeoCache.get(id);
    const M = new Merge();
    switch(id){
      case 'ball': M.add(G.sph, 0, -.12, .1, .13, .13, .13, 0, 0, 0, '#ffffff'); M.add(G.sph, 0, -.12, .1, .132, .05, .132, 0, 0, 0, '#3a8fd0'); break;
      case 'icecream': M.add(G.cone, 0, -.06, .06, .06, .18, .06, Math.PI, 0, 0, '#e0a35a'); M.add(G.sph, 0, .06, .06, .08, .08, .08, 0, 0, 0, '#ffd1e0'); break;
      case 'balloon': M.b(0, .5, .05, .01, 1.0, .01, '#ffffff'); break;
      case 'camera': M.b(0, -.06, .12, .22, .14, .1, '#3b3f4a'); M.add(G.cyl, 0, -.06, .19, .045, .05, .045, Math.PI / 2, 0, 0, '#9ad8ff'); break;
      case 'torch': M.add(G.cyl, 0, -.06, .12, .04, .24, .04, Math.PI / 2, 0, 0, '#ffd23f'); M.add(G.cyl, 0, -.06, .25, .06, .04, .06, Math.PI / 2, 0, 0, '#fff7c0'); break;
      case 'book': M.b(0, -.08, .1, .22, .28, .06, '#7d5cff'); M.b(0, -.08, .1, .2, .26, .065, '#ffffff'); break;
      case 'teddy': M.b(0, -.12, .12, .16, .18, .12, '#b07a50'); M.b(0, .02, .12, .14, .12, .12, '#b07a50'); for(const s of [-1, 1]) M.b(s * .06, .09, .12, .05, .05, .04, '#8a5a2b'); M.b(0, .01, .18, .05, .04, .02, '#f3c49a'); break;
      case 'phone': M.b(0, -.06, .1, .09, .17, .03, '#7d5cff'); M.b(0, -.05, .116, .07, .12, .005, '#cfe9ff'); break;
      case 'sandwich': M.b(0, -.08, .1, .2, .05, .16, '#f2c27a'); M.b(0, -.05, .1, .21, .02, .17, '#5ed66a'); M.b(0, -.02, .1, .2, .05, .16, '#f2c27a'); break;
      case 'juice': M.b(0, -.06, .1, .1, .18, .07, '#ff8a3d'); M.add(G.cyl, .02, .07, .1, .008, .1, .008, 0, 0, .2, '#ffffff'); break;
      case 'apple': M.add(G.sph, 0, -.08, .1, .09, .09, .09, 0, 0, 0, '#e8304f'); M.b(0, .02, .1, .015, .05, .015, '#5a3418'); break;
      case 'cupcake': M.add(G.frus, 0, -.11, .1, .08, .08, .08, Math.PI, 0, 0, '#ff8fb1'); M.add(G.sph, 0, -.04, .1, .08, .06, .08, 0, 0, 0, '#fff4e0'); break;
      case 'bag': M.b(0, -.2, .08, .24, .24, .1, '#f2d39a'); M.add(G.torus, 0, -.06, .08, .07, .07, .1, 0, 0, 0, '#c9a060'); break;
      case 'hose': M.add(G.cyl, 0, -.06, .2, .04, .36, .04, Math.PI / 2, 0, 0, '#c8c8c8'); M.add(G.cyl, 0, -.06, .02, .05, .1, .05, Math.PI / 2, 0, 0, '#e8304f'); break;
      case 'scanner': M.b(0, -.06, .1, .08, .16, .08, '#3b3f4a'); M.b(0, .02, .16, .1, .06, .1, '#3b3f4a'); M.b(0, .02, .215, .08, .04, .01, '#e8304f'); break;
      case 'wand': M.add(G.cyl, 0, .02, .08, .015, .32, .015, 0, 0, 0, '#ffffff'); M.add(new THREE.OctahedronGeometry(1, 0), 0, .22, .08, .09, .09, .04, 0, 0, 0, '#ffd23f'); break;
    }
    const g = M.empty ? null : M.geometry(); itemGeoCache.set(id, g); return g;
  }
  const balloonMat = new THREE.MeshLambertMaterial({ color:0xe8304f, emissive:0x400010 });
  const balloonGeo = new THREE.SphereGeometry(.26, 12, 10).scale(1, 1.15, 1);
  function setItem(ch, idx){
    const u = ch.userData; idx = idx | 0; if(u.item === idx) return; u.item = idx;
    if(u.itemObj){ u.hand.remove(u.itemObj); u.itemObj = null; }
    const it = ITEMS[idx]; if(!it) return;
    const g = itemGeo(it.id); if(!g) return;
    const m = new THREE.Mesh(g, MAT); u.hand.add(m); u.itemObj = m;
    if(it.id === 'balloon'){ const b = new THREE.Mesh(balloonGeo, balloonMat); b.position.set(0, 1.12, .05); m.add(b); }
  }

  /* ---------- poses ----------
     a: 0 idle · 1 move · 2 air · 3 wave · 4 dance · 5 sit · 6 clap · 7 drive · 8 swing · 9 slide · 10 lie · 11 use tool / item */
  function pose(ch, s){
    const u = ch.userData, t = s.t, m = s.m || 0, L = u.legs, A = u.arms, B = u.body;
    B.position.set(0, 0, 0); B.rotation.set(0, 0, 0); u.head.rotation.set(0, 0, 0);
    for(const p of L) p.rotation.set(0, 0, 0); for(const p of A) p.rotation.set(0, 0, 0);
    const a = s.a | 0, holding = u.item > 0;
    if(a === 1 || (a === 0 && m > .05)){
      const ph = t * (6 + m * 6), k = .25 + .65 * m;
      L[0].rotation.x = Math.sin(ph) * k; L[1].rotation.x = -Math.sin(ph) * k;
      A[0].rotation.x = -Math.sin(ph) * k * .9; A[1].rotation.x = Math.sin(ph) * k * .9;
      B.position.y = Math.abs(Math.cos(ph)) * .05 * m;
    } else if(a === 2){
      L[0].rotation.x = -.6; L[1].rotation.x = .3; A[0].rotation.z = -2.2; A[1].rotation.z = 2.2;
    } else if(a === 3){
      A[1].rotation.z = 2.6 + Math.sin(t * 10) * .35; A[0].rotation.x = Math.sin(t * 2) * .05; u.head.rotation.z = Math.sin(t * 3) * .08;
    } else if(a === 4){
      const ph = t * 7; B.position.y = Math.abs(Math.sin(ph)) * .1; B.rotation.y = Math.sin(ph * .5) * .4;
      A[0].rotation.z = -1.6 - Math.sin(ph) * .9; A[1].rotation.z = 1.6 - Math.sin(ph) * .9; L[0].rotation.x = Math.max(0, Math.sin(ph)) * .5; L[1].rotation.x = Math.max(0, -Math.sin(ph)) * .5;
      u.head.rotation.z = Math.sin(ph) * .15;
    } else if(a === 5 || a === 7 || a === 8){
      L[0].rotation.x = L[1].rotation.x = -1.5; B.position.y = -.05;
      if(a === 7){ A[0].rotation.x = A[1].rotation.x = -1.1; }
      else if(a === 8){ const sw = Math.sin(t * 2.6); A[0].rotation.x = A[1].rotation.x = -2.6; L[0].rotation.x = L[1].rotation.x = -1.5 + sw * .4; B.rotation.x = -sw * .15; }
      else { A[0].rotation.x = A[1].rotation.x = -.3; }
    } else if(a === 6){
      const c = Math.sin(t * 14); A[0].rotation.x = A[1].rotation.x = -1.3; A[0].rotation.z = .5 + c * .25; A[1].rotation.z = -.5 - c * .25;
    } else if(a === 9){
      L[0].rotation.x = L[1].rotation.x = -1.4; A[0].rotation.z = -2.4; A[1].rotation.z = 2.4; B.rotation.x = -.35;
    } else if(a === 10){
      B.rotation.x = -Math.PI / 2; B.position.set(0, .35, .9); A[0].rotation.z = -.2; A[1].rotation.z = .2;
    } else if(a === 11){
      A[1].rotation.x = -1.45 + Math.sin(t * 18) * .06;
    } else {
      B.position.y = Math.sin(t * 2) * .012; A[0].rotation.z = -.06; A[1].rotation.z = .06;
    }
    if(holding && (a <= 2) ) A[1].rotation.x = Math.min(A[1].rotation.x, -.55);
    if(u.item === 3 && u.itemObj && u.itemObj.children[0]) u.itemObj.children[0].position.x = Math.sin(t * 1.3) * .08;
  }
  return { build, pose, setItem, normAv, randAv, DEF_AV, AVK, SKIN, COLS, HAIRC, HAIR, SHIRT, PANTS, HAT, ACC, FACES, ROLES, TITLES, ITEMS, TOY_IDS, CHEF_FOOD, itemIdx, Merge, G, MAT };
}
