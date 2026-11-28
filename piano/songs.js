/* «أطفال بوبو» nasheeds: two traditional public-domain nasheeds (traditional words and tune) and original Bobo nasheeds.
   Every nasheed is a list of lines [words, tune]:
     words: «word:n» = the word is sung over n notes (the word shows on its first tile, the karaoke line shows the whole line)
     tune:  C4 = one tick, E5:3 = three ticks, F#4 / Bb3 = sharps / flats, - or -:2 = a breath (no tile)
   One tick = one tile row; `tempo` = ticks per minute. Notes of `hold` ticks or more become long «hold» tiles.
   rep:2 = the lines are sung twice. lvl: 0 سهل / 1 عادي / 2 صعب. trad = traditional nasheed; key = for the second voice (a third above) on long notes. */
(function(){
'use strict';
const SONGS = [
  { id:'bismillah', em:'🌅', lvl:0, tempo:108, key:'C',
    t:['بسم الله نبدأ', 'We Start with Bismillah', 'Besmeleyle Başlarız'],
    lines:[
      ['بِسْمِ:2 اللهِ:2 نَبْدَأُ:3', 'C4 E4 G4 G4 A4 G4 E4:2'],
      ['كُلَّ:2 صَباحٍ:3 حُلْوِ:2', 'D4 F4 A4 A4 G4 F4 D4:2'],
      ['نَشْكُرُ:3 رَبّي:2 دائِماً:3', 'E4 G4 C5 C5 B4 A4 G4 E4:2'],
      ['رَبّي:2 كَريمٌ:3 يَرْحَمُ:3', 'F4 A4 G4 E4 D4 E4 D4 C4:2']] },
  { id:'tala', em:'🌕', lvl:0, tempo:104, key:'Dm', trad:1,
    t:['طلع البدر علينا', "Tala'a al-Badru", "Tala'al Bedru"],
    lines:[
      ['طَلَعَ:3 البَدْرُ:2 عَلَيْنا:3', 'D4 F4 G4 A4 A4 G4 F4 G4:2'],
      ['مِنْ:1 ثَنِيّاتِ:4 الوَداعْ:3', 'A4 Bb4 A4 G4 F4 G4 E4 D4:2'],
      ['وَجَبَ:3 الشُّكْرُ:2 عَلَيْنا:3', 'D4 F4 G4 A4 A4 G4 F4 G4:2'],
      ['ما:1 دَعا:2 لِلّهِ:3 داعْ:2', 'A4 Bb4 A4 G4 F4 E4 F4 D4:2']] },
  { id:'colors', em:'🌈', lvl:0, tempo:112, key:'C',
    t:['الألوان', 'Colours', 'Renkler'],
    lines:[
      ['أَحْمَرُ:3 مِثْلُ:2 الوَرْدَةْ:2', 'E4 E4 G4 C5 B4 A4 G4:2'],
      ['أَصْفَرُ:3 مِثْلُ:2 الشَّمْسِ:2', 'D4 D4 F4 B4 A4 G4 F4:2'],
      ['أَزْرَقُ:3 مِثْلُ:2 البَحْرِ:2', 'E4 E4 G4 C5 B4 A4 G4:2'],
      ['أَخْضَرُ:3 مِثْلُ:2 العُشْبِ:2', 'F4 A4 G4 E4 D4 E4 C4:2']] },
  { id:'family', em:'🏡', lvl:0, tempo:110, key:'G',
    t:['أحب ماما وبابا', 'I Love Mama and Baba', 'Annemi Babamı Severim'],
    lines:[
      ['ماما:2 ماما:2 أُحِبُّكِ:4', 'G4 E4 G4 E4 A4 G4 F#4 G4:2'],
      ['بابا:2 بابا:2 أُحِبُّكَ:4', 'B4 G4 B4 G4 C5 B4 A4 B4:2'],
      ['أَنْتُما:3 قَلْبي:2 وَعَيْني:3', 'D5 D5 B4 G4 A4 B4 A4 G4:2'],
      ['يا:1 رَبِّ:2 احْفَظْ:2 أَهْلي:2', 'C5 B4 A4 G4 A4 F#4 G4:2']] },
  { id:'arkan', em:'🕋', lvl:0, tempo:116, key:'G',
    t:['أركان الإسلام خمسة', 'The Five Pillars', "İslam'ın Beş Şartı"],
    lines:[
      ['أَرْكانُ:3 الإسْلامِ:3 خَمْسَةْ:2', 'G4 G4 A4 B4 B4 A4 G4 D4:2'],
      ['هَيّا:2 نَعُدُّ:3 مَعاً:3', 'E4 G4 A4 B4 C5 B4 A4 G4:2'],
      ['شَهادَةٌ:4 صَلاةٌ:3', 'B4 B4 C5 D5 C5 B4 A4:2'],
      ['زَكاةٌ:3 صَوْمٌ:2 حَجٌّ:2', 'A4 A4 B4 C5 B4 A4 G4:2']] },
  { id:'salah', em:'🤲', lvl:0, tempo:108, key:'C',
    t:['الصلاة نور', 'Prayer Is Light', 'Namaz Nurdur'],
    lines:[
      ['الصَّلاةُ:4 نورٌ:2', 'E4 E4 G4 A4 G4 E4:2'],
      ['خَمْسُ:2 مَرّاتٍ:3 كُلَّ:2 يَوْمْ:1', 'F4 F4 A4 G4 F4 E4 D4 C4:2'],
      ['أَتَوَضَّأُ:5 وَأُصَلّي:4', 'G4 G4 A4 B4 C5 C5 B4 A4 G4:2'],
      ['وَأَقولُ:4 اللهُ:2 أَكْبَرْ:2', 'A4 G4 F4 E4 D4 E4 F4 C4:2']] },
  { id:'clean', em:'🧼', lvl:0, tempo:114, key:'C',
    t:['النظافة من الإيمان', 'Cleanliness Is Faith', 'Temizlik İmandandır'],
    lines:[
      ['النَّظافَةْ:4 مِنَ:2 الإيمانْ:2', 'C4 D4 E4 G4 A4 G4 E4 D4:2'],
      ['أَغْسِلُ:3 يَدَيَّ:3 بِالصّابونْ:3', 'E4 F4 G4 A4 G4 F4 E4 D4 C4:2'],
      ['أُرَتِّبُ:4 غُرْفَتي:3', 'G4 G4 A4 B4 C5 B4 A4:2'],
      ['وَأَكونُ:4 نَظيفاً:3', 'A4 G4 F4 E4 D4 E4 C4:2']] },
  { id:'letters', em:'🔤', lvl:1, tempo:140, key:'C',
    t:['حروف الهجاء', 'The Arabic Letters', 'Arap Harfleri'],
    lines:[
      ['أَلِفْ:2 باءْ:1 تاءْ:1 ثاءْ:1 جيمْ:1 حاءْ:1 خاءْ:1', 'C4 E4 D4 F4 E4 G4 F4 E4:2'],
      ['دالْ:1 ذالْ:1 راءْ:1 زايْ:1 سينْ:1 شينْ:1', 'G4 F4 E4 F4 G4 A4:2'],
      ['صادْ:1 ضادْ:1 طاءْ:1 ظاءْ:1 عَيْنْ:1 غَيْنْ:1', 'A4 G4 F4 G4 A4 B4:2'],
      ['فاءْ:1 قافْ:1 كافْ:1 لامْ:1 ميمْ:1 نونْ:1', 'C5 B4 A4 G4 A4 B4:2'],
      ['هاءْ:1 واوْ:1 ياءْ:1 هَيّا:2 نَقْرَأْ:2', 'C5 B4 A4 G4 F4 E4 C4:2']] },
  { id:'teeth', em:'🪥', lvl:1, tempo:150, key:'C',
    t:['نظّف أسنانك', 'Brush Your Teeth', 'Dişlerini Fırçala'],
    lines:[
      ['فُرْشاتي:3 وَمَعْجوني:4', 'C5 C5 A4 G4 A4 B4 C5:2'],
      ['أَسْناني:3 تَلْمَعُ:3 لَمْعا:2', 'D5 C5 B4 A4 G4 A4 B4 G4:2'],
      ['فَوْقُ:2 تَحْتُ:2 يَميناً:3 يَساراً:3', 'E4 G4 E4 G4 A4 B4 C5 B4 A4 G4:2'],
      ['قَبْلَ:2 النَّوْمِ:2 وَبَعْدَ:3 الأَكْلْ:2', 'F4 A4 C5 A4 G4 E4 D4 E4 C4:3']] },
  { id:'taiba', em:'🌴', lvl:1, tempo:144, key:'Am', trad:1,
    t:['يا طيبة', 'Ya Taiba', 'Ya Taybe'],
    lines:[
      ['يا:1 طَيْبَة:2 يا:1 طَيْبَة:2', 'E4 A4 G4:2 E4 A4 G4:2'],
      ['يا:1 دَوا:2 العَيّانا:4', 'A4 B4 C5 B4 A4 G4 A4:2'],
      ['اشْتَقْنا:3 لَكْ:1 وِالهَوى:3 نادانا:3', 'E4 G4 A4 B4 C5 B4 A4 G4 F4 E4:2'],
      ['يا:1 طَيْبَة:2 يا:1 طَيْبَة:2', 'E4 A4 G4:2 E4 A4 G4:2'],
      ['يا:1 دَوا:2 العَيّانا:4', 'A4 B4 C5 B4 G#4 B4 A4:3']] },
  { id:'days', rep:2, em:'📅', lvl:1, tempo:150, key:'C',
    t:['الأيام السبعة', 'The Seven Days', 'Haftanın Yedi Günü'],
    lines:[
      ['سَبْتٌ:2 أَحَدٌ:3 إثْنَيْنْ:2', 'C4 E4 G4 F4 E4 F4 G4:2'],
      ['ثُلاثاءْ:3 أَرْبِعاءْ:3', 'A4 G4 F4 G4 E4 D4:2'],
      ['خَميسٌ:3 جُمُعَةْ:3', 'E4 G4 C5 B4 A4 G4:2'],
      ['سَبْعَةُ:3 أَيّامٍ:3 حُلْوَةْ:2', 'F4 A4 G4 E4 G4 F4 D4 C4:3']] },
  { id:'birds', rep:2, em:'🐦', lvl:1, tempo:152, key:'G',
    t:['عصافير صغيرة', 'Little Birds', 'Küçük Kuşlar'],
    lines:[
      ['عُصْفوري:3 الصَّغيرْ:3', 'G4 A4 B4 D5 B4 G4:2'],
      ['يُغَرِّدُ:4 في:1 الصَّباحْ:3', 'A4 B4 C5 B4 A4 G4 A4 B4:2'],
      ['يَطيرُ:3 فَوْقَ:2 الشَّجَرْ:3', 'D5 D5 C5 B4 C5 B4 A4 G4:2'],
      ['سُبْحانَ:3 مَنْ:1 خَلَقَهْ:3', 'E5 D5 C5 B4 A4 F#4 G4:3']] },
  { id:'eid', rep:2, em:'🎈', lvl:1, tempo:156, key:'C',
    t:['عيد سعيد', 'Happy Eid', 'Mutlu Bayramlar'],
    lines:[
      ['عيدٌ:2 سَعيدٌ:3 عيدٌ:2 سَعيدْ:2', 'C5 G4 C5 D5 E5 C5 G4 E5 D5:2'],
      ['فَرْحَةُ:3 الأَطْفالِ:3', 'F4 A4 C5 B4 A4 G4:2'],
      ['ثَوْبٌ:2 جَديدْ:2 وَهَدايا:4', 'E4 G4 C5 C5 B4 A4 G4 E4:2'],
      ['نَزورُ:3 الأَهْلَ:2 جَميعاً:3', 'D4 F4 A4 C5 B4 G4 E4 C4:3']] },
  { id:'ramadan', rep:2, em:'🌙', lvl:1, tempo:148, key:'Am',
    t:['أهلاً رمضان', 'Welcome Ramadan', 'Hoş Geldin Ramazan'],
    lines:[
      ['أَهْلاً:2 أَهْلاً:2 رَمَضانْ:3', 'A4 C5 A4 C5 D5 C5 B4:2'],
      ['شَهْرُ:2 الخَيْرِ:2 والإيمانْ:3', 'B4 C5 D5 E5 D5 C5 A4:2'],
      ['نَصومُ:3 وَنَدْعو:3 الرَّحْمانْ:2', 'E4 A4 B4 C5 B4 A4 G4 A4:2'],
      ['وَنُفْطِرُ:4 بِالتَّمْرِ:3 مَعاً:2', 'C5 B4 A4 G4 A4 B4 C5 B4 A4:3']] },
  { id:'prophets', em:'📖', lvl:2, tempo:228, key:'D', hold:3,
    t:['أسماء الأنبياء', 'Names of the Prophets', 'Peygamberlerin İsimleri'],
    lines:[
      ['آدَمُ:3 نوحٌ:2 إبْراهيمْ:3', 'D4:2 F#4 A4:2 G4 F#4:2 E4 F#4 D4:4'],
      ['إسْماعيلُ:4 إسْحاقُ:3 يَعْقوبْ:2', 'A4 A4 B4 A4:2 G4 F#4 G4:2 E4 F#4:4'],
      ['يوسُفُ:3 موسى:2 عيسى:2', 'D5 C#5 B4:2 A4 B4 A4 F#4:4'],
      ['وَمُحَمَّدٌ:5 خاتَمُهُمْ:4', 'A4 B4 C#5 D5:2 B4 A4 F#4 E4 D4:4'],
      ['صَلّى:2 اللهُ:2 عَلَيْهِ:3 وَسَلَّمْ:3', 'F#4 A4 A4 B4 A4 G4 F#4 E4 E4 D4:4']] },
  { id:'subhan', rep:2, em:'✨', lvl:2, tempo:220, key:'Am',
    t:['سبحان الله', 'Subhan Allah', 'Sübhanallah'],
    lines:[
      ['سُبْحانَ:3 اللهِ:2 والحَمْدُ:3 لِلّهِ:3', 'A4 C5 E5 E5 D5 C5 D5 E5 D5 C5 B4:2'],
      ['وَلا:2 إلهَ:3 إلّا:2 اللهُ:2', 'C5 D5 E5 F5 E5 D5 C5 B4 A4:2'],
      ['واللهُ:3 أَكْبَرْ:2 واللهُ:3 أَكْبَرْ:2', 'E5 E5 D5 C5 B4 C5 C5 B4 A4 G#4:2'],
      ['سُبْحانَ:3 اللهِ:2 والحَمْدُ:3 لِلّهِ:3', 'A4 C5 E5 E5 D5 C5 B4 A4 G#4 B4 A4:4']] },
  { id:'moon', rep:2, em:'🌟', lvl:2, tempo:236, key:'C',
    t:['القمر والنجوم', 'The Moon and the Stars', 'Ay ve Yıldızlar'],
    lines:[
      ['يا:1 قَمَرَ:3 اللَّيْلِ:2 المُنيرْ:3', 'G4 C5 D5 E5 G5 E5 D5 C5 D5:2'],
      ['حَوْلَكَ:3 نَجْماتٌ:3 تُنيرْ:2', 'E5 F5 E5 D5 C5 D5 E5 C5:2'],
      ['سُبْحانَ:3 رَبّي:2 الخالِقِ:3', 'A4 C5 E5 D5 C5 A4 G4 A4:2'],
      ['نَنامُ:3 في:1 أَمانٍ:3 كَبيرْ:3', 'F4 A4 C5 C5 B4 A4 G4 E4 D4 C4:4']] }
];

/* ---------- parsing ---------- */
const PC = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 };
function midiOf(n){
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(n); if(!m) throw new Error('bad note ' + n);
  return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
/* the vowel the little voice sings for a word: «oo» for ُ / و, «ee» for ِ / ي, else «aa» */
function vowelOf(w){ const s = w.replace(/[^َُِويا]/g, ''); const c = s[1] || s[0] || ''; return /[ُو]/.test(c) ? 'oo' : /[ِي]/.test(c) ? 'ee' : 'aa'; }
/* → { ev:[{ t, d, n:[midi], li, wi, w (the word on its first note, else ''), vw }], len, lines:[[word…]…] } (times in ticks) */
function parseSong(song){
  const ev = [], lines = []; let t = 0;
  const all = []; for(let r = 0; r < (song.rep || 1); r++) all.push(...song.lines);
  all.forEach(([words, tune], li) => {
    const ws = words.trim().split(/\s+/).map(x => { const [w, n] = x.split(':'); return { w, n:+n || 1 }; });
    lines.push(ws.map(x => x.w));
    const slots = []; ws.forEach((x, wi) => { for(let k = 0; k < x.n; k++) slots.push({ wi, w:k === 0 ? x.w : '', vw:vowelOf(x.w) }); });
    let si = 0;
    for(const tok of tune.split(/\s+/)){
      if(!tok) continue;
      const [head, dd] = tok.split(':'), d = dd ? +dd : 1;
      if(!(d > 0)) throw new Error('bad duration ' + tok);
      if(head !== '-'){
        const sl = slots[si++]; if(!sl) throw new Error(song.id + ' line ' + li + ': more notes than syllables');
        ev.push({ t, d, n:[midiOf(head)], li, wi:sl.wi, w:sl.w, vw:sl.vw });
      }
      t += d;
    }
    if(si !== slots.length) throw new Error(song.id + ' line ' + li + ': ' + slots.length + ' syllables, ' + si + ' notes');
    t += 1;   // a short breath between lines
  });
  return { ev, len:t, lines };
}
const ROOTS = { C:0, 'C#':1, D:2, 'D#':3, E:4, F:5, 'F#':6, G:7, 'G#':8, A:9, 'A#':10, Bb:10, B:11 };
/* a third above inside the nasheed's scale (for the little choir on long notes) */
function thirdAbove(song, m){
  const minor = /m$/.test(song.key), tonic = ROOTS[song.key.replace(/m$/, '')];
  const scale = (minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map(x => (x + tonic) % 12);
  for(const up of [3, 4]) if(scale.includes((m + up) % 12)) return m + up;
  return m + 4;
}
function build(song){
  if(song._b) return song._b;
  return (song._b = { mel:parseSong(song), hold:song.hold || 2 });
}
window.PianoSongs = { list:SONGS, build, midiOf, thirdAbove, vowelOf };
})();
