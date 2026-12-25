// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'crossword',
  status: 'live',
  category: 'word',
  order: 12,
  name: 'Crossword',
  tagline: 'An 11×11 classic, across and down.',
  blurb: 'A full 11×11 crossword with across and down clues, a daily grid and an archive to work through.',
  intro:
    'Crossword is the classic grid puzzle at full size: an 11-by-11 board with 32 clues across and down. Type answers straight into the squares, move around with the arrow keys, and switch between across and down whenever two answers cross. A fresh daily puzzle is ready each day, and the archive keeps the rest of the collection on hand. Check marks wrong letters, Reveal helps when you are stuck, and a clean solve stops the clock.',
  howTo: [
    'Tap or click a square to start. Type a letter to fill it and move along the current answer; Backspace deletes and steps back.',
    'Press Space or click the same square again to switch between an across and a down answer at a crossing. Arrow keys move around the grid, and Tab jumps to the next clue.',
    'Use the clue bar or open Clues to read every across and down clue. Click a clue to jump to its first open square.',
    'Check marks wrong letters without revealing the right ones. Reveal fills the current square, the current answer or the whole grid, and ends a clean solve.',
    'Finish every square correctly to stop the timer. Daily is the same grid for everyone on the same date; Archive lets you pick any puzzle in the collection.',
    'Example: if 1 Across is PLAY and you type P, the cursor moves to the next square. Press Space to switch to the down clue that shares that square.',
  ],
  tips: [
    'Start with the clues you are sure of. A single long answer gives several crossing letters that open up the shorter ones around it.',
    'Short three-letter answers are often the hinges of the grid. If one will not come, look at its crossing letters from the other direction.',
    'Switch direction at a crossing as soon as a clue clicks. Clicking the same square again flips between across and down.',
    'Stuck? Check first to see which letters are wrong, then reveal a single square rather than the whole word so the rest stays yours.',
  ],
  faq: [
    {
      q: 'Are the crosswords original?',
      a: 'Yes. All 200 grids and every clue were written or generated for 1UP Games. Each grid has 180-degree rotational symmetry, every answer square is checked by both an across and a down answer, and no answer is repeated inside a puzzle.',
    },
    {
      q: 'How does the daily puzzle work?',
      a: 'Daily puzzle number 1 went live on 1 January 2026. The 200 puzzles are shuffled into a fresh random order for each 200-day cycle, so every grid appears once before any repeat. Everyone playing on the same date gets the same grid, and an old date is replaced by that day’s puzzle rather than left open.',
    },
    {
      q: 'What is the difference between Check and Reveal?',
      a: 'Check marks wrong letters with a cross and a wavy underline; it never fills anything in, so a solve after checking still counts as clean. Reveal fills in correct letters and locks them. A puzzle finished with any revealed square is recorded as assisted, not solved, and does not set a best time.',
    },
    {
      q: 'Is my progress saved?',
      a: 'Yes. Your entries, cursor, check marks, revealed squares and elapsed time are saved in this browser for the daily and for each archive puzzle you open. The timer starts on your first letter or reveal, pauses while the tab is hidden, and stops when the puzzle is complete.',
    },
    {
      q: 'Can I play on a phone?',
      a: 'Yes. Tap a square and your phone’s keyboard opens for typing. The board is sized to fit the screen, and the clue bar stays above the grid while you work.',
    },
  ],
  controls: [
    ['Move around the grid', ['←', '↑', '→', '↓'], 'skips blocked squares'],
    ['Switch across / down', ['Space'], 'or click the current square or clue bar'],
    ['Next / previous clue', ['Tab', 'Shift+Tab'], 'also the arrows beside the clue bar'],
    ['Delete a letter', ['Backspace', 'Delete'], 'Backspace steps back to the previous square'],
    ['Check, reveal, clear', ['Check', 'Reveal', 'Clear'], 'buttons under the grid'],
  ],
  meta: { players: '1 player', time: '8–25 min', offline: true },
  stageMax: '480px',
  js: 'games/crossword.js',
  css: 'games/crossword.css',
};
