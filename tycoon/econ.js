/* «بوبو المشهور»: what you can get and how the numbers work (pure data + math, no DOM, so a node script can check the pacing).
   Made-up coins only. The long goal is 10 billion coins earned (the last trophy); the shop keeps going past it.
   Saved levels are indexes into these lists, so new tiers are only ever ADDED at the end (old saves keep their things). */

export const CAMS = [
  { id:'phone',  e:'📱', n:['تلفون', 'Phone', 'Telefon'], c:0, tap:1, fol:1 },
  { id:'tripod', e:'📷', n:['ستاند للتلفون', 'Phone tripod', 'Telefon tripodu'], c:80, tap:2, fol:2 },
  { id:'big',    e:'🎥', n:['كاميرا كبيرة', 'Big camera', 'Büyük kamera'], c:3000, tap:4, fol:4 },
  { id:'lights', e:'💡', n:['أضواء استوديو', 'Studio lights', 'Stüdyo ışıkları'], c:120000, tap:8, fol:8 },
  { id:'rail',   e:'🛤️', n:['كاميرا عسكّة', 'Camera on a rail', 'Raylı kamera'], c:8e6, tap:12, fol:12 },
  { id:'crane',  e:'🏗️', n:['كاميرا رافعة', 'Crane camera', 'Vinç kamera'], c:600e6, tap:18, fol:18 },
  { id:'fly',    e:'🛸', n:['كاميرا طايرة', 'Flying camera', 'Uçan kamera'], c:9e9, tap:26, fol:26 },
  { id:'cinema', e:'🎞️', n:['كاميرا سينما', 'Cinema camera', 'Sinema kamerası'], c:120e9, tap:40, fol:40 }
];
/* one-off things on (and around) the desk */
export const GEAR = [
  { id:'desk',   e:'🪑', n:['طاولة', 'Desk', 'Masa'], c:200, fps:.3 },
  { id:'pc',     e:'💻', n:['كمبيوتر', 'Computer', 'Bilgisayar'], c:8000, fps:3, cps:1.5, need:'desk' },
  { id:'mic',    e:'🎤', n:['مايك', 'Microphone', 'Mikrofon'], c:400000, tap:2, fol:2, need:'desk' },
  { id:'green',  e:'🟩', n:['شاشة خضرا', 'Green screen', 'Yeşil perde'], c:40e6, fps:250, need:'desk' },
  { id:'edit',   e:'🖥️', n:['غرفة مونتاج', 'Editing room', 'Kurgu odası'], c:3e9, cps:1.4, need:'pc' },
  { id:'wall',   e:'📺', n:['شاشة عملاقة', 'Giant screen', 'Dev ekran'], c:40e9, tap:1.5, fol:1.5, cps:1.4, need:'edit' }
];
/* where Bobo films: grows from a corner of a room to a whole film town */
export const STUDIOS = [
  { id:'corner', e:'🛋️', n:['زاوية بالغرفة', 'Corner of a room', 'Oda köşesi'], c:0, m:1 },
  { id:'room',   e:'🚪', n:['غرفة تصوير', 'Filming room', 'Çekim odası'], c:2000, m:1.25 },
  { id:'studio', e:'🎬', n:['استوديو', 'Studio', 'Stüdyo'], c:90000, m:1.5 },
  { id:'big',    e:'🏢', n:['استوديو كبير', 'Big studio', 'Büyük stüdyo'], c:5e6, m:1.7 },
  { id:'hall',   e:'🏛️', n:['قاعة تصوير', 'Filming hall', 'Çekim salonu'], c:350e6, m:2 },
  { id:'town',   e:'🌇', n:['مدينة التصوير', 'Film town', 'Film kasabası'], c:6e9, m:2.3 },
  { id:'dome',   e:'🌐', n:['قبّة الاستوديو', 'Studio dome', 'Stüdyo kubbesi'], c:90e9, m:2.6 }
];
export const HOMES = [
  { id:'tent',    e:'⛺', n:['خيمة', 'Tent', 'Çadır'], c:0, m:1 },
  { id:'caravan', e:'🚐', n:['كرفان', 'Caravan', 'Karavan'], c:600, m:1.5 },
  { id:'house',   e:'🏠', n:['بيت صغير', 'Little house', 'Küçük ev'], c:25000, m:2 },
  { id:'big',     e:'🏡', n:['بيت كبير', 'Big house', 'Büyük ev'], c:800000, m:3 },
  { id:'villa',   e:'⛲', n:['فيلا مع جنينة', 'Villa with a garden', 'Bahçeli villa'], c:30e6, m:4 },
  { id:'mansion', e:'🏰', n:['قصر', 'Mansion', 'Konak'], c:1.5e9, m:5 },
  { id:'tower',   e:'🏙️', n:['برج بوبو', 'Bobo Tower', 'Bobo Kulesi'], c:8e9, m:6 },
  { id:'sky',     e:'🌆', n:['برج السما', 'Sky tower', 'Gökyüzü kulesi'], c:150e9, m:7.5 }
];
/* the yard around everything */
export const GARDENS = [
  { id:'grass',   e:'🌱', n:['عشب', 'Grass', 'Çimen'], c:0, m:1 },
  { id:'flowers', e:'🌷', n:['ورود', 'Flowers', 'Çiçekler'], c:1500, m:1.1 },
  { id:'trees',   e:'🌳', n:['شجر', 'Trees', 'Ağaçlar'], c:60000, m:1.2 },
  { id:'fountain',e:'⛲', n:['نافورة', 'Fountain', 'Fıskiye'], c:4e6, m:1.3 },
  { id:'pond',    e:'🦆', n:['بركة بط', 'Duck pond', 'Ördek göleti'], c:250e6, m:1.4 },
  { id:'park',    e:'🎡', n:['ملاهي صغيرة', 'Little fun park', 'Küçük lunapark'], c:5e9, m:1.55 },
  { id:'lake',    e:'🏝️', n:['بحيرة وجزيرة', 'Lake and island', 'Göl ve ada'], c:70e9, m:1.7 }
];
export const RIDES = [
  { id:'walk',    e:'👟', n:['مشي', 'Walking', 'Yürüyüş'], c:0, fps:0 },
  { id:'bike',    e:'🚲', n:['بسكليت', 'Bike', 'Bisiklet'], c:300, fps:1 },
  { id:'scooter', e:'🛴', n:['سكوتر', 'Scooter', 'Scooter'], c:40000, fps:12 },
  { id:'car',     e:'🚙', n:['سيارة العيلة', 'Family car', 'Aile arabası'], c:3e6, fps:120 },
  { id:'bus',     e:'🚌', n:['باص الرحلات', 'Trip bus', 'Gezi otobüsü'], c:150e6, fps:500 },
  { id:'boat',    e:'⛵', n:['مركب شراع', 'Sailboat', 'Yelkenli'], c:4e9, fps:2500 },
  { id:'heli',    e:'🚁', n:['هليكوبتر', 'Helicopter', 'Helikopter'], c:30e9, fps:12000 },
  { id:'balloon', e:'🎈', n:['منطاد', 'Hot-air balloon', 'Sıcak hava balonu'], c:400e9, fps:60000 }
];
export const PETS = [
  { id:'cat',    e:'🐱', n:['بسّة', 'Cat', 'Kedi'], c:1500, b:.10 },
  { id:'dog',    e:'🐶', n:['كلب', 'Dog', 'Köpek'], c:15000, b:.15 },
  { id:'parrot', e:'🦜', n:['ببغاء', 'Parrot', 'Papağan'], c:250000, b:.20 },
  { id:'turtle', e:'🐢', n:['سلحفاة', 'Turtle', 'Kaplumbağa'], c:6e6, b:.25 },
  { id:'rabbit', e:'🐰', n:['أرنب', 'Bunny', 'Tavşan'], c:90e6, b:0.2 },
  { id:'pony',   e:'🐴', n:['حصان صغير', 'Pony', 'Midilli'], c:2.5e9, b:0.25 },
  { id:'panda',  e:'🐼', n:['باندا', 'Panda', 'Panda'], c:12e9, b:0.3 }
];
export const HELP = [
  { id:'editor',  e:'✂️', n:['صاحب المونتاج', 'Editor friend', 'Kurgucu arkadaş'], c:90000, fps:25, cps:1.5 },
  { id:'cam',     e:'📹', n:['صاحب الكاميرا', 'Camera friend', 'Kameraman arkadaş'], c:1.5e6, auto:true },
  { id:'planner', e:'📋', n:['صاحب الأفكار', 'Ideas friend', 'Fikir arkadaşı'], c:900e6, fps:1000, cps:1.3 },
  { id:'crew',    e:'🤝', n:['فريق الأصحاب', 'Friends crew', 'Arkadaş ekibi'], c:7e9, all:1.25 }
];
export const TOPICS = [
  { id:'cook',    e:'🍳', n:['طبخ', 'Cooking', 'Yemek'], need:0, tap:1.5, d:['🪙 ×1.5 لكل كبسة', '🪙 ×1.5 per tap', 'Dokunuş başına 🪙 ×1.5'] },
  { id:'draw',    e:'✏️', n:['رسم', 'Drawing', 'Resim'], need:100, fol:1.5, d:['👥 ×1.5 متابعين', '👥 ×1.5 followers', '👥 ×1.5 takipçi'] },
  { id:'plant',   e:'🌱', n:['زراعة', 'Planting', 'Bitki dikme'], need:1000, idle:1.5, d:['🪙 ×1.5 بالثانية', '🪙 ×1.5 every second', 'Saniyede 🪙 ×1.5'] },
  { id:'animals', e:'🐾', n:['مساعدة الحيوانات', 'Helping animals', 'Hayvanlara yardım'], need:10000, pet:2, d:['الحيوانات ×2', 'Pets ×2', 'Hayvanlar ×2'] },
  { id:'build',   e:'🧱', n:['بناء', 'Building', 'Yapı'], need:100000, all:1.25, d:['كل شي ×1.25', 'Everything ×1.25', 'Her şey ×1.25'] },
  { id:'science', e:'🔬', n:['تجارب علوم', 'Science fun', 'Bilim deneyleri'], need:1e6, all:1.3, d:['كل شي ×1.3', 'Everything ×1.3', 'Her şey ×1.3'] },
  { id:'sport',   e:'⚽', n:['رياضة', 'Sports', 'Spor'], need:20e6, all:1.4, d:['كل شي ×1.4', 'Everything ×1.4', 'Her şey ×1.4'] },
  { id:'travel',  e:'🧳', n:['سفر ورحلات', 'Trips', 'Geziler'], need:400e6, all:1.5, d:['كل شي ×1.5', 'Everything ×1.5', 'Her şey ×1.5'] },
  { id:'stars',   e:'🔭', n:['النجوم والفضاء', 'Stars and space', 'Yıldızlar ve uzay'], need:5e9, all:1.65, d:['كل شي ×1.65', 'Everything ×1.65', 'Her şey ×1.65'] }
];
/* follower trophies (each one a single colour: base, dark, shine) */
export const MILES = [
  { at:100,  n:['كأس البرونز', 'Bronze trophy', 'Bronz kupa'], c:['#e59a5b', '#b8672e', '#ffd2a8'], r:50 },
  { at:1e3,  n:['كأس الفضة', 'Silver trophy', 'Gümüş kupa'], c:['#dfe6ee', '#9aa8b8', '#ffffff'], r:500 },
  { at:1e4,  n:['كأس الدهب', 'Gold trophy', 'Altın kupa'], c:['#ffd23f', '#d69a00', '#fff3b0'], r:8000 },
  { at:1e5,  n:['كأس الألماس', 'Diamond trophy', 'Elmas kupa'], c:['#bfeaff', '#5fb4e0', '#ffffff'], r:150000 },
  { at:1e6,  n:['كأس النجوم', 'Star trophy', 'Yıldız kupa'], c:['#ffcf5a', '#e2552f', '#fff1c2'], r:3e6 },
  { at:1e7,  n:['كأس الياقوت', 'Ruby trophy', 'Yakut kupa'], c:['#ff6b81', '#c0304a', '#ffd0d8'], r:20e6 },
  { at:1e8,  n:['كأس الزمرّد', 'Emerald trophy', 'Zümrüt kupa'], c:['#3ecf8e', '#1f8a5b', '#c8f5df'], r:150e6 },
  { at:1e9,  n:['كأس القمر', 'Moon trophy', 'Ay kupası'], c:['#d9d4ff', '#7d72c9', '#ffffff'], r:1e9 }
];
/* coin trophies: counted on all the coins ever earned. The last one (10B) is the big goal. */
export const CMILES = [
  { at:1e6,  n:['كأس المليون', 'Million trophy', 'Milyon kupası'], c:['#ffd23f', '#c98f12', '#fff3b0'], r:0 },
  { at:1e9,  n:['كأس المليار', 'Billion trophy', 'Milyar kupası'], c:['#ffc23d', '#b8790a', '#fff1c2'], r:0 },
  { at:1e10, n:['كأس العشر مليارات', '10 billion trophy', '10 milyar kupası'], c:['#ffcc33', '#a86a00', '#fff6cf'], r:0, final:true }
];
export const GOAL = 1e10;

