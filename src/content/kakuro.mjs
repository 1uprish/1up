export default {
  slug: 'kakuro', status: 'live', category: 'puzzle', order: 13, name: 'Kakuro',
  tagline: 'Crossword sums with digits 1 to 9.',
  blurb: 'Fill the grid with digits 1–9 so every across and down run adds up to its clue, with no repeats in a run.',
  intro: 'Kakuro is the number crossword. Each run across or down has a clue showing the total its digits must add up to. Fill every answer square with a digit from 1 to 9 so each run adds up correctly and no digit repeats inside a run. Every puzzle is generated from a complete grid, so a solution always exists. It looks like arithmetic and plays like a crossword.',
  howTo: [
    'Tap an answer square to select it, then type a digit from 1 to 9 or use the number pad.',
    'A small number in a shaded clue square is the total for the run to its right (across) and the run below it (down).',
    'Digits may not repeat within the same run. Duplicates and runs that pass their total are marked immediately.',
    'Fill every answer square so every run adds up with no repeats to complete the puzzle.',
    'Example: a two-square run marked 3 must be 1 and 2. A two-square run marked 17 must be 8 and 9.',
  ],
  tips: ['Start with short runs and large or small totals: 3 in two squares must be 1+2, and 17 in two squares must be 8+9.', 'Crossing runs give you free information. A digit you place helps both its across and its down run.', 'If a run is over its total or has a repeated digit, the offending squares are marked. Fix those before moving on.'],
  faq: [{ q: 'How is the puzzle generated?', a: 'Each puzzle starts from a valid filled grid with no repeated digits in any run. The clues are the sums of those runs, so at least one solution always exists.' }, { q: 'Can a puzzle have more than one solution?', a: 'Possibly, because any complete grid that satisfies all the sums and no-repeat rules counts as correct. The game accepts any valid solution, not just the one used to build the clues.' }, { q: 'Is my progress saved?', a: 'Yes. Your entries and timer are stored in this browser and restored after a reload.' }],
  controls: [['Select a square', ['Click', 'Tap'], 'or arrow keys move between answer squares'], ['Enter a digit', ['1', '9'], 'or use the on-screen pad'], ['Clear a square', ['Backspace', 'Delete'], 'or press 0 / Clear']],
  meta: { players: '1 player', time: '3–10 min', offline: true }, stageMax: '300px', js: 'games/kakuro.js', css: 'games/kakuro.css',
};
