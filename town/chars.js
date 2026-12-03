/* «بلدة بوبو» — our own blocky townsfolk: a box head with a face drawn from a small canvas atlas, a box body and box limbs.
   Each figure is ONE skinned mesh (one draw call): every box belongs rigidly to one bone (body, legs, arms, head),
   the bones are the old pivots, so the poses just rotate them. Held items hang from a hand group under the right arm.
   Avatar = small object of integer choices (validated with normAv). Roles swap the outfit and give a tool.
   OUTFITS = ready-made full looks (all modest: long sleeves or tees with long trousers, long skirts / dresses, knee shorts at most). */
export function makeChars(THREE){
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _c = new THREE.Color(), _n = new THREE.Matrix3();
  /* non-indexed copies of the base shapes, made once */
  const flatCache = new WeakMap();
  function flatOf(geo){
    let f = flatCache.get(geo); if(f) return f;
    const g = geo.index ? geo.toNonIndexed() : geo;
    f = { p:g.attributes.position.array, n:g.attributes.normal.array, uv:g.attributes.uv ? g.attributes.uv.array : null };
    flatCache.set(geo, f); return f;
  }
  /* merges many coloured shapes into one geometry. tag: optional number written per vertex (attribute 'hid'). */
  class Merge{
    constructor(tagged){ this.p = []; this.n = []; this.c = []; this.h = tagged ? [] : null; this.tag = 0; }
    add(geo, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, color = 0xffffff){
      const f = flatOf(geo);
      _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); _n.getNormalMatrix(_m);
      const e = _m.elements, ne = _n.elements, pa = f.p, na = f.n; _c.set(color);
      const P = this.p, Nn = this.n, Cc = this.c, cr = _c.r, cg = _c.g, cb = _c.b, H = this.h, tg = this.tag;
      for(let i = 0; i < pa.length; i += 3){
        const px = pa[i], py = pa[i + 1], pz = pa[i + 2];
        P.push(e[0] * px + e[4] * py + e[8] * pz + e[12], e[1] * px + e[5] * py + e[9] * pz + e[13], e[2] * px + e[6] * py + e[10] * pz + e[14]);
        const nx = na[i], ny = na[i + 1], nz = na[i + 2];
        let ox = ne[0] * nx + ne[3] * ny + ne[6] * nz, oy = ne[1] * nx + ne[4] * ny + ne[7] * nz, oz = ne[2] * nx + ne[5] * ny + ne[8] * nz;
        const l = Math.hypot(ox, oy, oz) || 1; Nn.push(ox / l, oy / l, oz / l);
        Cc.push(cr, cg, cb); if(H) H.push(tg);
      }
      return this;
    }
    b(x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0){ return this.add(G.box, x, y, z, sx, sy, sz, rx, ry, rz, color); }
    get empty(){ return !this.p.length; }
    get count(){ return this.p.length / 3; }
    geometry(){
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      if(this.h) g.setAttribute('hid', new THREE.Float32BufferAttribute(this.h, 1));
      g.computeBoundingSphere(); g.computeBoundingBox(); return g;
    }
  }
  const G = { box:new THREE.BoxGeometry(1, 1, 1), cyl:new THREE.CylinderGeometry(1, 1, 1, 10), cyl6:new THREE.CylinderGeometry(1, 1, 1, 6), cone:new THREE.ConeGeometry(1, 1, 10), cone6:new THREE.ConeGeometry(1, 1, 6),
    sph:new THREE.SphereGeometry(1, 12, 9), sph6:new THREE.SphereGeometry(1, 7, 5), frus:new THREE.CylinderGeometry(.75, 1, 1, 4, 1).rotateY(Math.PI / 4), torus:new THREE.TorusGeometry(1, .2, 6, 14), plane:new THREE.PlaneGeometry(1, 1) };
  const MAT = new THREE.MeshLambertMaterial({ vertexColors:true });

  /* ---------- choices (new ones are only ever appended, so old saves keep their meaning) ---------- */
  const SKIN = ['#ffdcbd', '#f3c49a', '#d9a173', '#b07a50', '#7d4f31', '#5a3620', '#8fd0ff', '#9be38a', '#ffd75e', '#c9a6ff'];
  const COLS = ['#e8304f', '#ff8a3d', '#ffd23f', '#5ed66a', '#2fb7a6', '#3a8fd0', '#2b3f8f', '#7d5cff', '#c77dff', '#ff8fb1', '#ffffff', '#3b3f4a', '#8a5a2b', '#a6e3ff', '#c8ccd4', '#e2c79a', '#1f6a4a', '#7a1f35'];
  const HAIRC = ['#2a1a10', '#5a3418', '#9a5a28', '#e2b868', '#c2502a', '#141414', '#d2d2d2', '#6a4a8a'];
  const HAIR = ['none', 'short', 'spiky', 'bob', 'long', 'pony', 'curly', 'bun', 'wrap'];
  const SHIRT = ['tee', 'long', 'hoodie', 'jacket', 'dress', 'sweater', 'jersey', 'coat', 'suit', 'vest', 'chefcoat'];
  const PANTS = ['long', 'shorts', 'skirt', 'overalls', 'joggers', 'boots'];
  const HAT = ['none', 'cap', 'beanie', 'sunhat', 'bow', 'flower', 'crown', 'band', 'cowboy', 'astro', 'chefhat', 'hood', 'phones', 'beret', 'visor'];
  const ACC = ['none', 'glasses', 'shades', 'backpack', 'scarf', 'bowtie', 'cape', 'tie', 'satchel', 'airpack', 'apron', 'medal'];
  const FACES = 6;
  const AVK = { b:SKIN.length, f:FACES, h:HAIR.length, hc:HAIRC.length, sc:COLS.length, s:SHIRT.length, c1:COLS.length, p:PANTS.length, c2:COLS.length, t:HAT.length, c3:COLS.length, a:ACC.length };
  const DEF_AV = { b:1, f:0, h:1, hc:1, sc:9, s:0, c1:5, p:0, c2:6, t:0, c3:0, a:0 };
  function normAv(o){
    const r = {};
    for(const k of Object.keys(AVK)){ const v = o && typeof o === 'object' ? o[k] : undefined; r[k] = (typeof v === 'number' && isFinite(v)) ? clamp(Math.floor(v), 0, AVK[k] - 1) : DEF_AV[k]; }
    return r;
  }
  const ix = (list, id) => list.indexOf(id);
  /* ready-made looks: they change only the clothes (s, c1, p, c2, t, c3, a, and sc for a scarf); skin, face and hair stay yours */
  const OUTFITS = [
    { e:'🏃', n:['رياضي', 'Sporty', 'Sportif'], o:{ s:'jersey', c1:0, p:'joggers', c2:6, t:'visor', c3:10, a:'none' } },
    { e:'🎒', n:['مدرسة', 'School', 'Okul'], o:{ s:'long', c1:13, p:'long', c2:6, t:'none', c3:0, a:'backpack' } },
    { e:'🧑‍🍳', n:['طبّاخ', 'Chef', 'Aşçı'], o:{ s:'chefcoat', c1:10, p:'long', c2:11, t:'chefhat', c3:10, a:'none' } },
    { e:'❄️', n:['شتوي', 'Winter', 'Kışlık'], o:{ s:'coat', c1:0, p:'long', c2:11, t:'beanie', c3:10, a:'scarf', sc:10 } },
    { e:'👔', n:['أنيق', 'Smart', 'Şık'], o:{ s:'jacket', c1:6, p:'long', c2:11, t:'none', c3:0, a:'tie' } },
    { e:'🏖️', n:['بحر', 'Beach', 'Plaj'], o:{ s:'long', c1:4, p:'shorts', c2:15, t:'sunhat', c3:2, a:'shades' } },
    { e:'🧥', n:['هودي', 'Hoodie', 'Kapüşonlu'], o:{ s:'hoodie', c1:14, p:'joggers', c2:11, t:'none', c3:0, a:'none' } },
    { e:'🤠', n:['كاوبوي', 'Cowboy', 'Kovboy'], o:{ s:'vest', c1:12, p:'boots', c2:5, t:'cowboy', c3:12, a:'none' } },
    { e:'🧑‍🚀', n:['رائد فضاء', 'Astronaut', 'Astronot'], o:{ s:'suit', c1:10, p:'boots', c2:10, t:'astro', c3:10, a:'airpack' } },
    { e:'✏️', n:['رسّام', 'Artist', 'Ressam'], o:{ s:'long', c1:10, p:'overalls', c2:5, t:'beret', c3:0, a:'none' } },
    { e:'🌸', n:['ربيع', 'Spring', 'Bahar'], o:{ s:'dress', c1:9, p:'skirt', c2:9, t:'flower', c3:2, a:'none' } },
    { e:'⚽', n:['كرة قدم', 'Football', 'Futbol'], o:{ s:'jersey', c1:5, p:'shorts', c2:10, t:'band', c3:10, a:'none' } },
    { e:'🧭', n:['مستكشف', 'Explorer', 'Kâşif'], o:{ s:'jacket', c1:15, p:'boots', c2:12, t:'sunhat', c3:15, a:'satchel' } },
    { e:'👑', n:['ملكي', 'Royal', 'Kraliyet'], o:{ s:'dress', c1:7, p:'skirt', c2:7, t:'crown', c3:2, a:'cape' } },
    { e:'🎮', n:['ألعاب', 'Gamer', 'Oyuncu'], o:{ s:'hoodie', c1:7, p:'long', c2:11, t:'phones', c3:11, a:'none' } },
    { e:'🔬', n:['عالِم', 'Scientist', 'Bilim insanı'], o:{ s:'coat', c1:10, p:'long', c2:6, t:'none', c3:0, a:'glasses' } },
    { e:'🌙', n:['بيجاما', 'Pyjamas', 'Pijama'], o:{ s:'long', c1:13, p:'long', c2:13, t:'beanie', c3:13, a:'none' } },
    { e:'🌾', n:['مزارع', 'Farmer', 'Çiftçi'], o:{ s:'long', c1:0, p:'overalls', c2:5, t:'sunhat', c3:15, a:'none' } },
    { e:'🥾', n:['رحلة جبل', 'Hiker', 'Yürüyüşçü'], o:{ s:'jacket', c1:16, p:'boots', c2:11, t:'beanie', c3:1, a:'backpack' } },
    { e:'✨', n:['حفلة', 'Party', 'Parti'], o:{ s:'sweater', c1:9, p:'skirt', c2:7, t:'bow', c3:0, a:'none' } },
    { e:'🏅', n:['بطل', 'Champion', 'Şampiyon'], o:{ s:'jersey', c1:2, p:'joggers', c2:11, t:'cap', c3:2, a:'medal' } },
    { e:'🎩', n:['حفلة رسمية', 'Formal', 'Resmî'], o:{ s:'jacket', c1:11, p:'long', c2:11, t:'none', c3:0, a:'bowtie' } },
    { e:'🧶', n:['دافي', 'Cosy', 'Sıcacık'], o:{ s:'sweater', c1:17, p:'long', c2:15, t:'beanie', c3:17, a:'scarf', sc:15 } },
    { e:'⛵', n:['بحّار', 'Sailor', 'Denizci'], o:{ s:'long', c1:10, p:'long', c2:6, t:'cap', c3:6, a:'none' } }
  ];
  function wearOutfit(av, i){
    const O = OUTFITS[i]; if(!O) return normAv(av);
    const o = O.o, r = Object.assign({}, av, { s:ix(SHIRT, o.s), c1:o.c1, p:ix(PANTS, o.p), c2:o.c2, t:ix(HAT, o.t), c3:o.c3, a:ix(ACC, o.a) });
    if(o.sc != null) r.sc = o.sc;
    return normAv(r);
  }
  /* which ready-made look the avatar wears right now (-1 = none) */
  function outfitOf(av){
    return OUTFITS.findIndex(O => { const o = O.o; return av.s === ix(SHIRT, o.s) && av.c1 === o.c1 && av.p === ix(PANTS, o.p) && av.c2 === o.c2 && av.t === ix(HAT, o.t) && av.a === ix(ACC, o.a); });
  }
  function randAv(rnd){
    const r = {}; for(const k of Object.keys(AVK)) r[k] = Math.floor(rnd() * AVK[k]);
    if(r.b > 5 && rnd() < .7) r.b = Math.floor(rnd() * 6);
    if(rnd() < .65) return wearOutfit(r, Math.floor(rnd() * OUTFITS.length));
    r.s = Math.floor(rnd() * 6); r.p = Math.floor(rnd() * 4); r.t = rnd() < .6 ? 0 : Math.floor(rnd() * 8); r.a = rnd() < .5 ? 0 : Math.floor(rnd() * 7);
    return r;
  }

  /* ---------- roles: outfit + one tool ---------- */
  const ROLES = [
    { id:'kid',     e:'🧒', n:['ولد', 'Kid', 'Çocuk'],              tool:'bubbles', tn:['فقاعات', 'Bubbles', 'Baloncuk'] },
    { id:'doctor',  e:'🩺', n:['دكتور', 'Doctor', 'Doktor'],        tool:'check',   tn:['فحص بيلمع', 'Sparkle check-up', 'Parıltılı muayene'],  o:{ s:'coat', c1:10, p:'long', c2:13, x:'stetho' } },
    { id:'police',  e:'👮', n:['شرطي', 'Police officer', 'Polis'],   tool:'whistle', tn:['صفّارة الأمان', 'Safety whistle', 'Güvenlik düdüğü'],  o:{ s:'long', c1:6, p:'long', c2:6, hat:'pcap', hcol:6, x:'badge' } },
    { id:'fire',    e:'🧑‍🚒', n:['إطفائي', 'Firefighter', 'İtfaiyeci'], tool:'hose',  tn:['خرطوم مي', 'Water hose', 'Su hortumu'],  o:{ s:'jacket', c1:0, p:'boots', c2:11, hat:'helmet', hcol:2 } },
    { id:'teacher', e:'📚', n:['أستاذ', 'Teacher', 'Öğretmen'],      tool:'star',    tn:['نجمة ذهبية', 'Gold star', 'Altın yıldız'],  o:{ s:'sweater', c1:4, p:'skirt', c2:12, x:'glasses' } },
    { id:'chef',    e:'🧑‍🍳', n:['طبّاخ', 'Chef', 'Aşçı'],            tool:'cook',    tn:['اطبخ أكلة', 'Cook a snack', 'Atıştırmalık pişir'],  o:{ s:'chefcoat', c1:10, p:'long', c2:11, hat:'chefhat', hcol:10, x:'apron' } },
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

  /* ---------- faces: one 512×512 atlas, 8×8 tiles (skin × face); the last tile is plain white for everything else ---------- */
  const atlasCv = document.createElement('canvas'); atlasCv.width = atlasCv.height = 512;
  {
    const x = atlasCv.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 512, 512);
    const ink = '#2b1a12';
    SKIN.forEach((skin, si) => { for(let f = 0; f < FACES; f++){
      const t = si * FACES + f, ox = (t % 8) * 64, oy = Math.floor(t / 8) * 64;
      x.save(); x.translate(ox, oy); x.scale(.5, .5);
      x.fillStyle = skin; x.fillRect(-4, -4, 136, 136);
      x.fillStyle = 'rgba(255,110,130,.38)'; for(const s of [-1, 1]){ x.beginPath(); x.ellipse(64 + s * 38, 80, 11, 7, 0, 0, 6.3); x.fill(); }
      for(const s of [-1, 1]){
        const ex = 64 + s * 24, ey = 54;
        if(f === 1 || f === 4){ x.strokeStyle = ink; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.arc(ex, ey + 6, 9, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); continue; }
        if(f === 3){ x.fillStyle = ink; x.fillRect(ex - 9, ey - 2, 18, 6); continue; }
        const rw = f === 2 ? 10 : f === 5 ? 8 : 8, rh = f === 2 ? 12 : f === 5 ? 8 : 11;
        x.fillStyle = ink; x.beginPath(); x.ellipse(ex, ey, rw, rh, 0, 0, 6.3); x.fill();
        x.fillStyle = '#fff'; x.beginPath(); x.arc(ex - 3, ey - 4, f === 2 ? 4 : 3.2, 0, 6.3); x.fill();
        if(f === 2){ x.beginPath(); x.arc(ex + 4, ey + 4, 2, 0, 6.3); x.fill(); }
        x.strokeStyle = ink; x.lineWidth = 3.5; x.lineCap = 'round'; x.beginPath(); x.moveTo(ex - 8, ey - 19 - s * 1.5); x.lineTo(ex + 8, ey - 19 + s * 1.5); x.stroke();   // brows
      }
      x.strokeStyle = ink; x.fillStyle = ink; x.lineWidth = 5; x.lineCap = 'round';
      if(f === 4 || f === 2){ x.beginPath(); x.moveTo(52, 84); x.quadraticCurveTo(64, 100, 76, 84); x.closePath(); x.fillStyle = '#7a2a2a'; x.fill(); }
      else if(f === 5){ x.beginPath(); x.arc(64, 90, 6, 0, 6.3); x.fillStyle = '#7a2a2a'; x.fill(); }
      else { x.beginPath(); x.arc(64, 80, 10, .35, Math.PI - .35); x.stroke(); }
      x.fillStyle = 'rgba(43,26,18,.25)'; x.fillRect(62, 66, 4, 6);   // nose
      x.restore();
    } });
  }
  const atlas = new THREE.CanvasTexture(atlasCv); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 2;
  const CMAT = new THREE.MeshLambertMaterial({ vertexColors:true, map:atlas });
  const WHITE_UV = [7.5 / 8, .5 / 8];

  /* ---------- the skinned builder ---------- */
  const HIP = .86, SHO = 1.44, NECK = 1.5, HK = .78;    // hip, shoulder, neck heights; head parts are drawn in "old head units" × HK
  const BONE_POS = [[0, 0, 0], [-.13, HIP, 0], [.13, HIP, 0], [-.33, SHO, 0], [.33, SHO, 0], [0, NECK, 0]];   // body, legL, legR, armL, armR, head
  class SkinMerge{
    constructor(){ this.p = []; this.n = []; this.c = []; this.uv = []; this.si = []; this.bone = 0; this.k = 1; }
    add(geo, x, y, z, sx, sy, sz, rx, ry, rz, color, uvRect){
      const f = flatOf(geo), k = this.k, o = BONE_POS[this.bone];
      _m.compose(_v.set(o[0] + x * k, o[1] + y * k, o[2] + z * k), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx * k, sy * k, sz * k)); _n.getNormalMatrix(_m);
      const e = _m.elements, ne = _n.elements, pa = f.p, na = f.n, ua = f.uv; _c.set(color);
      for(let i = 0, j = 0; i < pa.length; i += 3, j += 2){
        const px = pa[i], py = pa[i + 1], pz = pa[i + 2];
        this.p.push(e[0] * px + e[4] * py + e[8] * pz + e[12], e[1] * px + e[5] * py + e[9] * pz + e[13], e[2] * px + e[6] * py + e[10] * pz + e[14]);
        const nx = na[i], ny = na[i + 1], nz = na[i + 2];
        let ox = ne[0] * nx + ne[3] * ny + ne[6] * nz, oy = ne[1] * nx + ne[4] * ny + ne[7] * nz, oz = ne[2] * nx + ne[5] * ny + ne[8] * nz;
        const l = Math.hypot(ox, oy, oz) || 1; this.n.push(ox / l, oy / l, oz / l);
        this.c.push(_c.r, _c.g, _c.b);
        if(uvRect) this.uv.push(uvRect[0] + ua[j] * (uvRect[2] - uvRect[0]), uvRect[1] + ua[j + 1] * (uvRect[3] - uvRect[1])); else this.uv.push(WHITE_UV[0], WHITE_UV[1]);
        this.si.push(this.bone, 0, 0, 0);
      }
    }
    b(x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0){ this.add(G.box, x, y, z, sx, sy, sz, rx, ry, rz, color); }
    s(geo, x, y, z, sx, sy, sz, rx, ry, rz, color){ this.add(geo, x, y, z, sx, sy, sz, rx, ry, rz, color); }
    geometry(){
      const g = new THREE.BufferGeometry(), n = this.p.length / 3, sw = new Float32Array(n * 4);
      for(let i = 0; i < n; i++) sw[i * 4] = 1;
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      return g;
    }
  }
  const shade = (hex, k) => '#' + _c.set(hex).multiplyScalar(k).getHexString();
  function outfitFor(av, role){
    const R = ROLES[role] || ROLES[0], o = R.o || {};
    return { shirt:o.s || SHIRT[av.s], c1:o.c1 != null ? COLS[o.c1] : COLS[av.c1], pants:o.p || PANTS[av.p], c2:o.c2 != null ? COLS[o.c2] : COLS[av.c2],
      hat:o.hat || HAT[av.t], hcol:o.hcol != null ? COLS[o.hcol] : COLS[av.c3], acc:o.x || ACC[av.a], role:R.id };
  }
  function build(avIn, role = 0){
    const av = normAv(avIn), O = outfitFor(av, role), skin = SKIN[av.b], hair = HAIRC[av.hc], scarfC = COLS[av.sc], c3 = COLS[av.c3];
    const M = new SkinMerge(), shoe = O.pants === 'boots' ? shade(O.c2 === '#ffffff' ? '#e9eef6' : '#6a4024', O.c2 === '#ffffff' ? 1 : 1) : '#3a2a22';
    const long = O.shirt === 'dress' || O.pants === 'skirt';
    /* ----- body bone: torso 0.84 … 1.5 ----- */
    M.bone = 0; M.k = 1;
    const TY = 1.17, TH = .66, TW = .5, TD = .28, FZ = TD / 2 + .006;
    M.b(0, TY, 0, TW, TH, TD, O.c1);
    M.b(0, NECK - .02, 0, .16, .06, .14, skin);                    // neck
    switch(O.shirt){
      case 'hoodie': M.b(0, 1.42, -.17, .42, .24, .1, shade(O.c1, .9)); M.b(0, .98, FZ, .32, .16, .02, shade(O.c1, .85)); for(const s of [-1, 1]) M.b(s * .06, 1.3, FZ, .02, .16, .01, '#ffffff'); break;
      case 'jacket': M.b(0, 1.2, FZ, .14, .58, .02, O.role === 'doctor' ? '#cfe6ff' : '#f4f4f4'); for(const s of [-1, 1]) M.b(s * .1, 1.36, FZ + .004, .08, .22, .02, shade(O.c1, .8), 0, 0, s * .35); M.b(-.12, 1.0, FZ, .1, .1, .02, shade(O.c1, .85)); break;
      case 'sweater': M.b(0, 1.46, 0, .36, .06, .3, shade(O.c1, .8)); M.b(0, .87, 0, .52, .06, .3, shade(O.c1, .85)); break;
      case 'jersey': M.b(0, 1.2, 0, TW + .01, .08, TD + .01, '#ffffff'); M.b(0, 1.04, FZ, .14, .14, .01, '#ffffff'); M.b(0, 1.44, FZ, .16, .05, .01, shade(O.c1, .75)); break;
      case 'coat': M.b(0, .66, 0, TW + .02, .42, TD + .02, O.c1); M.b(0, 1.2, FZ + .005, .03, .7, .01, shade(O.c1, .8)); for(const s of [-1, 1]) M.b(s * .1, 1.36, FZ + .004, .08, .22, .02, shade(O.c1, .85), 0, 0, s * .35);
        for(const y of [1.25, 1.1, .95]) M.b(.05, y, FZ + .01, .04, .04, .01, shade(O.c1, .7)); break;
      case 'suit': M.b(0, .9, 0, TW + .02, .08, TD + .02, '#9aa4b8'); M.b(0, 1.24, FZ, .22, .16, .02, '#d8dee8'); M.b(-.05, 1.26, FZ + .012, .05, .05, .01, '#e8304f'); M.b(.04, 1.26, FZ + .012, .05, .05, .01, '#3a8fd0'); M.b(0, 1.46, 0, .4, .07, .32, '#d8dee8'); break;
      case 'vest': M.b(0, TY, 0, TW - .04, TH - .02, TD + .005, '#f4f1ea'); for(const s of [-1, 1]){ M.b(s * .15, TY, FZ, .18, TH - .04, .02, O.c1); } M.b(0, TY, -FZ, TW, TH - .04, .02, O.c1); break;
      case 'chefcoat': for(const y of [1.3, 1.16, 1.02]) for(const s of [-1, 1]) M.b(s * .08, y, FZ, .04, .04, .01, '#3b3f4a'); M.b(0, 1.46, 0, .3, .06, .3, shade(O.c1, .9)); break;
    }
    // lower half: dress / long skirt / belt
    if(O.shirt === 'dress') M.s(G.frus, 0, .5, 0, .42, .78, .28, 0, 0, 0, O.c1);
    else if(O.pants === 'skirt') M.s(G.frus, 0, .5, 0, .42, .78, .28, 0, 0, 0, O.c2);
    else if(O.shirt !== 'coat') M.b(0, .86, 0, .48, .1, .27, O.c2);
    if(O.pants === 'overalls'){ M.b(0, 1.04, FZ, .32, .34, .02, O.c2); for(const s of [-1, 1]) M.b(s * .14, 1.3, FZ, .06, .3, .02, O.c2); for(const s of [-1, 1]) M.b(s * .14, 1.3, -FZ, .06, .3, .02, O.c2); }
    const A = O.acc;
    if(A === 'scarf'){ M.b(0, 1.46, 0, .44, .1, .34, scarfC); M.b(.11, 1.26, FZ + .01, .1, .32, .03, scarfC); }
    if(A === 'bowtie'){ M.b(-.055, 1.42, FZ + .005, .09, .07, .03, '#e8304f'); M.b(.055, 1.42, FZ + .005, .09, .07, .03, '#e8304f'); }
    if(A === 'tie'){ M.b(0, 1.42, FZ + .005, .06, .05, .02, '#e8304f'); M.b(0, 1.22, FZ + .005, .07, .34, .02, '#e8304f'); }
    if(A === 'backpack'){ M.b(0, 1.15, -.21, .38, .46, .14, c3); M.b(0, 1.0, -.29, .28, .14, .04, shade(c3, .85)); for(const s of [-1, 1]) M.b(s * .14, 1.28, FZ, .05, .3, .015, shade(c3, .8)); }
    if(A === 'airpack'){ M.b(0, 1.15, -.23, .4, .5, .18, '#d8dee8'); for(const s of [-1, 1]) M.add(G.cyl6, s * .1, 1.2, -.34, .07, .4, .07, 0, 0, 0, '#9aa4b8'); }
    if(A === 'satchel'){ M.b(0, 1.15, FZ + .01, .06, .62, .015, '#6a4024', 0, 0, .7); M.b(.2, .88, .1, .1, .2, .22, '#8a5a2b'); }
    if(A === 'cape') M.b(0, 1.0, -.17, .48, 1.0, .03, c3);
    if(A === 'medal'){ M.b(-.07, 1.36, FZ + .005, .03, .2, .01, '#3a8fd0', 0, 0, .35); M.b(.07, 1.36, FZ + .005, .03, .2, .01, '#3a8fd0', 0, 0, -.35); M.s(G.cyl6, 0, 1.24, FZ + .02, .06, .02, .06, Math.PI / 2, 0, 0, '#ffd23f'); }
    if(A === 'stetho'){ M.s(G.torus, 0, 1.4, .05, .15, .15, .45, Math.PI / 2, 0, 0, '#4a5060'); M.b(.07, 1.22, FZ + .01, .06, .06, .03, '#9aa4b8'); }
    if(A === 'badge') M.b(-.13, 1.3, FZ, .08, .09, .02, '#ffd23f');
    if(A === 'wings'){ M.b(-.13, 1.33, FZ, .13, .04, .02, '#ffd23f'); for(const y of [1.22, 1.1, .98]) M.b(0, y, FZ, .04, .04, .02, '#ffd23f'); }
    if(A === 'apron' || A === 'apronG'){ const ac = A === 'apronG' ? '#2f9c55' : O.shirt === 'chefcoat' && O.c1 === '#ffffff' ? '#e8eef6' : '#ffffff'; M.b(0, .98, FZ + .01, .4, .56, .02, ac); M.b(0, 1.34, FZ + .01, .28, .14, .02, ac); if(A === 'apronG') M.b(-.09, 1.24, FZ + .022, .09, .05, .01, '#ffffff'); }
    /* ----- legs ----- */
    for(const s of [-1, 1]){
      M.bone = s < 0 ? 1 : 2;
      const pc = long ? shade(O.c2, .95) : O.c2;
      if(O.pants === 'shorts'){ M.b(0, -.2, 0, .2, .42, .22, O.c2); M.b(0, -.58, 0, .17, .36, .19, skin); }
      else if(O.pants === 'boots'){ M.b(0, -.25, 0, .2, .5, .22, pc); M.b(0, -.62, .01, .22, .38, .24, shoe); }
      else { M.b(0, -.38, 0, .2, .78, .22, pc); if(O.pants === 'joggers') M.b(s * .101, -.38, 0, .01, .76, .05, '#ffffff'); }
      M.b(0, -.8, .03, .22, .1, .3, shoe);
    }
    /* ----- arms ----- */
    const sleeve = O.shirt === 'vest' ? '#f4f1ea' : O.c1;
    for(const s of [-1, 1]){
      M.bone = s < 0 ? 3 : 4;
      if(O.shirt === 'tee' || O.shirt === 'jersey'){ M.b(0, -.13, 0, .16, .26, .17, sleeve); M.b(0, -.42, 0, .13, .34, .15, skin); }
      else { M.b(0, -.29, 0, .16, .56, .17, sleeve); M.b(0, -.62, 0, .13, .12, .15, O.shirt === 'suit' ? '#d8dee8' : skin); if(O.shirt === 'sweater' || O.shirt === 'coat') M.b(0, -.55, 0, .17, .05, .18, shade(sleeve, .8)); }
    }
    /* ----- head (drawn in old head units, scaled by HK) ----- */
    M.bone = 5; M.k = HK;
    const H = { b:(x, y, z, sx, sy, sz, col, rx = 0, ry = 0, rz = 0) => M.b(x, y, z, sx, sy, sz, col, rx, ry, rz), s:(g, x, y, z, sx, sy, sz, rx, ry, rz, col) => M.s(g, x, y, z, sx, sy, sz, rx, ry, rz, col) };
    H.b(0, .31, 0, .66, .62, .6, skin);
    for(const s of [-1, 1]) H.b(s * .34, .3, 0, .04, .14, .1, skin);   // ears
    const tile = av.b * FACES + av.f, tu = (tile % 8) / 8, tv = 1 - (Math.floor(tile / 8) + 1) / 8;
    M.add(G.plane, 0, .31, .301, .64, .6, 1, 0, 0, 0, '#ffffff', [tu + .002, tv + .002, tu + 1 / 8 - .002, tv + 1 / 8 - .002]);
    const hairOn = (O.hat === 'astro' || O.hat === 'hood') && HAIR[av.h] !== 'wrap' ? 'none' : HAIR[av.h];
    const hb = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => H.b(x, y, z, sx, sy, sz, hair, rx, ry, rz);
    if(hairOn === 'wrap'){
      const w = scarfC;
      H.b(0, .66, 0, .74, .12, .68, w); H.b(0, .3, -.33, .74, .8, .1, w); for(const s of [-1, 1]) H.b(s * .355, .3, .02, .06, .8, .66, w);
      H.b(0, -.03, .04, .74, .12, .62, w); H.b(0, .58, .31, .74, .1, .06, w); H.b(0, -.1, -.05, .62, .16, .44, w);
    } else if(hairOn !== 'none'){
      hb(0, .66, -.02, .7, .14, .66);
      if(hairOn !== 'spiky') hb(0, .58, .3, .7, .1, .06);
      if(hairOn === 'short' || hairOn === 'spiky' || hairOn === 'pony' || hairOn === 'bun'){ hb(0, .44, -.31, .7, .44, .08); for(const s of [-1, 1]) hb(s * .34, .5, -.08, .06, .28, .46); }
      if(hairOn === 'spiky') for(let i = 0; i < 5; i++) H.s(G.cone6, -.24 + i * .12, .8, -.02 + (i % 2) * .08, .08, .2, .08, 0, 0, (i - 2) * .2, hair);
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
      case 'beanie': H.b(0, y0 + .08, 0, .74, .26, .68, hc); H.b(0, y0 + .26, 0, .12, .12, .12, shade(hc, .85)); H.b(0, y0 - .02, 0, .76, .08, .7, shade(hc, .9)); break;
      case 'sunhat': H.b(0, y0 - .02, 0, 1.06, .04, 1.0, hc); H.b(0, y0 + .1, 0, .62, .2, .58, hc); H.b(0, y0 + .02, 0, .64, .05, .6, shade(hc, .8)); break;
      case 'bow': H.b(-.12, y0 + .02, .05, .18, .14, .06, hc, 0, 0, .3); H.b(.12, y0 + .02, .05, .18, .14, .06, hc, 0, 0, -.3); H.b(0, y0 + .02, .05, .07, .08, .08, shade(hc, .8)); break;
      case 'flower': for(let i = 0; i < 5; i++){ const a = i / 5 * 6.283; H.b(.26 + Math.cos(a) * .07, y0 - .06 + Math.sin(a) * .07, .26, .07, .07, .04, hc); } H.b(.26, y0 - .06, .28, .05, .05, .04, '#ffd23f'); break;
      case 'crown': H.b(0, y0 + .04, 0, .58, .1, .54, hc); for(const [x, z] of [[-.22, .22], [.22, .22], [-.22, -.22], [.22, -.22]]) H.b(x, y0 + .14, z, .1, .14, .1, hc); break;
      case 'band': H.b(0, y0 - .04, 0, .74, .08, .68, hc); break;
      case 'helmet': H.b(0, y0 + .1, 0, .78, .28, .72, hc); H.b(0, y0 - .02, -.36, .82, .06, .2, hc); H.b(0, y0 + .14, .37, .16, .14, .04, '#e8304f'); break;
      case 'chef': case 'chefhat': H.b(0, y0 + .2, 0, .62, .44, .6, '#ffffff'); H.b(0, y0 + .46, 0, .72, .16, .7, '#ffffff'); break;
      case 'cowboy': H.b(0, y0 - .02, 0, 1.12, .05, 1.0, hc); for(const s of [-1, 1]) H.b(s * .52, y0 + .03, 0, .1, .08, .9, hc); H.b(0, y0 + .14, 0, .6, .26, .54, hc); H.b(0, y0 + .04, 0, .62, .06, .56, '#3b2416'); break;
      case 'astro': { const w = '#f4f6fa';
        H.b(0, .7, 0, .84, .14, .8, w); H.b(0, .31, -.37, .84, .9, .1, w); for(const s of [-1, 1]) H.b(s * .4, .31, 0, .08, .9, .8, w);
        H.b(0, -.08, .02, .84, .12, .78, w); H.b(0, .66, .38, .7, .08, .06, '#9fd8ff'); for(const s of [-1, 1]) H.b(s * .37, .31, .38, .06, .74, .06, '#9fd8ff');
        H.b(0, -.02, .38, .7, .06, .06, '#9fd8ff'); H.s(G.cyl6, .3, .82, 0, .04, .2, .04, 0, 0, 0, '#9aa4b8'); break; }
      case 'hood': { const w = hc; H.b(0, .68, -.02, .76, .14, .72, w); H.b(0, .3, -.36, .76, .8, .08, w); for(const s of [-1, 1]) H.b(s * .37, .32, .0, .06, .74, .66, w); H.b(0, .66, .33, .76, .08, .06, shade(w, .8)); break; }
      case 'phones': H.b(0, y0 + .04, 0, .74, .06, .14, hc); for(const s of [-1, 1]) H.b(s * .37, .32, 0, .1, .26, .24, hc); break;
      case 'beret': H.b(-.04, y0 + .06, -.02, .74, .1, .7, hc, 0, 0, .12); H.b(0, y0 + .14, 0, .06, .06, .06, hc); break;
      case 'visor': H.b(0, y0 - .02, 0, .74, .1, .68, hc); H.b(0, y0 - .04, .44, .58, .04, .3, hc); break;
    }
    if(A === 'glasses' || A === 'shades'){
      const fr = A === 'shades' ? '#1d1d24' : '#3b3f4a', ln = A === 'shades' ? '#26303f' : '#d8f0ff';
      for(const s of [-1, 1]){ H.b(s * .16, .37, .305, .2, .16, .02, fr); H.b(s * .16, .37, .315, .15, .11, .02, ln); }
      H.b(0, .39, .31, .1, .03, .02, fr);
    }
    /* ----- the skeleton ----- */
    const root = new THREE.Group();
    const mk = i => { const b = new THREE.Bone(); b.position.fromArray(BONE_POS[i]); return b; };
    const body = mk(0), legs = [mk(1), mk(2)], arms = [mk(3), mk(4)], head = mk(5);
    body.add(legs[0], legs[1], arms[0], arms[1], head); root.add(body);
    root.updateMatrixWorld(true);
    const mesh = new THREE.SkinnedMesh(M.geometry(), CMAT);
    root.add(mesh);
    mesh.bind(new THREE.Skeleton([body, legs[0], legs[1], arms[0], arms[1], head]));
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, .2), 1.7);   // generous: covers every pose (no per-vertex skinning pass)
    mesh.castShadow = true;
    const hand = new THREE.Group(); hand.position.set(0, -.66, .04); arms[1].add(hand);
    root.userData = { body, legs, arms, head, hand, mesh, role, item:0, itemObj:null };
    return root;
  }
  function dispose(ch){ if(ch && ch.userData.mesh){ ch.userData.mesh.geometry.dispose(); ch.userData.mesh.skeleton.dispose(); } }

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
  const SITY = -.36;
  function pose(ch, s){
    const u = ch.userData, t = s.t, m = s.m || 0, L = u.legs, A = u.arms, B = u.body;
    B.position.set(0, 0, 0); B.rotation.set(0, 0, 0); u.head.rotation.set(0, 0, 0);
    for(const p of L) p.rotation.set(0, 0, 0); for(const p of A) p.rotation.set(0, 0, 0);
    const a = s.a | 0, holding = u.item > 0;
    if(a === 1 || (a === 0 && m > .05)){
      const ph = t * (5.5 + m * 5), k = .25 + .6 * m;
      L[0].rotation.x = Math.sin(ph) * k; L[1].rotation.x = -Math.sin(ph) * k;
      A[0].rotation.x = -Math.sin(ph) * k * .85; A[1].rotation.x = Math.sin(ph) * k * .85;
      A[0].rotation.z = -.06; A[1].rotation.z = .06;
      B.position.y = Math.abs(Math.cos(ph)) * .05 * m; B.rotation.x = .05 * m;
    } else if(a === 2){
      L[0].rotation.x = -.6; L[1].rotation.x = .3; A[0].rotation.z = -2.2; A[1].rotation.z = 2.2;
    } else if(a === 3){
      A[1].rotation.z = 2.6 + Math.sin(t * 10) * .35; A[0].rotation.x = Math.sin(t * 2) * .05; u.head.rotation.z = Math.sin(t * 3) * .08;
    } else if(a === 4){
      const ph = t * 7; B.position.y = Math.abs(Math.sin(ph)) * .1; B.rotation.y = Math.sin(ph * .5) * .4;
      A[0].rotation.z = -1.6 - Math.sin(ph) * .9; A[1].rotation.z = 1.6 - Math.sin(ph) * .9; L[0].rotation.x = Math.max(0, Math.sin(ph)) * .5; L[1].rotation.x = Math.max(0, -Math.sin(ph)) * .5;
      u.head.rotation.z = Math.sin(ph) * .15;
    } else if(a === 5 || a === 7 || a === 8){
      L[0].rotation.x = L[1].rotation.x = -1.5; B.position.y = SITY;
      if(a === 7){ A[0].rotation.x = A[1].rotation.x = -1.1; }
      else if(a === 8){ const sw = Math.sin(t * 2.6); A[0].rotation.x = A[1].rotation.x = -2.6; L[0].rotation.x = L[1].rotation.x = -1.5 + sw * .4; B.rotation.x = -sw * .15; }
      else { A[0].rotation.x = A[1].rotation.x = -.3; }
    } else if(a === 6){
      const c = Math.sin(t * 14); A[0].rotation.x = A[1].rotation.x = -1.3; A[0].rotation.z = .5 + c * .25; A[1].rotation.z = -.5 - c * .25;
    } else if(a === 9){
      L[0].rotation.x = L[1].rotation.x = -1.4; A[0].rotation.z = -2.4; A[1].rotation.z = 2.4; B.rotation.x = -.35; B.position.y = SITY;
    } else if(a === 10){
      B.rotation.x = -Math.PI / 2; B.position.set(0, .32, 1.0); A[0].rotation.z = -.2; A[1].rotation.z = .2;
    } else if(a === 11){
      A[1].rotation.x = -1.45 + Math.sin(t * 18) * .06;
    } else {
      B.position.y = Math.sin(t * 2) * .012; A[0].rotation.z = -.06; A[1].rotation.z = .06; u.head.rotation.y = Math.sin(t * .7) * .12;
    }
    if(holding && (a <= 2) ) A[1].rotation.x = Math.min(A[1].rotation.x, -.55);
    if(u.item === 3 && u.itemObj && u.itemObj.children[0]) u.itemObj.children[0].position.x = Math.sin(t * 1.3) * .08;
  }
  return { build, dispose, pose, setItem, normAv, randAv, wearOutfit, outfitOf, OUTFITS, DEF_AV, AVK, SKIN, COLS, HAIRC, HAIR, SHIRT, PANTS, HAT, ACC, FACES, ROLES, TITLES, ITEMS, TOY_IDS, CHEF_FOOD, itemIdx, Merge, G, MAT, HEIGHT:2.05 };
}
