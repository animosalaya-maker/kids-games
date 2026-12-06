/* «لوّن من الذاكرة»: the pictures. Original flat drawings on a 200×200 board.
   Every picture is a short list of regions; each region has ONE natural colour and is made of one or more simple shapes.
   «deco» is drawn on top in ink (eyes, smiles, seeds…) and is never painted.
   Rules: no flags, no multi-colour stripes, arcs or stairs; natural colours only. */

export const INK = '#3b2a40';

/* the paint box. «h» = place in the colour wheel (only used to keep the dots out of spectrum order) */
export const COLORS = {
  red:    { c:'#e9473f', h:0,  n:['أحمر', 'Red', 'Kırmızı'] },
  orange: { c:'#ff9b2f', h:1,  n:['برتقالي', 'Orange', 'Turuncu'] },
  yellow: { c:'#ffd43b', h:2,  n:['أصفر', 'Yellow', 'Sarı'] },
  green:  { c:'#4cbf4f', h:3,  n:['أخضر', 'Green', 'Yeşil'] },
  sky:    { c:'#8fd3ff', h:4,  n:['سماوي', 'Light blue', 'Açık mavi'] },
  blue:   { c:'#3b7ddd', h:5,  n:['أزرق', 'Blue', 'Mavi'] },
  purple: { c:'#9a62d8', h:6,  n:['بنفسجي', 'Purple', 'Mor'] },
  pink:   { c:'#ff8fbf', h:7,  n:['زهري', 'Pink', 'Pembe'] },
  brown:  { c:'#9a6236', h:-1, n:['بنّي', 'Brown', 'Kahverengi'] },
  black:  { c:'#34303b', h:-1, n:['أسود', 'Black', 'Siyah'] },
  white:  { c:'#ffffff', h:-1, n:['أبيض', 'White', 'Beyaz'] },
  gray:   { c:'#a9adb6', h:-1, n:['رمادي', 'Gray', 'Gri'] }
};

/* ---------- little shape helpers (SVG markup) ---------- */
const f = v => +(+v).toFixed(1);
const C = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const E = (x, y, rx, ry, rot) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"${rot ? ` transform="rotate(${rot} ${x} ${y})"` : ''}/>`;
const R = (x, y, w, h, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const P = d => `<path d="${d}"/>`;
/* a band across an ellipse between x1 and x2 (follows the ellipse edge, used for the bee) */
function band(cx, cy, rx, ry, x1, x2){
  const h = x => ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2));
  return P(`M${f(x1)} ${f(cy - h(x1))} A${rx} ${ry} 0 0 1 ${f(x2)} ${f(cy - h(x2))} L${f(x2)} ${f(cy + h(x2))} A${rx} ${ry} 0 0 1 ${f(x1)} ${f(cy + h(x1))}Z`);
}
/* sun rays: small triangles around a centre */
function rays(cx, cy, r1, r2, n, w){
  let s = '';
  for(let i = 0; i < n; i++){
    const a = i / n * Math.PI * 2, b = w / r1;
    s += P(`M${f(cx + Math.cos(a - b) * r1)} ${f(cy + Math.sin(a - b) * r1)} L${f(cx + Math.cos(a) * r2)} ${f(cy + Math.sin(a) * r2)} L${f(cx + Math.cos(a + b) * r1)} ${f(cy + Math.sin(a + b) * r1)}Z`);
  }
  return s;
}
function petals(cx, cy, d, r, n){ let s = ''; for(let i = 0; i < n; i++){ const a = -Math.PI / 2 + i / n * Math.PI * 2; s += C(f(cx + Math.cos(a) * d), f(cy + Math.sin(a) * d), r); } return s; }

