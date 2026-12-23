// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'nonogram',
  status: 'live',
  category: 'puzzle',
  order: 11,
  name: 'Nonogram',
  tagline: 'Crack the number clues, reveal the pixel picture.',
  blurb: 'Fill cells to match every row and column clue and watch a small pixel picture appear.',
  intro:
    'Nonograms (also called picross, griddlers or hanjie) hide a picture behind numbers. Each number beside a row or above a column gives the length of a run of filled cells, in order, with at least one empty cell between runs. Fill the right cells and the picture emerges. There is no arithmetic beyond counting, and no guesswork: every puzzle here has one answer and can be solved by logic alone.',
  howTo: [
    'Read each clue as a list of runs. “3 1” means three filled cells, then at least one empty cell, then one filled cell.',
    'Click or drag across cells to fill them. Click a filled cell again to clear it.',
    'Right-click, Shift-click or switch to Mark to put an X in a cell you have ruled out. On touch, hold a cell still to use the other tool for that stroke.',
    'A clue turns grey and struck through when its line currently matches its runs.',
    'Fill every picture cell with no extra filled cells to solve the puzzle. X marks are notes only and do not affect the win.',
    'Example: on a row of five cells with the clue “5”, fill all five. With the clue “3 1”, fill three cells, leave one empty, then fill one more.',
  ],
  tips: [
    'Start with the longest run in a line. If ten cells hold a run of seven, the four middle cells must be filled whichever end it starts from.',
    'Work from both ends of a line to find cells that are filled or empty in every arrangement, then use X marks to record what is ruled out.',
    'The timer is a score, not a threat. A whole drag counts as one stroke, so Undo takes back a run of cells in one go. Undo is limited to 3 per puzzle.',
  ],
  faq: [
    {
      q: 'How do I play Nonogram on a phone?',
      a: 'Tap or drag cells to paint with the active tool. Hold a cell still to use the other tool for that stroke, or switch between Fill and Mark above the grid.',
    },
    {
      q: 'Does a wrong cell end the game?',
      a: 'No. Mistakes are never failed automatically and there is no move limit. A puzzle is solved when the filled cells match the picture exactly, with no extra filled cells; X marks are ignored.',
    },
    {
      q: 'Is every Nonogram here solvable without guessing?',
      a: 'Yes. All fourteen puzzles have exactly one solution and can be finished by line-by-line logic alone, with no branching required.',
    },
    {
      q: 'Are my times and progress saved?',
      a: 'Yes. The timer starts on your first stroke and pauses while the tab is hidden. Your best time is kept for every puzzle, and the grid you are working on is restored when you come back.',
    },
  ],
  controls: [
    ['Move the cursor', ['←', '→', '↑', '↓'], 'when the grid is focused'],
    ['Fill or clear a cell', ['Space'], 'or Enter; X marks a cell with X'],
    ['Mark a cell', ['X'], 'or right-click / Shift-click'],
    ['Undo the last stroke', ['U'], 'one drag counts as one stroke, 3 per puzzle'],
  ],
  meta: { players: '1 player', time: '2–10 min', offline: true },
  stageMax: '600px',
  js: 'games/nonogram.js',
  css: 'games/nonogram.css',
};
