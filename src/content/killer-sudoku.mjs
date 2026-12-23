// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'killer-sudoku',
  status: 'live',
  category: 'number',
  order: 24,
  name: 'Killer Sudoku',
  tagline: 'Sudoku with sums: every cage must add up.',
  blurb: 'Sudoku plus dashed cages that must hit their totals. Three difficulties, notes and conflict checks.',
  intro:
    'Killer Sudoku adds arithmetic to the classic 9×9 grid. Rows, columns and 3×3 boxes still need every digit from 1 to 9, but now the grid is split into dashed cages. The small number in each cage’s top-left corner is the total its digits must add up to, and no digit may repeat inside a cage. Puzzles are built from a complete solution, so each one has at least one answer.',
  howTo: [
    'Select a cell and enter a digit from 1 to 9 with the pad or keyboard. The whole cage lights up with the cell.',
    'Every row, column and 3×3 box must contain each digit from 1 to 9 exactly once.',
    'Each dashed cage must add up to the small number in its top-left corner, and no digit may repeat inside a cage.',
    'A repeated digit gets a “!” mark. A cage that can no longer reach its total, or ends on the wrong total, shows its sum in red with a “≠”.',
    'Fill every cell with every cage correct to stop the timer. Check lists anything still wrong, and best times are saved per difficulty.',
    'Example: a two-cell cage marked 3 must be 1 and 2. A two-cell cage marked 17 must be 8 and 9.',
  ],
  tips: [
    'Use the rule of 45: every row, column and box sums to 45, so the whole grid sums to 405. Compare that with the cage totals inside a box to work out digits that stick out of it.',
    'Learn the tight cages. A two-cell cage totalling 3 is always 1 and 2; totalling 17 it is always 8 and 9. A three-cell cage totalling 7 must be 1, 2 and 4.',
    'Start with single-cell cages and small totals, then pencil in pairs with Notes. A digit placed in a cell clears itself from the notes of its cage, row, column and box.',
  ],
  faq: [
    {
      q: 'Does every Killer Sudoku here have exactly one solution?',
      a: 'Every puzzle is built from a complete solution, so it always has at least one. Cage layouts are generated rather than checked by a uniqueness solver, so a puzzle may in rare cases accept more than one. Any complete grid that obeys the Sudoku rules and every cage total counts as solved.',
    },
    {
      q: 'What counts as a completed puzzle?',
      a: 'All 81 cells filled, every row, column and 3×3 box holding 1 to 9 once each, and every cage adding up to its clue with no repeated digit inside it. The game checks those rules, not a hidden answer grid.',
    },
    {
      q: 'How is difficulty set?',
      a: 'By cage layout. Easy gives 34–42 cages, mostly two or three cells, including 5–10 single-cell cages. Medium has 25–31 cages with 1–4 single cells. Hard trims back to 19–25 cages with no single-cell givens and at least two thirds of cages holding four or five cells.',
    },
    {
      q: 'Do best times and progress survive a refresh?',
      a: 'Yes. Best times are stored in this browser per difficulty. Your grid, pencil marks, selection and timer are saved after every move, so a refresh or a closed tab picks up where you left off.',
    },
  ],
  controls: [
    ['Move the cursor', ['←', '↑', '→', '↓'], 'or click / tap a cell; its cage lights up too'],
    ['Enter a digit', ['1', '–', '9'], 'toggles a pencil mark when Notes is on'],
    ['Erase a cell', ['Backspace', 'Delete'], 'or the Erase key on the pad'],
    ['Notes, undo', ['N', 'U'], 'undo is limited to 3 per puzzle; or use the buttons under the pad'],
  ],
  meta: { players: '1 player', time: '10–30 min', offline: true },
  stageMax: '760px',
  js: 'games/killer-sudoku.js',
  css: 'games/killer-sudoku.css',
};
