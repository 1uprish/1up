// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'block-fit',
  status: 'live',
  category: 'number',
  order: 26,
  name: 'Block Fit',
  tagline: 'Fit three blocks at a time. Keep the grid open.',
  blurb: 'Place every piece in the hand on an 8×8 grid. Fill a row or column to clear it and chase combos.',
  intro:
    'Block Fit deals you three pieces at a time and an 8×8 grid to fit them into. Pieces cannot be rotated, so every placement is a small geometry problem with a shrinking margin for error. Complete any row or column and it clears on the spot; clear again with your next piece to build a combo. The run ends when none of your remaining pieces fits anywhere.',
  howTo: [
    'Pick up one of the three pieces in the tray, then hover over the grid to see where it lands. Pieces cannot be rotated.',
    'Place it on empty cells. Green marks an empty fit, red marks a clash, and an orange outline previews a row or column that will clear.',
    'Fill a whole row or column to clear it. Clear on consecutive placements to raise your combo.',
    'After you place all three pieces, a fresh hand of three is dealt.',
    'If none of the pieces left in your hand fits anywhere, the game is over. Start a new game at any time.',
    'Example: a three-cell bar fits in a row with three empty cells left. Filling the last gap in that row clears it and adds to your score.',
  ],
  tips: [
    'Keep the middle of the grid clear and pack pieces towards the edges. Corners are precious once big pieces arrive.',
    'Before placing a piece, check whether it can start a clear now or set one up for the next piece in your hand.',
    'Long bars and 3×3 squares kill boards that have scattered single holes. Avoid leaving isolated gaps.',
  ],
  faq: [
    {
      q: 'How is scoring worked out in Block Fit?',
      a: 'Every piece scores one point per cell it fills. Clearing lines scores 10 points per cleared cell, multiplied by the number of lines cleared at once and by your combo. Your combo starts at 1 on the first clear, rises with each consecutive clearing placement, and resets when a placement clears nothing.',
    },
    {
      q: 'Can I rotate pieces in Block Fit?',
      a: 'No. Like the classic block puzzles, pieces arrive in a fixed orientation, so plan around the shape you are given rather than rotating it.',
    },
    {
      q: 'Is there an undo button?',
      a: 'No. Each placement is final, which is what makes the combo chase and the endgame tense. You can start a new game whenever you like.',
    },
    {
      q: 'Does Block Fit work offline and save my score?',
      a: 'Yes. Your best score and current board are stored in this browser only, and the game keeps working offline once the page has loaded.',
    },
  ],
  controls: [
    ['Select a piece', ['Click', 'Tap'], 'or drag a piece straight onto the grid'],
    ['Place the selected piece', ['Click', 'Tap'], 'on a square of the grid'],
    ['Move the marker', ['←', '↑', '→', '↓'], 'with a piece selected from the keyboard'],
    ['Place or cancel', ['Enter', 'Esc'], 'Enter places at the marker, Esc drops the piece'],
  ],
  meta: { players: '1 player', time: '3–10 min', offline: true },
  stageMax: '580px',
  js: 'games/block-fit.js',
  css: 'games/block-fit.css',
};
