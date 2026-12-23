export default {
  slug: 'loop-logic',
  status: 'live',
  category: 'puzzle',
  order: 19,
  name: 'Loop Logic',
  tagline: 'One loop, every clue counted.',
  blurb: 'Draw a single closed loop that passes every numbered square the right number of times.',
  intro:
    'Loop Logic is a Slitherlink-style puzzle on a grid of dots. Draw one closed loop along the grid lines so that each numbered square has exactly that many of its four sides on the loop. The loop cannot cross or touch itself, and unnumbered squares can have any number of sides. There are 20 puzzles on 5 by 5 and 7 by 7 grids, each with a unique solution, 3 undos per puzzle and saved progress.',
  howTo: [
    'Click or tap an edge between two dots to draw a line. Click it again to mark it with a × as a reminder that it is empty, and a third time to clear it.',
    'A number tells you how many of the four edges around that square belong to the loop. Unnumbered squares have no restriction.',
    'The loop must be one single closed path: every dot has either zero or two lines, so it never branches, crosses or touches itself.',
    'Clashes are flagged as you go: a dot with three or more lines, a clue with too many lines, or a completed clue that is wrong. Undo up to 3 times per puzzle.',
    'Example: a square marked 3 needs three of its four edges drawn and the fourth marked with a ×. A square marked 0 has all four edges marked with ×.',
  ],
  tips: [
    'Start with 3s and 0s. A 3 forces three edges and rules out the fourth; a 0 rules out all four.',
    'At any dot, two lines is the limit. If two lines already meet there, every other edge at that dot is out.',
    'A 2 in a corner has only two possible edges, so both must be part of the loop.',
  ],
  faq: [
    {
      q: 'How many puzzles are there?',
      a: '20: 10 on a 5 by 5 grid and 10 on a 7 by 7 grid. The 7 by 7 puzzles have fewer clues and longer loops.',
    },
    {
      q: 'Does each puzzle have one solution?',
      a: 'Yes. Every puzzle was generated and checked by a solver to have exactly one loop that satisfies all of its clues.',
    },
    {
      q: 'What does the × mark mean?',
      a: 'It marks an edge you have decided is not part of the loop. It is only a note for you: the puzzle is solved by the lines alone. Clicking the edge once more after the × clears it.',
    },
    {
      q: 'Can I undo?',
      a: 'Yes, up to 3 times per puzzle. Undo takes back your last edge change, and the count resets when you restart or switch puzzle. Your progress, timer and remaining undos are saved in this browser.',
    },
  ],
  controls: [
    ['Move between edges', ['←', '↑', '→', '↓'], 'moves the cursor to the nearest edge'],
    ['Draw, mark or clear', ['Enter', 'Space'], 'cycles the edge: line, then ×, then empty; or click / tap an edge'],
    ['Clear an edge', ['Backspace', 'Delete'], 'removes the line or × at the cursor'],
    ['Undo, restart', ['U', 'R'], 'U undoes up to 3 times per puzzle; R restarts it'],
  ],
  meta: { players: '1 player', time: '3–15 min', offline: true },
  stageMax: '400px',
  js: 'games/loop-logic.js',
  css: 'games/loop-logic.css',
};