/* big numbers with the word for each language: 999 · 1.2K · 34.5M · 7B  /  1.2 ألف · 34.5 مليون · 7 مليار  /  1,2 B · 34,5 Mn · 7 Mr */
const UNITS = {
  en:['K', 'M', 'B', 'T', 'Q'],
  ar:[' ألف', ' مليون', ' مليار', ' ترليون', ' كوادر'],
  tr:[' B', ' Mn', ' Mr', ' Tn', ' Kt']
};
export function fmt(n, lang = 'en'){
  n = Math.max(0, +n || 0);
  if(n < 1000) return String(Math.floor(n));
  const u = UNITS[lang] || UNITS.en; let i = -1;
  while(n >= 1000 && i < u.length - 1){ n /= 1000; i++; }
  const s = n >= 100 ? Math.floor(n) : n >= 10 ? Math.floor(n * 10) / 10 : Math.floor(n * 100) / 100;
  return (lang === 'tr' ? String(s).replace('.', ',') : String(s)) + u[i];
}

/* levels a save can hold (also what the 3D scene reads) */
export const LEVEL_LISTS = { cam:CAMS, home:HOMES, ride:RIDES, studio:STUDIOS, garden:GARDENS };
export const SET_LISTS = { gear:GEAR, pets:PETS, help:HELP };

