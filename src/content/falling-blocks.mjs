// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'falling-blocks',
  status: 'live',
  category: 'puzzle',
  order: 9,
  name: 'Falling Blocks',
  tagline: 'Rotate the fall. Clear the lines. Stay above the stack.',
  blurb: 'Rotate and drop seven kinds of blocks into a 10×20 well. Fill rows to clear them and speed up every ten lines.',
  intro:
    'Falling Blocks is an original falling-block stacker. One piece at a time drops into a 10-by-20 well, and every piece can be turned, nudged, soft-dropped, hard-dropped or parked in hold. Complete a row and it vanishes, scoring more when several go at once. Clear ten rows and the gravity speeds up. The run ends when the next piece has nowhere to spawn.',
  howTo: [
    'Move the falling piece left and right. Rotate it clockwise with ↑ or X, or counter-clockwise with Z.',
    'Press ↓ for a soft drop, or Space for a hard drop straight to the bottom, which earns extra points.',
    'Fill a complete row of ten cells to clear it. Clear 2, 3 or 4 rows at once for bigger scores.',
    'Press C or Shift to hold a piece for later. You can hold once per piece, until the next piece locks.',
    'Every ten rows cleared raises your level and speeds up gravity. If a new piece cannot enter, the game is over.',
    'Example: leave one column empty in a row, then drop a vertical piece into that gap to clear the row.',
  ],
  tips: [
    'Keep your stack flat. A low, even surface gives you room for long bars and awkward shapes.',
    'Save a long bar in hold when the well is nearly ready for a four-row clear, worth 800 times your level.',
    'The outlined ghost shows where the piece will land. Check it before you hard-drop into a gap.',
  ],
  faq: [
    {
      q: 'Is Falling Blocks an original game?',
      a: 'Yes. Falling Blocks is an original falling-block stacker made for 1UP Games, with its own code, art and palette. It follows the familiar genre conventions (seven piece shapes, rotation with wall kicks, a hold slot and a next queue) under its own name.',
    },
    {
      q: 'How does scoring work?',
      a: 'Clearing 1, 2, 3 or 4 rows at once scores 100, 300, 500 or 800 points multiplied by your current level. Soft-dropping a piece scores 1 point per row and hard-dropping scores 2 points per row. Your level starts at 1 and rises by one every ten rows cleared.',
    },
    {
      q: 'How does the piece randomiser work?',
      a: 'Pieces come from a seven-piece bag: each of the seven shapes appears once per bag in a shuffled order, so you never wait long for a long bar. The next five pieces are shown beside the well.',
    },
    {
      q: 'Can I play on a phone?',
      a: 'Yes. On a phone the board and the on-screen buttons sit side by side: hold, pause, rotate both ways, move, soft drop and hard drop. Every control is also available from the keyboard on a computer.',
    },
  ],
  controls: [
    ['Move and drop', ['←', '→', '↓', 'Space'], '↓ soft-drops, Space hard-drops'],
    ['Rotate the piece', ['↑', 'X', 'Z'], '↑ or X clockwise, Z counter-clockwise'],
    ['Hold a piece', ['C', 'Shift'], 'once per piece until it locks'],
    ['Pause or resume', ['P', 'Esc'], 'or use the on-screen button'],
  ],
  meta: { players: '1 player', time: '3–15 min', offline: true },
  stageMax: '500px',
  js: 'games/falling-blocks.js',
  css: 'games/falling-blocks.css',
};
