// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'word-search',
  status: 'live',
  category: 'word',
  order: 18,
  name: 'Word Search',
  tagline: 'Twelve hidden words, eight directions, one clock.',
  blurb: 'Find twelve hidden words in a 12×12 grid. They run in all eight directions, backwards too.',
  intro:
    'Word Search hides twelve themed words inside a 12-by-12 grid of letters. Words run left, right, up, down and along both diagonals, and plenty of them read backwards. Drag from a word’s first letter to its last, or tap the two ends, and the grid marks it off. Clear all twelve to stop the clock, then pick another theme or shuffle a fresh grid. Each theme has a 60-word pool and every puzzle draws a fresh set of twelve.',
  howTo: [
    'Pick a theme, then scan the 12×12 grid for the twelve words listed beside it.',
    'Words run in all eight directions: across, down and diagonally at 45°, forwards or backwards.',
    'Drag from the first letter to the last, or tap the first letter and then the last. A selection must be a straight line.',
    'A correct word is highlighted in the grid and ticked off the list.',
    'Find all twelve to stop the timer. Beat your best time for that theme, or press New puzzle to draw twelve words from the theme’s 60-word pool into a fresh grid.',
    'Example: if APPLE is on the list, drag from the A through the P’s to the E in one straight line, forwards or backwards.',
  ],
  tips: [
    'Scan for the first letter of each word, then check its eight neighbours for the second letter.',
    'Words read backwards too. If a word seems to be missing, try spelling it from the other end.',
    'Rare letters such as K, V, W and Y stand out in the grid and are quick places to start looking.',
  ],
  faq: [
    {
      q: 'Can words read backwards?',
      a: 'Yes. Words run in all eight directions: horizontally, vertically and diagonally, in either direction. The how-to-play steps, the in-game tip and the grid label all say so.',
    },
    {
      q: 'How do I select a word on a phone?',
      a: 'Drag a finger from the first letter to the last, or tap the first letter and then tap the last. Tapping the same letter again cancels the selection, and a selection that is not in a straight line is rejected.',
    },
    {
      q: 'Is every puzzle guaranteed to be solvable?',
      a: 'Yes. Each theme has a 60-word pool, and New puzzle draws twelve words for the grid. Those twelve are placed first as straight lines of at least four letters, then the empty squares are filled with random letters. Every word on the list is on the grid.',
    },
    {
      q: 'Are best times saved?',
      a: 'Yes. Your best time for each of the five themes is saved in this browser, and a puzzle in progress survives a reload. Switching theme or pressing New puzzle abandons the current grid.',
    },
  ],
  controls: [
    ['Select a word', ['Drag'], 'drag from its first letter to its last'],
    ['Tap to select', ['Tap', 'Tap'], 'tap the first letter, then tap the last'],
    ['Move around the grid', ['←', '↑', '→', '↓'], 'Tab into the grid first; Enter or Space starts and ends a selection'],
    ['Shuffle or switch theme', ['New puzzle'], 'or press a theme chip to start a grid from that pack'],
  ],
  meta: { players: '1 player', time: '2–5 min', offline: true },
  stageMax: '574px',
  js: 'games/word-search.js',
  css: 'games/word-search.css',
};
