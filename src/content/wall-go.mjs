// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'wall-go',
  status: 'live',
  category: 'board',
  order: 1,
  name: 'Wall Go',
  tagline: 'Move, build walls, fence off more ground.',
  blurb: 'The wall-building territory game from The Devil\u2019s Plan. Move, seal off ground and outscore the room.',
  intro:
    'Wall Go is the 7\u00d77 territory game from The Devil\u2019s Plan. Each turn you move one of your pieces up to two squares, then build a wall on one side of the square it lands on. At the end, every region holding only your pieces scores its squares. Duel the computer, pass one device between two players, or face two rivals in a three-player match.',
  howTo: [
    'Place your pieces first. Duel: the red pieces hold B2 and F6, the blue pieces hold F2 and B6, and both sides place two more in the order red, blue, blue, red. Three players: the red, blue and green sets place two each in the order red, blue, green, green, blue, red. Columns run A–G left to right, rows 1–7 top to bottom.',
    'On your turn, select one of your pieces and move it 0, 1 or 2 steps up, down, left or right. A two-step move can go straight or turn one corner. Pieces cannot pass through or land on a wall or another piece.',
    'Then build one wall on a highlighted side of the square your piece ended on. You must build a wall every turn, and walls never go on the outer border. Walls block everyone, including you. A piece with no legal step cannot stay put or build.',
    'The game ends as soon as no region holds pieces of two different players. A region holding one player’s pieces scores all its squares for that player; empty regions score for nobody. Most squares wins. If scores are level, the larger single region wins, and if that is level too the game is shared.',
    'Three-player games give each player one wall break. Select a piece, break a wall marked × beside it, and step through the gap as the first of your 0–2 steps. The wall is gone for good. Then build a wall as usual. A player with no legal move is skipped.',
    'Example: move a piece 2 steps to the right, then build a wall on the top edge of its new square to cut off a corridor and seal off a region you control.',
  ],
  tips: [
    'Wall behind your piece, not in front of it. A piece does best facing open ground; each wall you leave around it is a way out you keep for later.',
    'Never close a region blindly. When a wall seals a region that holds an opponent\u2019s piece, every square in it scores for them instead of you.',
    'Reach decides contested ground. Squares closer to your pieces than to anyone else\u2019s are the ones you can fence off first, so move toward the middle and toward open space.',
    'In a three-player game, hold your wall break for the moment a wall stands between you and a large region, or for when you are boxed in with no other move. You only get one.',
  ],
  faq: [
    {
      q: 'Is this the same Wall Go from The Devil\u2019s Plan?',
      a: 'Yes. It follows the 7\u00d77 rules of the wall game from Season 2 of The Devil\u2019s Plan, including the three-player wall break, skipped turns and the tie-break by largest region. It is an unofficial fan implementation.',
    },
    {
      q: 'Can I play Wall Go with a friend on the same device?',
      a: 'Yes. In Duel mode choose Pass & play and Player 1 and Player 2 take turns on one screen. Three-player games are you against two Computer rivals.',
    },
    {
      q: 'What happens when I have no legal move?',
      a: 'Your turn is skipped automatically and you build no wall. If nobody can move or build, the game ends and is scored as it stands: pieces stuck together in a region shared with another player score only their own square.',
    },
    {
      q: 'How do Easy, Medium and Hard differ?',
      a: 'Easy plays loosely and ignores much of the long-range land grab. Medium weighs sealed regions, reachable space and mobility for every legal move. Hard also checks the next player\u2019s best reply before it commits. One difficulty applies to both rivals in a three-player game.',
    },
  ],
  controls: [
    ['Place, move, build', ['Click', 'Tap'], 'pick a piece, then a highlighted square, then a highlighted side for the wall'],
    ['Break a wall (3 players)', ['Click \u00d7'], 'with your piece selected, or press B'],
    ['Keyboard', ['\u2190', '\u2191', '\u2193', '\u2192', 'Enter', 'Esc'], 'move the cursor \u00b7 act \u00b7 cancel'],
    ['New game', ['New game'], 'button above the board; changing mode starts a fresh game'],
  ],
  meta: { players: '1\u20133 players', time: '5\u201315 min', offline: true },
  stageMax: '760px',
  js: 'games/wall-go.js',
  css: 'games/wall-go.css',
};