/* ---------- ink decorations ---------- */
const eye = (x, y, r = 7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="${x + r * .15}" cy="${y + r * .15}" r="${f(r * .5)}" fill="${INK}"/><circle cx="${x + r * .35}" cy="${y - r * .2}" r="${f(r * .2)}" fill="#fff"/>`;
const dot = (x, y, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;
const line = d => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
const smile = (x, y, w = 10) => line(`M${x - w} ${y} Q${x} ${y + w * .9} ${x + w} ${y}`);
const face = (x, y, gap = 12, r = 6) => eye(x - gap, y, r) + eye(x + gap, y, r) + smile(x, y + r + 6, r + 2);
const seed = (x, y, a = 0) => `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="4.2" fill="${INK}" transform="rotate(${a} ${x} ${y})"/>`;

/* ---------- the pictures ----------
   id, n:[ar,en,tr], r:[[colour, markup], …] (drawn in this order), d: ink on top */
export const PICS = [
  { id:'carrot', n:['جزرة', 'Carrot', 'Havuç'], r:[
      ['green', E(84, 40, 10, 26, -25) + E(116, 40, 10, 26, 25) + E(100, 32, 10, 28)],
      ['orange', P('M64 64 C78 52 122 52 136 64 C142 72 138 86 132 98 L108 176 C104 186 96 186 92 176 L68 98 C62 86 58 72 64 64Z')]
    ], d: face(100, 82, 12, 6) + line('M78 118 L90 120 M110 138 L120 136 M90 156 L98 158') },

  { id:'strawberry', n:['فراولة', 'Strawberry', 'Çilek'], r:[
      ['red', P('M100 62 C140 56 170 78 160 114 C152 146 122 176 100 182 C78 176 48 146 40 114 C30 78 60 56 100 62Z')],
      ['green', R(96, 24, 8, 26, 4) + P('M100 72 L68 54 L88 54 L80 36 L100 50 L120 36 L112 54 L132 54 Z')]
    ], d: face(100, 104, 14, 7) + seed(66, 96, -20) + seed(134, 96, 20) + seed(70, 136, -10) + seed(130, 136, 10) + seed(100, 158) + seed(86, 140) + seed(114, 140) },

  { id:'banana', n:['موزة', 'Banana', 'Muz'], r:[
      ['yellow', P('M46 52 C40 122 102 172 168 126 C172 122 170 114 164 116 C112 140 70 108 64 50 C62 42 48 42 46 52Z')],
      ['brown', P('M46 54 C42 40 48 30 55 30 C62 30 66 40 64 51 C58 56 50 57 46 54Z') + E(170, 120, 7, 6)]
    ], d: eye(80, 112, 6) + eye(98, 124, 6) + smile(96, 140, 7) },

  { id:'watermelon', n:['بطيخ', 'Watermelon', 'Karpuz'], r:[
      ['green', P('M18 66 L182 66 A82 82 0 0 1 18 66Z')],
      ['red', P('M32 66 L168 66 A68 68 0 0 1 32 66Z')]
    ], d: face(100, 86, 16, 7) + seed(60, 92, -30) + seed(140, 92, 30) + seed(76, 116, -15) + seed(124, 116, 15) + seed(100, 124) },

  { id:'apple', n:['تفاحة', 'Apple', 'Elma'], r:[
      ['red', P('M100 64 C120 48 162 56 164 104 C166 148 132 178 112 172 C106 170 94 170 88 172 C68 178 34 148 36 104 C38 56 80 48 100 64Z')],
      ['brown', P('M95 68 C93 52 95 40 101 28 C105 27 109 30 108 35 C104 44 103 54 105 68Z')],
      ['green', P('M107 46 C116 28 140 22 154 30 C144 48 122 54 107 46Z')]
    ], d: face(100, 110, 16, 8) },

  { id:'cherry', n:['كرز', 'Cherries', 'Kiraz'], r:[
      ['green', P('M112 40 C126 20 158 18 172 30 C156 48 130 52 112 40Z')],
      ['red', C(68, 140, 30)],
      ['red', C(134, 148, 28)]
    ], d: line('M70 110 C74 80 92 56 112 40 M132 120 C128 92 120 62 112 40') + eye(58, 136, 5) + eye(78, 136, 5) + smile(68, 150, 6) + eye(124, 144, 5) + eye(144, 144, 5) + smile(134, 158, 6) },

  { id:'mushroom', n:['فطر', 'Mushroom', 'Mantar'], r:[
      ['white', R(72, 104, 56, 74, 22)],
      ['red', P('M28 112 C28 58 62 30 100 30 C138 30 172 58 172 112 C172 122 28 122 28 112Z')],
      ['white', C(68, 86, 11) + C(106, 56, 12) + C(140, 88, 10) + C(102, 98, 7)]
    ], d: face(100, 140, 11, 6) },

  { id:'ladybug', n:['دعسوقة', 'Ladybug', 'Uğur böceği'], r:[
      ['black', C(100, 58, 28)],
      ['red', E(100, 122, 64, 58)],
      ['black', C(72, 104, 10) + C(128, 104, 10) + C(74, 144, 11) + C(126, 144, 11)]
    ], d: line('M88 34 C84 20 76 14 68 16 M112 34 C116 20 124 14 132 16') + dot(68, 16, 5) + dot(132, 16, 5) + line('M100 66 L100 178') + eye(89, 52, 6) + eye(111, 52, 6) },

  { id:'tree', n:['شجرة', 'Tree', 'Ağaç'], r:[
      ['brown', P('M86 186 L90 120 L110 120 L114 186Z')],
      ['green', P('M60 136 C30 136 24 100 46 88 C40 58 70 40 92 52 C104 28 144 34 146 62 C172 64 178 100 160 114 C164 136 140 146 124 136 C112 148 80 148 60 136Z')],
      ['red', C(68, 100, 9) + C(124, 76, 9) + C(140, 116, 9) + C(96, 120, 9)]
    ], d: face(100, 92, 12, 6) },

  { id:'sun', n:['شمس وغيمة', 'Sun and cloud', 'Güneş ve bulut'], r:[
      ['orange', rays(78, 78, 46, 66, 8, 10)],
      ['yellow', C(78, 78, 40)],
      ['white', P('M96 160 C78 160 72 140 88 132 C88 112 112 104 124 116 C132 96 164 98 166 120 C186 120 190 148 172 160Z')]
    ], d: face(78, 74, 14, 7) },

  { id:'snail', n:['حلزون', 'Snail', 'Salyangoz'], r:[
      ['green', P('M10 176 C60 158 140 158 190 176 C140 194 60 194 10 176Z')],
      ['yellow', P('M24 164 C24 150 40 146 52 146 L56 104 C56 88 80 86 80 102 L84 146 L168 146 C180 146 184 160 172 166 C120 172 60 172 24 164Z')],
      ['brown', C(120, 108, 44)]
    ], d: line('M120 108 m0 -6 a6 6 0 1 1 -6 6 a14 14 0 1 1 14 14 a24 24 0 1 1 -24 -26') + line('M62 92 L54 70 M74 92 L82 70') + dot(54, 70, 5) + dot(82, 70, 5) + eye(62, 108, 5) + eye(76, 108, 5) + smile(69, 124, 6) },

  { id:'frog', n:['ضفدع', 'Frog', 'Kurbağa'], r:[
      ['green', E(100, 126, 66, 50) + C(70, 80, 22) + C(130, 80, 22)],
      ['yellow', E(100, 146, 36, 22)],
      ['pink', C(60, 116, 9) + C(140, 116, 9)]
    ], d: eye(70, 78, 11) + eye(130, 78, 11) + line('M78 110 Q100 126 122 110') },

  { id:'duck', n:['بطّة', 'Duck', 'Ördek'], r:[
      ['yellow', P('M50 134 C50 112 62 104 70 100 C52 92 46 64 66 54 C86 44 104 60 98 80 C96 92 92 98 96 104 C120 96 150 102 168 90 C172 120 158 160 112 162 C76 164 50 156 50 134Z')],
      ['orange', P('M50 70 C40 66 26 70 28 78 C32 86 44 84 54 80Z')],
      ['blue', P('M14 158 C34 148 54 168 74 158 C94 148 114 168 134 158 C154 148 174 168 188 158 L188 186 C188 190 186 192 182 192 L18 192 C14 192 12 190 12 186Z')]
    ], d: eye(74, 68, 7) + line('M104 124 C118 138 140 136 150 122') },

  { id:'car', n:['سيارة', 'Car', 'Araba'], r:[
      ['red', P('M24 138 C24 116 36 110 56 108 L72 80 C76 72 82 70 90 70 L130 70 C138 70 144 74 148 82 L160 108 C176 110 184 118 184 138 C184 146 180 150 172 150 L32 150 C26 150 24 146 24 138Z')],
      ['sky', P('M82 80 L96 80 L96 106 L68 106Z') + P('M106 80 L126 80 C132 80 135 82 137 86 L146 106 L106 106Z')],
      ['black', C(62, 150, 19) + C(146, 150, 19)]
    ], d: `<circle cx="62" cy="150" r="7" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="146" cy="150" r="7" fill="#fff" stroke="${INK}" stroke-width="3"/>` + line('M100 116 L110 116') },

  { id:'panda', n:['باندا', 'Panda', 'Panda'], r:[
      ['black', C(56, 56, 22) + C(144, 56, 22)],
      ['white', E(100, 108, 72, 64)],
      ['black', E(74, 104, 16, 22, 30) + E(126, 104, 16, 22, -30)]
    ], d: eye(76, 102, 6) + eye(124, 102, 6) + `<ellipse cx="100" cy="128" rx="9" ry="6" fill="${INK}"/>` + line('M100 134 L100 140 M90 142 Q100 150 110 142') },

  { id:'cupcake', n:['كب كيك', 'Cupcake', 'Kek'], r:[
      ['pink', P('M56 110 L144 110 L132 178 L68 178Z')],
      ['white', P('M48 116 C38 98 54 82 70 86 C70 64 92 54 104 66 C114 52 142 60 136 82 C152 80 164 100 152 116 C120 124 80 124 48 116Z')],
      ['red', C(106, 50, 12)]
    ], d: line('M80 126 L84 170 M100 126 L100 170 M120 126 L116 170') + eye(88, 98, 6) + eye(112, 96, 6) },

  { id:'bee', n:['نحلة', 'Bee', 'Arı'], r:[
      ['sky', E(92, 70, 20, 30, -20) + E(124, 68, 20, 30, 20)],
      ['yellow', E(112, 122, 58, 40)],
      ['black', band(112, 122, 58, 40, 98, 112) + band(112, 122, 58, 40, 126, 140)],
      ['black', C(54, 118, 28)]
    ], d: line('M170 122 L184 122') + line('M44 94 C38 80 30 74 24 76 M60 92 C62 76 68 68 74 68') + dot(24, 76, 4) + dot(74, 68, 4) + eye(44, 112, 7) + eye(64, 112, 7) + `<path d="M44 128 Q54 138 64 128" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>` },

  { id:'fish', n:['سمكة', 'Fish', 'Balık'], r:[
      ['yellow', P('M76 64 C86 38 120 38 130 66Z')],
      ['yellow', P('M140 100 L182 70 C190 90 190 110 182 130Z')],
      ['orange', E(96, 102, 58, 42)],
      ['sky', C(36, 52, 8) + C(22, 74, 6) + C(46, 30, 6)]
    ], d: eye(66, 94, 8) + smile(62, 116, 7) + line('M110 84 C120 96 120 108 110 120') },

  { id:'icecream', n:['بوظة', 'Ice cream', 'Dondurma'], r:[
      ['orange', P('M64 108 L136 108 L104 184 C102 188 98 188 96 184Z')],
      ['pink', C(100, 66, 30)],
      ['brown', P('M56 110 C46 88 64 72 80 78 C90 62 114 60 122 78 C138 72 156 90 144 110 C124 120 76 120 56 110Z')],
      ['red', C(100, 32, 9)]
    ], d: line('M100 24 C102 16 108 12 114 12') + line('M80 122 L118 150 M120 122 L86 158 M100 120 L120 136') + face(100, 92, 12, 6) },

  { id:'penguin', n:['بطريق', 'Penguin', 'Penguen'], r:[
      ['orange', E(80, 180, 16, 8) + E(120, 180, 16, 8)],
      ['black', E(48, 118, 12, 34, 20) + E(152, 118, 12, 34, -20) + P('M100 24 C140 24 154 70 154 112 C154 156 134 178 100 178 C66 178 46 156 46 112 C46 70 60 24 100 24Z')],
      ['white', P('M100 60 C126 60 136 96 136 126 C136 160 118 170 100 170 C82 170 64 160 64 126 C64 96 74 60 100 60Z')],
      ['orange', P('M88 96 C92 94 108 94 112 96 L102 112 C101 114 99 114 98 112Z')]
    ], d: eye(88, 82, 7) + eye(112, 82, 7) },

  { id:'flower', n:['وردة', 'Flower', 'Çiçek'], r:[
      ['green', R(95, 100, 10, 86, 5)],
      ['green', P('M100 160 C84 136 58 138 48 148 C62 168 88 166 100 160Z') + P('M100 140 C114 118 140 118 150 126 C140 146 114 148 100 140Z')],
      ['purple', petals(100, 74, 36, 25, 5)],
      ['yellow', C(100, 74, 22)]
    ], d: face(100, 70, 9, 5) },

  { id:'bus', n:['باص', 'Bus', 'Otobüs'], r:[
      ['yellow', R(18, 56, 166, 98, 18)],
      ['sky', R(32, 70, 26, 28, 6) + R(66, 70, 26, 28, 6) + R(100, 70, 26, 28, 6) + R(136, 70, 36, 36, 6)],
      ['gray', R(12, 136, 178, 14, 7)],
      ['black', C(56, 156, 16) + C(148, 156, 16)]
    ], d: line('M32 116 L126 116') + `<circle cx="56" cy="156" r="6" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="148" cy="156" r="6" fill="#fff" stroke="${INK}" stroke-width="3"/>` + eye(146, 86, 4) + eye(162, 86, 4) },

  { id:'owl', n:['بومة', 'Owl', 'Baykuş'], r:[
      ['brown', P('M52 60 L44 22 L80 42Z') + P('M148 60 L156 22 L120 42Z') + P('M100 32 C150 32 162 80 160 120 C158 166 130 182 100 182 C70 182 42 166 40 120 C38 80 50 32 100 32Z')],
      ['white', E(100, 142, 36, 34)],
      ['yellow', C(76, 82, 22) + C(124, 82, 22)],
      ['orange', P('M92 100 C96 98 104 98 108 100 L101 116 C100 118 100 118 99 116Z')]
    ], d: dot(78, 84, 9) + dot(122, 84, 9) + `<circle cx="81" cy="80" r="3" fill="#fff"/><circle cx="125" cy="80" r="3" fill="#fff"/>` + line('M88 136 L94 142 L100 136 L106 142 L112 136 M88 152 L94 158 L100 152 L106 158 L112 152') },

  { id:'teapot', n:['إبريق شاي', 'Teapot', 'Çaydanlık'], r:[
      ['blue', P('M150 104 C168 88 180 72 184 60 C190 62 190 72 186 82 C178 100 168 118 152 128Z') + P('M54 98 C24 94 20 136 52 142 L54 128 C38 124 40 108 56 110Z')],
      ['blue', E(100, 126, 56, 48)],
      ['white', P('M62 88 C68 64 132 64 138 88Z')],
      ['yellow', C(100, 62, 9)]
    ], d: face(100, 124, 14, 7) + line('M90 40 C84 32 96 26 90 16 M112 40 C106 32 118 26 112 16') },

  { id:'house', n:['بيت', 'House', 'Ev'], r:[
      ['gray', R(124, 38, 22, 44, 4)],
      ['yellow', R(40, 98, 120, 86, 6)],
      ['red', P('M24 96 L100 32 L176 96 C179 100 177 106 171 106 L29 106 C23 106 21 100 24 96Z')],
      ['brown', P('M86 184 L86 144 C86 128 114 128 114 144 L114 184Z')],
      ['sky', R(52, 120, 26, 26, 5) + R(122, 120, 26, 26, 5)]
    ], d: line('M65 120 L65 146 M52 133 L78 133 M135 120 L135 146 M122 133 L148 133') + dot(108, 162, 3) },

  { id:'rocket', n:['صاروخ', 'Rocket', 'Roket'], r:[
      ['orange', P('M82 158 C82 176 92 188 100 196 C108 188 118 176 118 158Z')],
      ['red', P('M72 118 L46 150 L48 166 L76 152Z') + P('M128 118 L154 150 L152 166 L124 152Z')],
      ['white', P('M100 16 C130 38 138 90 132 160 L68 160 C62 90 70 38 100 16Z')],
      ['red', P('M100 16 C114 26 122 40 127 58 L73 58 C78 40 86 26 100 16Z')],
      ['sky', C(100, 94, 18)]
    ], d: `<circle cx="100" cy="94" r="10" fill="none" stroke="${INK}" stroke-width="2" stroke-dasharray="3 4"/>` + line('M100 120 L100 150') },

  { id:'boat', n:['مركب', 'Boat', 'Tekne'], r:[
      ['brown', R(96, 30, 8, 104, 3)],
      ['white', P('M108 38 C140 58 160 96 162 122 L108 122Z')],
      ['white', P('M92 52 L92 122 L46 122 C54 96 70 72 92 52Z')],
      ['brown', P('M28 128 L172 128 C166 152 152 164 132 164 L68 164 C48 164 34 152 28 128Z')],
      ['blue', P('M10 162 C30 152 50 172 70 162 C90 152 110 172 130 162 C150 152 170 172 190 162 L190 186 C190 190 188 192 184 192 L16 192 C12 192 10 190 10 186Z')]
    ], d: `<circle cx="70" cy="142" r="6" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="100" cy="142" r="6" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="130" cy="142" r="6" fill="#fff" stroke="${INK}" stroke-width="3"/>` },

  { id:'firetruck', n:['سيارة إطفاء', 'Fire truck', 'İtfaiye aracı'], r:[
      ['blue', P('M144 62 C144 46 162 46 162 62Z')],
      ['red', P('M30 82 L132 82 L132 70 C132 66 136 62 140 62 L160 62 C166 62 170 66 172 72 L184 110 L184 144 C184 150 180 154 174 154 L30 154 C24 154 20 150 20 144 L20 92 C20 86 24 82 30 82Z')],
      ['sky', P('M142 72 L160 72 C164 72 166 74 167 78 L174 104 L142 104Z')],
      ['gray', R(22, 62, 104, 14, 6)],
      ['black', C(56, 156, 17) + C(150, 156, 17)]
    ], d: line('M38 62 L38 76 M56 62 L56 76 M74 62 L74 76 M92 62 L92 76 M110 62 L110 76') + line('M34 104 L118 104 M34 126 L118 126') + `<circle cx="56" cy="156" r="6" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="150" cy="156" r="6" fill="#fff" stroke="${INK}" stroke-width="3"/>` },

  { id:'robot', n:['روبوت', 'Robot', 'Robot'], r:[
      ['red', C(100, 20, 9)],
      ['gray', R(88, 92, 24, 16, 4) + R(56, 30, 88, 64, 18)],
      ['sky', C(80, 60, 12) + C(120, 60, 12)],
      ['gray', R(22, 112, 24, 54, 12) + R(154, 112, 24, 54, 12)],
      ['blue', R(48, 104, 104, 76, 16)],
      ['yellow', C(82, 142, 9) + C(118, 142, 9)]
    ], d: line('M100 29 L100 31') + dot(82, 62, 5) + dot(122, 62, 5) + line('M84 80 L116 80') + line('M92 162 L108 162') }
];
export const PIC = Object.fromEntries(PICS.map(p => [p.id, p]));

/* the colours a picture needs (each once) */
export const needed = p => [...new Set(p.r.map(x => x[0]))];

/* SVG for a picture. mode: 'color' (all filled), 'blank' (outline), or an array of colour keys per region (null = blank).
   flip mirrors the picture (later levels). */
export function svg(p, mode, o = {}){
  const flip = o.flip ? ' transform="translate(200 0) scale(-1 1)"' : '';
  const sw = o.sw || 4;
  let s = `<svg viewBox="-6 -6 212 212" xmlns="http://www.w3.org/2000/svg"${o.cls ? ` class="${o.cls}"` : ''} aria-hidden="true"><g${flip}>`;
  p.r.forEach(([col, mk], i) => {
    const k = mode === 'color' ? col : Array.isArray(mode) ? mode[i] : null;
    const fill = k ? COLORS[k].c : (o.blank || 'url(#cmBlank)');
    s += `<g class="rg" data-i="${i}" fill="${fill}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round">${mk}</g>`;
  });
  s += `<g class="deco" pointer-events="none">${p.d || ''}</g></g></svg>`;
  return s;
}
