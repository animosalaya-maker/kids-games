/* «حلويات بوبو» — the 60 levels. Our own layouts: a board shape, then layers drawn on top of it
   (1/2 = ice with 1 or 2 layers, c/C = cookie crate with 1 or 2 hits, a = an acorn to bring down).
   Goals: score · col (collect N sweets of one kind) · ice (break all the ice) · ing (bring the acorns down) · crate (break all the crates).
   The moves, score targets and star scores at the bottom (CAL) were tuned with the helper bot in engine.js, many games per level,
   so every level is winnable and the difficulty climbs slowly. */

const F = '........';
const SHAPES = {
  full:    [F, F, F, F, F, F, F, F],
  corners: ['x......x', F, F, F, F, F, F, 'x......x'],
  diamond: ['xx....xx', 'x......x', F, F, F, F, 'x......x', 'xx....xx'],
  plus:    ['xx....xx', 'xx....xx', F, F, F, F, 'xx....xx', 'xx....xx'],
  ring:    [F, F, F, '...xx...', '...xx...', F, F, F],
  heart:   ['x..xx..x', F, F, F, F, 'x......x', 'xx....xx', 'xxx..xxx'],
  twin:    ['...xx...', '...xx...', '...xx...', F, F, '...xx...', '...xx...', '...xx...'],
  hour:    [F, 'x......x', 'xx....xx', 'xx....xx', 'xx....xx', 'xx....xx', 'x......x', F],
  steps:   ['....xxxx', '.....xxx', '......xx', F, F, 'xx......', 'xxx.....', 'xxxx....'],
  bowl:    [F, F, F, F, F, 'x......x', 'xx....xx', 'xxx..xxx'],
  arch:    [F, F, F, '..x..x..', '..x..x..', F, F, F],
  wide:    ['xxxxxxxx', F, F, F, F, F, F, 'xxxxxxxx']
};
const O = s => s.split('|');
const LAYERS = {
  iceC:    O('        |        |  1111  |  1111  |  1111  |  1111  |        |        '),
  iceC2:   O('        |        |  2222  |  2222  |  2222  |  2222  |        |        '),
  iceB:    O('        |        |        |        |        |        |11111111|11111111'),
  iceB2:   O('        |        |        |        |        |        |22222222|22222222'),
  iceRing: O('11111111|1      1|1      1|1      1|1      1|1      1|1      1|11111111'),
  iceX:    O('1      1| 1    1 |  1  1  |   11   |   11   |  1  1  | 1    1 |1      1'),
  icePlus: O('   11   |   11   |   11   |11111111|11111111|   11   |   11   |   11   '),
  iceAll:  O('11111111|11111111|11111111|11111111|11111111|11111111|11111111|11111111'),
  iceTop:  O('11111111|11111111|11111111|        |        |        |        |        '),
  iceMix:  O('        |  1111  | 122221 | 122221 | 122221 | 122221 |  1111  |        '),
  iceAll2: O('22222222|22222222|22222222|22222222|22222222|22222222|22222222|22222222'),
  crMid:   O('        |        |        |        |  cccc  |        |        |        '),
  crCorn:  O('        |        |        |        |        |        |cc    cc|cc    cc'),
  crCen:   O('        |        |        |   CC   |   CC   |        |        |        '),
  crRow:   O('        |        |        | cccccc |        |        |        |        '),
  crLat:   O('        |        | c c c c|        |        |c c c c |        |        '),
  crBot:   O('        |        |        |        |        |        |        |cccccccc'),
  crBot2:  O('        |        |        |        |        |        |cccccccc|CCCCCCCC'),
  crSides: O('        |        |c      c|c      c|c      c|c      c|        |        '),
  crTwo:   O('        |        |        |CC    CC|        |        |        |        '),
  crBox:   O('        |        |  cccc  |  c  c  |  c  c  |  cccc  |        |        '),
  crWall:  O('        |        |        |CCC  CCC|        |        |        |        '),
  acorn1:  O('   a    |        |        |        |        |        |        |        '),
  acorn2:  O('  a  a  |        |        |        |        |        |        |        '),
  acorn1b: O('      a |        |        |        |        |        |        |        ')
};
function build(shape, layers){
  const rows = SHAPES[shape].map(r => r.split(''));
  for(const l of layers || []) LAYERS[l].forEach((line, r) => { for(let c = 0; c < 8; c++){ const ch = line[c]; if(ch && ch !== ' ' && rows[r][c] !== 'x') rows[r][c] = ch; } });
  return rows.map(r => r.join(''));
}
const sc = n => ({ k:'score', n }), col = (t, n) => ({ k:'col', t, n }), ice = { k:'ice' }, ing = { k:'ing' }, crate = { k:'crate' };
/* [shape, layers, goals, colours, acorns] — colours: 0 strawberry, 1 lemon, 2 blueberry, 3 mint, 4 orange, 5 grape */
const DESIGN = [
  /* 1–10: learn one thing at a time */
  ['full', [], [sc(0)], 5],
  ['full', [], [col(0, 15)], 5],
  ['corners', [], [sc(0)], 5],
  ['full', ['iceC'], [ice], 5],
  ['full', [], [col(1, 16), col(2, 16)], 5],
  ['diamond', ['iceB'], [ice], 5],
  ['full', ['acorn1'], [ing], 5, 1],
  ['plus', [], [sc(0)], 5],
  ['full', ['iceX'], [ice], 5],
  ['full', ['crMid'], [crate], 5],
  /* 11–20: mixing */
  ['full', ['acorn2'], [ing], 5, 2],
  ['ring', [], [col(2, 16), col(3, 16), col(4, 16)], 5],
  ['corners', ['iceC'], [ice, sc(0)], 5],
  ['full', ['crCorn'], [crate], 5],
  ['full', ['iceC2'], [ice], 5],
  ['bowl', ['acorn2'], [ing], 5, 2],
  ['full', [], [sc(0)], 6],
  ['full', ['crCen'], [crate], 5],
  ['diamond', ['iceX', 'crMid'], [ice, crate], 5],
  ['full', ['acorn1'], [col(3, 22), ing], 5, 2],
  /* 21–30 */
  ['twin', [], [sc(0)], 5],
  ['hour', ['iceC'], [ice], 5],
  ['full', ['crRow'], [crate], 5],
  ['plus', ['acorn2'], [ing], 5, 2],
  ['ring', ['iceAll'], [ice], 5],
  ['full', ['crLat'], [crate], 5],
  ['steps', [], [col(0, 24), col(2, 24)], 5],
  ['heart', ['iceMix'], [ice], 5],
  ['full', ['crCorn', 'acorn2'], [ing, crate], 5, 3],
  ['full', ['iceB2'], [ice], 5],
  /* 31–40: six kinds of sweets come in */
  ['bowl', [], [sc(0)], 6],
  ['full', ['crBot'], [crate], 5],
  ['arch', ['icePlus'], [ice], 5],
  ['full', ['acorn1b'], [ing, col(4, 25)], 5, 3],
  ['corners', ['crSides'], [crate], 6],
  ['diamond', ['iceC', 'iceB'], [ice], 5],
  ['wide', ['acorn2'], [ing], 5, 3],
  ['full', ['crBox'], [crate], 6],
  ['plus', ['iceMix'], [ice, sc(0)], 6],
  ['full', [], [col(0, 28), col(1, 28), col(5, 28)], 6],
  /* 41–50 */
  ['full', ['crTwo', 'iceB'], [crate, ice], 5],
  ['diamond', ['acorn2'], [ing], 5, 3],
  ['ring', ['crLat'], [crate], 5],
  ['hour', ['iceC2'], [ice], 5],
  ['corners', ['acorn2'], [ing], 5, 3],
  ['full', ['crWall'], [crate], 6],
  ['steps', ['iceAll'], [ice], 5],
  ['full', ['crBot2'], [crate], 5],
  ['bowl', ['iceTop', 'acorn2'], [ice, ing], 5, 3],
  ['full', ['iceMix', 'iceB'], [ice], 5],
  /* 51–60: the big finish */
  ['diamond', ['crBox'], [crate, sc(0)], 6],
  ['plus', ['acorn2'], [ing, col(2, 30)], 5, 3],
  ['arch', ['iceMix', 'crMid'], [ice, crate], 5],
  ['corners', [], [col(3, 34), col(4, 34)], 6],
  ['heart', ['iceX', 'acorn1'], [ice, ing], 5, 3],
  ['full', ['crLat', 'iceB'], [crate, ice], 5],
  ['wide', ['acorn2'], [ing, sc(0)], 5, 3],
  ['ring', ['iceMix'], [ice], 5],
  ['full', ['crSides', 'acorn2'], [crate, ing], 5, 3],
  ['full', ['iceMix', 'crCorn', 'acorn1'], [ice, crate, ing], 5, 3]
];
/* tuned by the helper bot: [moves, score target (score goals only), 2-star score, 3-star score] */
export const CAL = [
  [16, 2200, 5700, 7000], [16, 0, 5300, 7000], [16, 2200, 5500, 6600], [17, 0, 6600, 8700], [18, 0, 6700, 7600], [24, 0, 7400, 8900],
  [23, 0, 7200, 11000], [17, 2100, 4500, 5200], [31, 0, 11500, 16600], [14, 0, 4000, 5700], [29, 0, 9200, 12000], [23, 0, 6100, 7300],
  [16, 3300, 6800, 8400], [29, 0, 7300, 10200], [21, 0, 9600, 12400], [29, 0, 8500, 10200], [18, 2000, 4700, 5600], [14, 0, 5300, 7200],
  [22, 0, 7300, 9100], [28, 0, 9900, 11600], [19, 1700, 4200, 4700], [18, 0, 5300, 6700], [14, 0, 4400, 6400], [31, 0, 8000, 10200],
  [38, 0, 14400, 16400], [14, 0, 4700, 6500], [24, 0, 6500, 7700], [24, 0, 9400, 10600], [36, 0, 12100, 16600], [35, 0, 13500, 16600],
  [20, 1900, 4000, 4500], [17, 0, 6300, 8400], [39, 0, 10700, 13700], [33, 0, 13800, 17600], [22, 0, 4600, 6000], [22, 0, 9500, 11800],
  [34, 0, 8700, 10700], [15, 0, 3800, 4600], [37, 7700, 9900, 10500], [35, 0, 8600, 10000], [24, 0, 10900, 14100], [33, 0, 11100, 13400],
  [18, 0, 4400, 5600], [23, 0, 6900, 8200], [29, 0, 11600, 14000], [25, 0, 6100, 7500], [33, 0, 11000, 13100], [29, 0, 13100, 17000],
  [32, 0, 11800, 14400], [26, 0, 14500, 17100], [14, 1600, 3300, 3800], [32, 0, 11200, 13100], [27, 0, 9300, 11400], [33, 0, 9400, 11000],
  [37, 0, 11000, 12500], [21, 0, 10300, 12400], [26, 7600, 10400, 11500], [25, 0, 10000, 12200], [28, 0, 12400, 14900], [30, 0, 16400, 18900]
];
export const LEVELS = DESIGN.map(([shape, layers, goals, colors, ingN], k) => {
  const c = CAL[k] || [], g = goals.map(x => x.k === 'score' ? { k:'score', n:c[1] || 1500 + k * 120 } : Object.assign({}, x));
  return { n:k + 1, shape, rows:build(shape, layers), goals:g, colors, ing:ingN || 0, moves:c[0] || 25, stars:[c[2] || 0, c[3] || 0] };
});
