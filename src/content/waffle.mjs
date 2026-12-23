// Content fragment: Waffle (live, word shelf).
export default {
  slug: 'waffle',
  status: 'live',
  category: 'word',
  order: 12,
  name: 'Waffle',
  tagline: 'Six crossing words, fifteen swaps.',
  blurb: 'Swap scrambled letters on a waffle grid until six five-letter words read across and down.',
  intro:
    'Waffle takes a crossword apart and hands you the pieces. Twenty-one letter tiles sit on a grid with four gaps, forming six interlocking five-letter words: three across and three down. Every letter you need is already on the board, just in the wrong place, and each swap of two tiles shows whether they now belong. Restore all six words within fifteen swaps, keep a few in reserve and earn up to five stars.',
  howTo: [
    'Pick a tile, then pick a second tile to swap the two letters. You can also drag one tile onto another.',
    'Green ✓ means the letter is in its place. Yellow ↔ means a word through that tile needs the letter in a different spot. Grey ✕ means no word through that tile needs it.',
    'Tiles where a row and a column cross must satisfy both words. Repeated letters are counted separately for each word, with green letters counted first.',
    'Fix all six words within 15 swaps. Ten swaps is always enough, and every swap still unused when you finish earns a star, up to five.',
    'Run out of swaps? Keep swapping to finish without stars, or reveal the six words. Reset puts every tile back and restores your swaps.',
    'Example: if a row shows W A F L F E, swap the L and the F beside it to get W A F F L E.',
  ],
  tips: [
    'Lock in the greens first and work outward. A tile on an edge that is not a crossing only has one word to satisfy, so it is usually easier to place.',
    'A yellow tile on a crossing says either its row or its column needs that letter, not which. Check both words before you swap it away.',
    'Count repeated letters before moving them. If a word needs only one S and two S tiles sit in it, only the first is yellow; the spare belongs to another word.',
    'Ten swaps earns all five stars. A swap that fixes one tile but breaks another rarely pays for itself.',
  ],
  faq: [
    {
      q: 'How is Waffle scored?',
      a: 'You get 15 swaps. Solve the waffle and each swap you did not use becomes a star, up to five, so a 10-swap solve earns all five. Run out of swaps and you can keep going or reveal the answer, but no stars are awarded for that waffle.',
    },
    {
      q: 'Why is a tile grey when its letter appears elsewhere on the board?',
      a: 'Colours are judged per word. A tile is only highlighted if a word passing through its square still needs another copy of that letter in a different position. If the letter belongs to a different word entirely, or the word has no copies of it left, the tile stays grey.',
    },
    {
      q: 'What do the colours mean where a row and a column cross?',
      a: 'Nine tiles sit at crossings. One of those is green only when it is correct for both words, yellow when either word through it still needs that letter in another spot, and grey only when neither word needs it. Repeated letters are counted separately for each word.',
    },
    {
      q: 'Do Practice waffles affect my stats and streak?',
      a: 'No. Played, wins, streak, star distribution and best swap count come from Daily waffles only. Practice offers unlimited freshly scrambled boards and keeps its own solved count.',
    },
    {
      q: 'Can I undo a swap or restart the daily waffle?',
      a: 'There is no undo. Reset returns the current waffle to its starting letters and restores all 15 swaps. Your Daily result and stats are recorded once per day, so resetting after finishing does not change them.',
    },
  ],
  controls: [
    ['Select a tile', ['Tab', 'Enter'], 'arrow keys move around the board, Enter or Space picks a tile'],
    ['Swap two tiles', ['Click', 'Tap'], 'pick one tile then another, or drag one onto another'],
    ['Cancel a selection', ['Esc'], ''],
    ['Restart the board', ['Reset'], 'button above the board; restores the 15 swaps'],
  ],
  meta: { players: '1 player', time: '2–6 min', offline: true },
  stageMax: '640px',
  js: 'games/waffle.js',
  css: 'games/waffle.css',
};
