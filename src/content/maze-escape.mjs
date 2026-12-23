// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'maze-escape',
  status: 'live',
  category: 'escape',
  order: 12,
  name: 'Maze Escape',
  tagline: 'Find the key. Then find the way out.',
  blurb: 'A fresh seeded maze every run. Grab the key, reach the door, and try not to lose your way in the fog.',
  intro:
    'Maze Escape builds a new, solvable maze from a seed number every time you press New maze. Each maze has one key and one locked door: pick up the key first, then reach the door in the bottom right corner. There are three sizes, from a quick 9 by 9 to a sprawling 17 by 17, and an optional fog mode that only shows the cells near the route you have walked. Best times and fewest moves are saved for each size.',
  howTo: [
    'Move with the arrow keys or W A S D, swipe on the maze, tap a neighbouring square, or use the on-screen arrow pad.',
    'Find the gold key somewhere in the maze. Stepping on it picks it up and unlocks the door in the bottom right corner.',
    'Reach the door after taking the key to escape. The door will not open while the key is still out there.',
    'Pick a size with the 9×9, 13×13 and 17×17 buttons, type a seed and press Load to replay an exact maze, or press New maze for a fresh seed. Fog hides cells you have not walked near yet, and Hint dots the next few steps of the shortest route.',
    'Example: on a 9×9 maze, press Right and Down to follow the opening corridor, then keep going until you step on the gold key before heading for the door.',
  ],
  tips: [
    'Follow one wall with your hand. In a perfect maze, keeping to the same side always leads to the exit eventually.',
    'The key is usually far from the start, so do not rush to the door first. A locked door costs you a move for nothing.',
    'Fog rewards keeping a mental map. If you turn it on, use the faint trail dots to see where you have already been.',
  ],
  faq: [
    {
      q: 'Are the mazes random or fixed?',
      a: 'Both. Every maze is generated from a seed number on your device, so the same seed and size always produce the same maze. New maze picks a fresh seed, and you can type any seed from 1 to 999999 to replay one.',
    },
    {
      q: 'What does the fog option do?',
      a: 'With fog on, only the cells around your current position and the route you have walked stay visible. The key and door are hidden until you get near them. Fog is off by default.',
    },
    {
      q: 'What is saved between visits?',
      a: 'Your current maze, position, key, moves, hints and elapsed time are saved, plus the best time and fewest moves for each of the three sizes and your fog setting.',
    },
    {
      q: 'How do hints work?',
      a: 'Hint dots the next few cells on the shortest route to your current goal, the key or the door. Hints cost no time, and the number you used is shown on the result card.',
    },
  ],
  controls: [
    ['Move', ['←', '↑', '→', '↓'], 'or W A S D; arrows are captured while you play'],
    ['Touch and mouse', ['Swipe', 'Tap'], 'swipe the maze, tap a neighbouring cell, or use the arrow pad'],
    ['Hint', ['Hint'], 'dots the next steps of the shortest route'],
    ['New maze or seed', ['New maze', 'Seed'], 'pick a size, or type a seed and press Load'],
  ],
  meta: { players: '1 player', time: '1–4 min', offline: true },
  stageMax: '560px',
  js: 'games/maze-escape.js',
  css: 'games/maze-escape.css',
};
