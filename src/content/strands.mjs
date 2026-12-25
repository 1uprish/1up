// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'strands',
  status: 'live',
  category: 'word',
  order: 10,
  name: 'Strands',
  tagline: 'Six by six letters, one theme, one spangram.',
  blurb: 'Trace the theme words hidden in a 6×6 grid. Every square belongs to a word, and one spangram spans the board edge to edge.',
  intro:
    'Strands hides a set of themed words inside a 6-by-6 grid of letters. Words follow neighbouring squares in any of eight directions, and between them they use all 36 squares exactly once. One special word, the spangram, runs from one edge of the grid to the opposite edge. Trace every theme word to stop the clock. Along the way, any other valid word you spot counts as a bonus, and every three bonus words charge a hint. A new daily puzzle is ready each day, and practice lets you work through the rest of the collection at your own pace.',
  howTo: [
    'Trace a word by dragging through neighbouring squares, or tap the letters one at a time and tap the last letter again to submit. Words need at least four letters, can bend in any direction, and cannot reuse a square within the same word.',
    'Every square on the grid belongs to exactly one theme word. A theme word turns teal and locks in place when you find it.',
    'One theme word is the spangram. It starts on one edge of the grid and ends on the opposite edge, and is marked with its own amber line and a diamond.',
    'Any other word from the word list that is not a theme word counts as a bonus. Every three bonus words charge one hint, which highlights a theme word on the grid; trace that word to lock it in.',
    'Find every theme word, spangram included, to complete the puzzle. The timer stops and your time, hints used and bonus count appear with a button for the next puzzle.',
    'Example: a four-letter theme word traced across four touching squares turns teal and stays on the board.',
  ],
  tips: [
    'Start with the spangram. It has to cross the whole grid from one edge to the opposite edge, so it is often the easiest word to spot once you know the theme.',
    'Long words are easier to pin down than short ones. Look for unusual letters and work outwards along neighbouring squares.',
    'When you are stuck, try a different starting square. A theme word can bend as many times as it likes, so the same letters may be hiding along an unexpected route.',
    'Bonus words are worth hunting. Three of them charge a hint, and you get at most 3 hints for the whole puzzle. The grid usually hides plenty of ordinary four-letter words alongside the theme.',
  ],
  faq: [
    {
      q: 'Which words are accepted?',
      a: 'Theme words and the spangram are fixed for each puzzle. Any other word of four to eight letters from the built-in word list counts as a bonus. The list is a curated, ENABLE-style English word list of about 80,000 words with common British spellings, so a few obscure words are accepted and a few very new or highly specialist words are not.',
    },
    {
      q: 'How does the hint system work?',
      a: 'Each new bonus word adds one charge to the meter and three charges make a hint, up to a total of 3 hints for the puzzle. Pressing Hint spends the three charges and highlights one theme word on the grid, preferring ordinary theme words before the spangram. Trace that word to lock it in. Only one hint can be active at a time, the button shows how many hints remain and disables when they are gone, and using a hint is recorded on your result.',
    },
    {
      q: 'How does the daily puzzle work?',
      a: 'The daily puzzle is chosen from your device’s local date, so everyone opening the page on the same day gets the same puzzle and it changes at midnight. There are 76 original puzzles in the collection, shuffled into a fresh random order for each 76-day cycle, so every puzzle appears once before any repeat and an old date is replaced by that day’s puzzle rather than left open. Practice and New puzzle serve the next puzzle you have not tried yet.',
    },
    {
      q: 'Do all 36 squares get used?',
      a: 'Yes. Each puzzle is built so that its theme words, including the spangram, cover every square exactly once without overlapping. That means finding every theme word fills the whole grid, and the spangram always touches two opposite edges.',
    },
    {
      q: 'Is my progress saved?',
      a: 'Yes. Your current puzzle, found words, bonus words, hint meter and elapsed time are saved in this browser and restored after a reload. The timer starts on your first tap or drag, pauses while the tab is hidden and stops when the puzzle is complete. Solved puzzles, your daily streak and your best time are kept as well.',
    },
  ],
  controls: [
    ['Trace a word', ['Drag'], 'drag through neighbouring letters, then release'],
    ['Tap to select', ['Tap', 'Tap'], 'tap letters one at a time, then tap the last letter again to submit'],
    ['Move around the grid', ['←', '↑', '→', '↓'], 'Tab into the grid first; Enter or Space adds a letter'],
    ['Edit the selection', ['Backspace', 'Esc'], 'Backspace removes the last letter; Esc clears the word'],
    ['Use a hint or start fresh', ['Hint', 'New puzzle'], 'three hints per puzzle, each charged by three bonus words; New puzzle serves the next unused puzzle'],
  ],
  meta: { players: '1 player', time: '5–15 min', offline: true },
  stageMax: '560px',
  js: 'games/strands.js',
  css: 'games/strands.css',
};
