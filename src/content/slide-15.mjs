// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'slide-15',
  status: 'live',
  category: 'number',
  order: 21,
  name: '15-Puzzle',
  tagline: 'Slide the tiles back into order.',
  blurb: 'The classic sliding-tile puzzle. Order the tiles 1 to 15 with the gap in the bottom-right corner.',
  intro:
    'The 15-Puzzle is the sliding-tile classic that has frustrated players since the 1880s. Fifteen numbered tiles share a 4×4 tray with one empty space. Every move slides a single tile next to the gap, and every shuffle here is solvable. Put the tiles back in order, 1 to 15, with the gap in the bottom-right corner, in as few moves as you can.',
  howTo: [
    'Click or tap a tile next to the gap to slide it into the gap. Tiles can only move into the empty space.',
    'On a keyboard, each arrow key moves the gap one square that way, and the tile in that direction slides into the gap. W A S D works too.',
    'Put the tiles in order, 1 to 15, with the gap in the bottom-right corner to win.',
    'The timer starts on your first move. Fewer moves is the score that counts, and best moves are saved for each board size (3×3 and 4×4).',
    'Example: with the gap at bottom-right and tile 15 directly above it, press the Up arrow to slide 15 down into the gap.',
  ],
  tips: [
    'Solve the top row first, then the second, and leave the bottom two rows for last. Locking rows in from the top keeps the puzzle manageable.',
    'To finish a row, park the last two tiles side by side, with the higher number on the left, then rotate them up together into their slots.',
    'In the bottom two rows, finish the left two columns as vertical pairs first (9 over 13, then 10 over 14), then rotate the final 2×2 block into place.',
  ],
  faq: [
    {
      q: 'Is every shuffle solvable?',
      a: 'Yes. The board is shuffled by making random legal moves from the solved position, and every shuffle is checked with the inversion-parity rule before you see it. Each puzzle can be finished.',
    },
    {
      q: 'Which way do the arrow keys move the tiles?',
      a: 'The arrows move the gap, not the tiles. ArrowLeft moves the gap one square left, which slides the tile on its left one square right into the gap. ArrowRight, ArrowUp and ArrowDown work the same way.',
    },
    {
      q: 'When does the timer start?',
      a: 'The clock starts on your first move and pauses while the tab is hidden. It stops when the tiles are in order. Best scores are tracked by move count and saved separately for 3×3 and 4×4.',
    },
    {
      q: 'What is the 3×3 mode?',
      a: 'It is a shorter eight-tile warm-up under the same rules: order the tiles 1 to 8 with the gap in the bottom-right corner. Best scores are saved separately from 4×4.',
    },
  ],
  controls: [
    ['Move the gap', ['←', '↑', '→', '↓'], 'or W A S D. The tile beside the gap slides into it'],
    ['Slide a tile', ['Click'], 'or tap any tile beside the gap'],
    ['New shuffle', ['R'], 'or use the Shuffle button'],
  ],
  meta: { players: '1 player', time: '3–15 min', offline: true },
  stageMax: '420px',
  js: 'games/slide-15.js',
  css: 'games/slide-15.css',
};
