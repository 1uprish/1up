// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'sudoku',
  status: 'live',
  category: 'puzzle',
  order: 5,
  name: 'Sudoku',
  tagline: 'Nine rows, nine columns, nine digits, no repeats.',
  blurb: 'Fill a 9×9 grid so every row, column and box holds 1 to 9. Four difficulties, notes and hints.',
  intro:
    'Sudoku is pure logic: no arithmetic, just nine digits and three rules. Every row, every column and every 3×3 box must contain 1 to 9 exactly once. Each puzzle is generated fresh from a random complete grid and checked for exactly one solution. Easy puzzles open with 40 clues; Expert leaves only 24. Pencil marks, undo and up to three hints per puzzle are built in; your grid, notes and timer survive a refresh.',
  howTo: [
    'Select an empty cell by clicking, tapping or using the arrow keys, then enter a digit from 1 to 9 with the pad or keyboard.',
    'Every row, column and 3×3 box must contain each digit from 1 to 9 exactly once.',
    'A wrong digit gets a “!” mark and adds to your mistake count. There is no limit, so fix it or use Undo and carry on.',
    'Switch on Notes to pencil in candidates. Placing a digit clears that digit from the notes in its row, column and box.',
    'Stuck? Select an empty or wrong cell and press Hint to fill in the correct digit. You get up to 3 hints per puzzle.',
    'Complete the grid to stop the timer. Best times are saved per difficulty for solves made without hints.',
    'Example: if a row already shows 1, 2, 3, 4, 5, 6, 7 and 8, the last empty cell in that row must be 9.',
  ],
  tips: [
    'Scan one digit at a time. If eight cells in a box, row or column already see a digit, the ninth must take it.',
    'Fill the forced cells first: a unit with one empty cell, or a cell with only one candidate digit, has only one answer.',
    'Use Notes on cells with two or three candidates. Placing a digit elsewhere can wipe a candidate out of a whole box at once.',
  ],
  faq: [
    {
      q: 'Does every puzzle have exactly one solution?',
      a: 'Yes. Clues are removed from a complete random grid one at a time, and a clue is only removed while a backtracking solver still finds exactly one solution. Difficulty is set by clue count: Easy 40, Medium 33, Hard 28 and Expert 24.',
    },
    {
      q: 'How are best times counted?',
      a: 'Best times are stored in this browser for each difficulty. A run only counts if you finish without using Hint. Up to 3 hints are available per puzzle. Wrong digits do not disqualify a run; they just add to your mistakes.',
    },
    {
      q: 'What happens if I make a mistake?',
      a: 'The cell gets a “!” marker and the mistake counter goes up. There is no game over: replace the digit, erase it or undo. Undo takes back your last entry (up to 3 per puzzle), but mistakes and hints already counted stay on the record.',
    },
    {
      q: 'Will I lose my puzzle if I refresh the page?',
      a: 'No. The grid, pencil marks, timer, mistakes, hints and difficulty are saved in this browser after every move, so a refresh or a closed tab picks up where you left off.',
    },
  ],
  controls: [
    ['Move the cursor', ['←', '↑', '→', '↓'], 'or click / tap a cell'],
    ['Enter a digit', ['1', '–', '9'], 'toggles a pencil mark when Notes is on'],
    ['Erase a cell', ['Backspace', 'Delete'], 'or the Erase key on the pad'],
    ['Notes, undo', ['N', 'U'], 'undo is limited to 3 per puzzle; or use the buttons under the pad'],
    ['Hint', ['Hint'], 'fills the selected empty or wrong cell (max 3 per puzzle)'],
  ],
  meta: { players: '1 player', time: '5–20 min', offline: true },
  stageMax: '760px',
  js: 'games/sudoku.js',
  css: 'games/sudoku.css',
};
