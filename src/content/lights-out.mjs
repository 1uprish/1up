// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'lights-out',
  status: 'live',
  category: 'number',
  order: 20,
  name: 'Lights Out',
  tagline: 'Switch every lamp off in as few presses as you can.',
  blurb: 'Press a lamp to flip it and its neighbours. Clear the whole grid in the fewest moves.',
  intro:
    'Lights Out is the classic logic puzzle of lamps and switches. Every press flips the lamp you choose along with the ones directly above, below, left and right of it, and your job is to leave the whole grid dark. Boards come in three sizes and are always solvable. The fewer presses you use, the better your score.',
  howTo: [
    'Pick a board: Easy 3×3, Medium 4×4 or Hard 5×5. Some lamps start switched on.',
    'Press a lamp to flip it and the lamps directly above, below, left and right. Diagonal neighbours do not change.',
    'Pressing the same lamp twice cancels out, so the order of presses does not matter.',
    'Switch every lamp off to win in as few presses as you can. Undo steps back one press, up to 3 times per puzzle.',
    'Par is the number of presses used to scramble the board, so a solution in par moves or fewer always exists. Your best score is saved for each board size.',
    'Example: on a 3×3 board, pressing the centre lamp flips the centre and the four lamps beside it, and leaves the four corners alone.',
  ],
  tips: [
    'Chase the lights from the top row down: once you choose which lamps to press in the first row, every press in the next row is forced if the row above is to end up dark.',
    'Order never matters, and pressing a lamp twice does nothing, so no lamp needs pressing more than once in a shortest solution.',
    'Every board can be cleared in par moves or fewer. If you are drifting past par, undo and look for a shorter route.',
  ],
  faq: [
    {
      q: 'Are Lights Out puzzles always solvable?',
      a: 'Yes. Every board is built by starting from all lamps off and applying a set number of random presses, so reversing those presses always clears it.',
    },
    {
      q: 'What does Par mean?',
      a: 'Par is the number of presses used to scramble the board. A solution in par moves always exists, though a shorter one may too. Your best score counts the moves you actually needed.',
    },
    {
      q: 'Does pressing a lamp affect diagonals?',
      a: 'No. A press toggles only the lamp itself and its orthogonal neighbours: up, down, left and right. Corners flip three lamps, edges four and interior lamps five.',
    },
    {
      q: 'Is my progress saved?',
      a: 'Yes. The current board, board size, moves and best scores per size are kept in this browser, so a reload returns you to the same puzzle.',
    },
  ],
  controls: [
    ['Press a lamp', ['Enter', 'Space'], 'or click / tap it'],
    ['Move between lamps', ['←', '↑', '→', '↓'], 'when a lamp has focus'],
    ['Undo a press', ['U'], 'up to 3 per puzzle, or use the Undo button'],
    ['New puzzle', ['N'], 'same board size'],
  ],
  meta: { players: '1 player', time: '2–10 min', offline: true },
  stageMax: '420px',
  js: 'games/lights-out.js',
  css: 'games/lights-out.css',
};
