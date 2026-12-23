// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: '2048',
  status: 'live',
  category: 'puzzle',
  order: 1,
  name: '2048',
  tagline: 'Slide, merge and chase the 2048 tile.',
  blurb: 'The sliding-tile number puzzle. Merge equal tiles and build your way up to 2048.',
  intro:
    '2048 is a sliding-tile puzzle with two rules. Every swipe moves every tile on the board in one direction, and when two equal numbers collide they merge into one tile worth double. A fresh 2 or 4 drops into an empty square after each move. Reach the 2048 tile to win, then keep going for 4096, 8192 and beyond.',
  howTo: [
    'Press the arrow keys (or W A S D), or swipe on the board. Every tile slides as far as it can in that direction.',
    'When two tiles with the same number meet, they merge into one tile worth double.',
    'Each move adds a new 2 or 4 to an empty square. If nothing moves, the move does not count.',
    'Reach the 2048 tile to win, then keep going for higher tiles. If the board fills with no merges left, the game is over.',
    'Press U or Undo to take back a move. You get 3 undos per game; the count resets when you start a new game.',
    'Example: swipe left with 2 and 2 in a row and they become one 4. Two 4s then make an 8.',
  ],
  tips: [
    'Keep your biggest tile locked in one corner. Moving away from that corner is usually what ends a run.',
    'Fill rows in a snake pattern (big to small, then back again) so merges chain into each other.',
    'New tiles appear in random empty squares, so keep a row or column free to move in.',
  ],
  faq: [
    {
      q: 'Is 2048 free to play here?',
      a: 'Yes. There is no account, no download and no paywall. Load the page once and it keeps working offline.',
    },
    {
      q: 'Can I undo a move in 2048?',
      a: 'Yes, up to 3 times per game. Press Undo or hit U on your keyboard to take back a move. The 3 undos reset when you start a new game, and reloading clears the undo history.',
    },
    {
      q: 'What happens after I reach 2048?',
      a: 'You win, and you can keep playing on the same board to chase 4096, 8192 and a higher score.',
    },
  ],
  controls: [
    ['Slide tiles', ['←', '↑', '→', '↓'], 'or W A S D, or swipe on the board'],
    ['Undo a move', ['U'], 'up to 3 per game'],
    ['New game', ['New game'], 'button above the board'],
  ],
  meta: { players: '1 player', time: '5–20 min', offline: true },
  stageMax: '440px',
  js: 'games/2048.js',
  css: 'games/2048.css',
};
