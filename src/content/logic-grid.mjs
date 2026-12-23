// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'logic-grid',
  status: 'live',
  category: 'escape',
  order: 14,
  name: 'Logic Grid',
  tagline: 'Read the clues. Cross off. Close the case.',
  blurb: 'Twenty deduction cases. Cross out what cannot be and tick what must be to close each case.',
  intro:
    'Logic Grid is a set of 20 deduction puzzles in the classic zebra style. Each case gives you four or five categories, such as guests, rooms and objects, and a list of short clues. Every value belongs with exactly one value from each other category. Work through the clues on the elimination grid, crossing out pairs that cannot be and ticking pairs that must be, then press Check. Every case has a single solution, and progress, times and best times are saved in this browser.',
  howTo: [
    'Pick a case from the menu, or start with case 1 and work up. Each case shows its clues beside the grid.',
    'Use the pair buttons above the grid to switch between two categories, for example Guests × Rooms. Rows are the first category, columns are the second.',
    'Click or tap a square to cycle it: empty, then a cross for cannot be, then a tick for must be. Press Enter or Space on a focused square to do the same.',
    'Tap a clue in the list to strike it through once you have used it. Press Check to test your marks: wrong marks flash, and when every true pair is ticked the case closes. Reset clears the grid for the current case, restarts its timer and keeps its best time; closing a case unlocks the next one.',
    'Example: if a clue says "Ada goes with either Amber or Blue", cross out Ada with every other colour. If a later clue rules out Amber for Ada, tick Ada with Blue and cross out Blue for everyone else.',
  ],
  tips: [
    'Start with a direct clue such as "Bram goes with the Hall". Tick it, then cross out that value everywhere else in that row and column.',
    'Read "either or" clues as a pair. Once one option is ruled out, the other becomes true and unlocks a chain of crosses.',
    'Tick only what you are sure of. A couple of wrong crosses are fine to leave while thinking, but Check will flag them until they are cleared.',
  ],
  faq: [
    {
      q: 'How does Logic Grid differ from a zebra puzzle?',
      a: 'The logic is the same: each value is paired one to one with a value from every other category. This version is built for phones, so it shows one category pair at a time instead of ten small grids side by side.',
    },
    {
      q: 'Can a case have more than one answer?',
      a: 'No. Each of the 20 cases was checked by a solver, and every clue is needed: remove any clue and the case stops having a single solution.',
    },
    {
      q: 'What happens if I press Check with a mistake?',
      a: 'Check counts the marks that contradict the solution and flashes any of them that are in the pair you are looking at. Nothing is erased, so you can decide which mark to change.',
    },
    {
      q: 'Is my progress saved?',
      a: 'Yes. Your marks, crossed-off clues, current pair, elapsed time, closed cases and best time for every case are stored in this browser, so a reload picks up exactly where you left off.',
    },
  ],
  controls: [
    ['Mark a square', ['Click', 'Tap'], 'cycles empty, cross, tick; Enter or Space on a focused square'],
    ['Switch pair', ['Pair buttons'], 'above the grid, or scroll the row of pairs'],
    ['Cross off a clue', ['Click', 'Tap'], 'on the clue text'],
    ['Check or reset', ['Check', 'Reset'], 'buttons above the case menu'],
  ],
  meta: { players: '1 player', time: '3–20 min', offline: true },
  stageMax: '660px',
  js: 'games/logic-grid.js',
  css: 'games/logic-grid.css',
};
