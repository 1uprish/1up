export default {
  slug: 'calcudoku',
  status: 'live',
  category: 'puzzle',
  order: 17,
  name: 'Calcudoku',
  tagline: 'Cages, targets and Latin-square logic.',
  blurb: 'Fill the grid so no digit repeats in any row or column, and every cage hits its target.',
  intro:
    'Calcudoku is a Latin-square puzzle with arithmetic cages. Fill each row and column with the digits 1 to the grid size, with no repeats, so that every outlined cage produces the target shown in its corner using the operator beside it. There are 30 puzzles across 4 by 4, 5 by 5 and 6 by 6 grids, each checked to have exactly one solution, with notes, 3 undos per puzzle and saved progress.',
  howTo: [
    'Tap a square or move with the arrow keys, then enter a digit from 1 to the grid size with the keyboard or the number pad.',
    'No digit may repeat in any row or column. Duplicates are marked with a corner flag as soon as they appear.',
    'Each outlined cage must combine its digits, in any order, to reach the target in its top-left corner. A single number with no operator is that square\'s digit.',
    'For minus and divide cages, subtract the smaller digit from the larger or divide the larger by the smaller. Turn on Notes to pencil in candidates, and press Undo up to 3 times per puzzle.',
    'Example: a two-square cage marked 3− must hold two digits that differ by 3, such as 1 and 4. A three-square cage marked 12× could hold 1, 3 and 4.',
  ],
  tips: [
    'Start with single-square cages and two-square cages with large or small targets. In a 6 by 6 grid, 2÷ can only be 1 and 2, 2 and 4, or 3 and 6.',
    'A cage marked 1− holds consecutive digits. If a row or column already contains one of them, the pair is often settled.',
    'Use Notes to track candidates. Placing a digit removes it from the notes in its row, column and cage.',
  ],
  faq: [
    {
      q: 'How many puzzles are there?',
      a: '30 in total: 10 on a 4 by 4 grid, 10 on 5 by 5 and 10 on 6 by 6. Within each size the cages get larger and fewer, so the later puzzles need more arithmetic.',
    },
    {
      q: 'Does every puzzle have one solution?',
      a: 'Yes. Each puzzle was generated and checked by a solver to have exactly one solution, so any clash you find is a real mistake.',
    },
    {
      q: 'Can I undo and take notes?',
      a: 'Yes. Notes mode pencils candidate digits into a square without committing them. Undo takes back your last change up to 3 times per puzzle, and the count resets when you restart or switch puzzle.',
    },
    {
      q: 'Is my progress saved?',
      a: 'Yes. Your grid, notes, timer, remaining undos and solved puzzles are stored in this browser and restored when you reload.',
    },
  ],
  controls: [
    ['Select a square', ['←', '↑', '→', '↓'], 'or click / tap a square'],
    ['Enter a digit', ['1', '9'], 'up to the grid size, or use the number pad'],
    ['Clear a square', ['Backspace', 'Delete', '0'], 'removes the digit and its notes'],
    ['Notes and undo', ['N', 'U'], 'N toggles notes mode; U undoes up to 3 times per puzzle'],
  ],
  meta: { players: '1 player', time: '3–15 min', offline: true },
  stageMax: '360px',
  js: 'games/calcudoku.js',
  css: 'games/calcudoku.css',
};
