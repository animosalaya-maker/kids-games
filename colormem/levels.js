/* «لوّن من الذاكرة»: 40 levels. Easy pictures first (2 parts), then 3, 4, 5 and 6 parts.
   Levels 30–40 bring back the biggest pictures mirrored, with a shorter look and two decoy colours.
   see: seconds to look at the picture · decoys: extra colours in the paint box that the picture does not use. */
const ORDER = ['carrot', 'strawberry', 'banana', 'watermelon', 'apple', 'cherry', 'mushroom', 'ladybug', 'tree', 'sun',
  'snail', 'frog', 'duck', 'car', 'panda', 'cupcake', 'bee', 'fish', 'icecream', 'penguin',
  'flower', 'bus', 'owl', 'teapot', 'house', 'rocket', 'boat', 'firetruck', 'robot',
  'bee', 'penguin', 'house', 'owl', 'fish', 'rocket', 'bus', 'flower', 'firetruck', 'boat', 'robot'];
export const LEVELS = ORDER.map((pic, i) => ({
  pic,
  see: Math.max(2.5, Math.round((6 - i * .09) * 2) / 2),
  decoys: i < 12 ? 1 : 2,
  flip: i >= 29
}));