/* how big Bobo's land is. Land is a grid of plots around the studio (0,0); x+ is east, z+ is the front yard.
   Every big level bought (studio, home, yard, ride) opens one more plot, and the plots that a bought thing stands on
   are always open (home → east, rides → west, pets/trees → front yard, film hall → behind, lake/boat → far west …). */
export const PLOT_ORDER = (() => {
  const out = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  for(const r of [2, 3]){
    const cells = [];
    for(let i = -r; i <= r; i++) for(let j = -r; j <= r; j++) if(Math.max(Math.abs(i), Math.abs(j)) === r) cells.push([i, j]);
    cells.sort((a, b) => (Math.abs(a[0]) + Math.abs(a[1])) - (Math.abs(b[0]) + Math.abs(b[1])) || Math.abs(a[1]) - Math.abs(b[1]) || b[1] - a[1] || b[0] - a[0]);
    out.push(...cells);
  }
  return out;
})();
export function landStage(s){ return (s.studio | 0) + (s.home | 0) + (s.garden | 0) + (s.ride | 0); }
export function ownedPlots(s){
  const need = [[0, 0]], st = s.studio | 0, h = s.home | 0, g = s.garden | 0, r = s.ride | 0;
  const anyPet = s.pets && Object.keys(s.pets).some(k => s.pets[k]);
  if(h >= 1) need.push([1, 0]);
  if(r >= 1) need.push([-1, 0]);
  if(anyPet || g >= 2) need.push([0, 1]);
  if(st >= 3) need.push([0, -1]);
  if(g >= 4) need.push([-1, 1]);
  if(g >= 5) need.push([1, 1]);
  if(st >= 5) need.push([1, -1], [-1, -1]);
  if(r >= 5 || g >= 6) need.push([-2, 0]);
  if(r >= 6) need.push([0, 2]);
  if(st >= 6) need.push([0, -2]);
  if(h >= 7) need.push([2, 0]);
  const want = Math.min(PLOT_ORDER.length, 1 + landStage(s));
  const key = q => q[0] + ',' + q[1], have = new Set(), out = [];
  const add = q => { if(!have.has(key(q))){ have.add(key(q)); out.push(q); } };
  // keep the order stable (the grid order), so a plot never moves when more open
  const needSet = new Set(need.map(key));
  let extra = Math.max(0, want - needSet.size);
  for(const q of PLOT_ORDER){ if(needSet.has(key(q))) add(q); else if(extra > 0){ add(q); extra--; } }
  return out;
}
export const plotCount = s => ownedPlots(s).length;

