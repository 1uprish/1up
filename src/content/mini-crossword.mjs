// Content fragment: Mini Crossword (live, word shelf).
export default {
  slug: 'mini-crossword',
  status: 'live',
  category: 'word',
  order: 11,
  name: 'Mini Crossword',
  tagline: 'Five by five. Ten clues. One coffee break.',
  blurb: 'Fill a 5×5 crossword of ten interlocking answers. A fresh original puzzle every day, plus free practice grids.',
  intro:
    'Mini Crossword is a compact five-by-five crossword: five answers across, five down, and every letter shared at a crossing. A new original puzzle goes live each day, with a practice grid whenever you want another. Type across or down, switch direction when a crossing needs it, and finish before the kettle boils.',
  howTo: [
    'Tap or click a square to start there. Type a letter to fill it and move along the current answer; the clue bar shows whether you are working across or down.',
    'Press Space, click the clue bar or tap the same square again to switch between the across and down answers at that square. Tab and Shift+Tab jump to the next or previous clue.',
    'Backspace deletes the current or previous letter, and the arrow keys move around the grid.',
    'Check marks wrong letters without giving away the right ones. Reveal fills in the current square, the current answer or the whole grid. Revealed squares are locked and marked, and any puzzle finished with a reveal is not a clean solve.',
    'Finish every square correctly and the timer stops. Daily is the same puzzle for everyone on the same date; Practice deals a random puzzle from the pool with its own saved progress.',
    'Example: if 1 Across is PLAY and you type P in the first square, the cursor moves to the second square. Press Space to switch to the down answer that crosses there.',
  ],
  tips: [
    'Start with the clue you are surest of, then let its letters feed the crossing answers. A letter that satisfies two words at once is usually right.',
    'Short clues often want small common words. If a clue reads oddly, try a British spelling: COLOUR, HONOUR, CENTRE, THEATRE.',
    'One wrong letter blocks two answers at once. If a corner will not resolve, press Check to find mistakes before reaching for Reveal.',
    'Reveals cost you the clean solve, so keep them as a last resort: a single revealed square ends your Daily streak.',
  ],
  faq: [
    {
      q: 'Are the puzzles original?',
      a: 'Yes. Every grid and clue was written for 1UP Games and checked for rotational symmetry, fair crossings and common words. No puzzle or clue is copied from another crossword.',
    },
    {
      q: 'How does the daily puzzle work?',
      a: 'Daily puzzle number 1 went live on 1 January 2026. The 37 original puzzles are shuffled into a fresh random order for each 37-day cycle, so every grid appears once before any repeat. Everyone playing on the same date gets the same grid.',
    },
    {
      q: 'Do Check and Reveal affect my stats?',
      a: 'Check only marks wrong letters, so a solve after checking still counts as clean. Reveal fills in correct letters: a puzzle finished with any revealed square is recorded as assisted, not solved. It adds nothing to your solved total, cannot set a best time, and a revealed Daily resets your streak.',
    },
    {
      q: 'How do I type on a phone?',
      a: 'Tap any square and the grid opens your phone’s own keyboard, so the usual letter keys, backspace and return all work. No extra keypad is needed and the board still fits above the fold.',
    },
    {
      q: 'What counts as a streak?',
      a: 'A streak is consecutive days with a clean Daily solve; Practice puzzles never change it. Each Daily result is recorded once per date, so clearing and replaying a finished grid does not change your stats.',
    },
  ],
  controls: [
    ['Type a letter', ['A', 'Z'], 'fills the current square and moves along the answer'],
    ['Switch direction', ['Space'], 'or click the clue bar, or tap the selected square again'],
    ['Move around the grid', ['←', '→', '↑', '↓'], 'arrow keys also choose across or down'],
    ['Jump between clues', ['Tab', 'Shift+Tab'], 'Backspace deletes; Delete clears a square; Esc leaves the grid'],
  ],
  meta: { players: '1 player', time: '2–5 min', offline: true },
  stageMax: '480px',
  js: 'games/mini-crossword.js',
  css: 'games/mini-crossword.css',
};
