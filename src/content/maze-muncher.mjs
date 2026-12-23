export default {
  slug: 'maze-muncher',
  status: 'live',
  category: 'arcade',
  order: 1,
  name: 'Maze Muncher',
  tagline: 'Clear the maze, dodge four ghosts, chase the high score.',
  blurb: 'Eat every dot in one maze, grab three power pellets and turn the tables on four chasing ghosts.',
  intro:
    'Maze Muncher is a single-maze arcade chase. Guide the muncher round the corridors and eat every dot while four named ghosts patrol between their corners and your tail. Three power pellets briefly turn the hunt around: catch a ghost for bonus points, then clear the maze to move on to a faster level. You get three lives.',
  howTo: [
    'Press an arrow key or W A S D, or swipe on the maze, to start and steer the muncher round the corridors.',
    'Eat every dot to clear the level. The three large power pellets in the outer corners are worth 50 points each.',
    'After a power pellet the ghosts turn blue and run. Catch one for 200 points, doubling for each extra ghost caught before the effect wears off.',
    'Cinder heads straight for you, Moss cuts you off, Cobalt uses Cinder as an anchor and Plum veers away when close. A ghost that touches you costs one of your three lives.',
    'Example: eat the power pellet in the bottom-left corner, turn round and catch the nearest blue ghost for 200 points, then a second for 400.',
  ],
  tips: [
    'Save a power pellet for when two or three ghosts are close together. Chained catches are worth far more than dots.',
    'Ghosts cannot reverse on their own. Stepping out of a corridor a moment before they reach it buys you space.',
    'The middle row opens into a side tunnel. Use it when a chase gets tight, then double back while the ghosts follow through.',
  ],
  faq: [
    {
      q: 'How many levels are there?',
      a: 'There is no final level. Clearing the maze refills the dots and keeps your score and lives, while the ghosts get faster and the power pellets wear off sooner, up to a speed cap.',
    },
    {
      q: 'Can I pause or leave mid-game?',
      a: 'Yes. Press P or Escape, or switch tabs and the game pauses itself. Your score, lives, level and eaten dots are saved in this browser as you play; a reload puts the muncher back on its start square with the dots you have already eaten still gone.',
    },
    {
      q: 'Is there a fruit bonus or a two-player mode?',
      a: 'No. This is a single-player single-maze take on the arcade chase: dots, three power pellets, four ghosts and three lives, with no bonus fruit and no second player.',
    },
    {
      q: 'Does it work offline?',
      a: 'Yes. Load the page once and the maze, ghosts and saved scores keep working with no connection.',
    },
  ],
  controls: [
    ['Move', ['←', '↑', '→', '↓'], 'or W A S D, or swipe on the maze'],
    ['Pause', ['P', 'Esc'], 'also pauses when the tab is hidden'],
    ['New game', ['N'], 'or use the New game button'],
  ],
  meta: { players: '1 player', time: '2–5 min', offline: true },
  stageMax: '420px',
  js: 'games/maze-muncher.js',
  css: 'games/maze-muncher.css',
};