/* followers past 10K still help, just a bit less each (so the late game is long, not endless) */
export const reach = f => f <= 1e4 ? f : 1e4 * Math.pow(f / 1e4, .65);
export function stats(s){
  const t = TOPICS.find(x => x.id === s.topic) || TOPICS[0], g = s.gear || {}, h = s.help || {};
  let pb = 0; PETS.forEach(p => { if(s.pets && s.pets[p.id]) pb += p.b; });
  const pet = 1 + pb * (t.pet || 1);
  const cam = CAMS[s.cam | 0] || CAMS[0], home = HOMES[s.home | 0] || HOMES[0], ride = RIDES[s.ride | 0] || RIDES[0];
  const stu = (STUDIOS[s.studio | 0] || STUDIOS[0]).m, gar = (GARDENS[s.garden | 0] || GARDENS[0]).m;
  let gTap = 1, gFol = 1, gCps = 1, gFps = 0;
  GEAR.forEach(x => { if(g[x.id]){ gTap *= x.tap || 1; gFol *= x.fol || 1; gCps *= x.cps || 1; gFps += x.fps || 0; } });
  let hCps = 1, hFps = 0, hAll = 1;
  HELP.forEach(x => { if(h[x.id]){ hCps *= x.cps || 1; hFps += x.fps || 0; hAll *= x.all || 1; } });
  const all = (t.all || 1) * hAll;
  const tap = (1 + Math.sqrt(s.fol) * .25) * cam.tap * gTap * pet * (t.tap || 1) * all * stu;
  const tapFol = .2 * cam.fol * gFol * (t.fol || 1) * all * stu;
  const cps = reach(s.fol) * .005 * home.m * pet * gCps * hCps * (t.idle || 1) * all * gar;
  const fps = (gFps + ride.fps + hFps) * home.m * (t.fol || 1) * all;
  return { tap, tapFol, cps, fps, pet, auto:!!h.cam, autoEvery:h.crew ? 1 : 1.6 };
}
