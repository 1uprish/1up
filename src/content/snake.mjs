export default {
  slug: 'snake', status: 'live', category: 'arcade', order: 2, name: 'Snake',
  tagline: 'Eat, grow, do not bite your own tail.',
  blurb: 'The arcade original. Steer the snake to the food, grow longer and survive your own tail.',
  intro: 'Snake is the arcade classic. Steer a growing snake around a small grid, eat the food, and keep your tail out of your own way. Every meal makes you longer, and every two pieces of food speed the snake up a little. One wrong turn ends the run, so the only question is whether you can beat your best score.',
  howTo: [
    'Use the arrow keys or W A S D to steer, or swipe on the board. On a phone, use the on-screen arrows.',
    'Eat the food to gain points and grow one segment longer. The snake speeds up as you grow.',
    'Running into a wall or your own body ends the run. Press Space to pause or resume.',
    'Press New game (or N) to start again. Your best score is saved in this browser.',
    'Example: if the food is above and to the right of your snake, turn up and then right. One wrong turn into your own tail ends the run.',
  ],
  tips: ['Plan two moves ahead. Turning into a tight spiral is the most common way to trap yourself.', 'Keep the snake near the edges early on, then circle the food instead of chasing it head-on.', 'When the board gets crowded, make long straight sweeps rather than small loops.'],
  faq: [{ q: 'How do I play Snake on a phone?', a: 'Swipe anywhere on the board or tap the four arrow buttons under it. Tap the board to pause or resume.' }, { q: 'Does the game get faster?', a: 'Yes. Every two pieces of food shorten the step delay, down to a minimum speed, so longer snakes move quicker.' }, { q: 'Is my best score saved?', a: 'Yes. Your best score and current run are stored in this browser and restored after a reload.' }],
  controls: [['Steer', ['←', '↑', '→', '↓'], 'or W A S D, or swipe / on-screen arrows'], ['Pause or resume', ['Space'], 'also tap the board'], ['New game', ['N'], 'or the New game button']],
  meta: { players: '1 player', time: '1–10 min', offline: true }, stageMax: '480px', js: 'games/snake.js', css: 'games/snake.css',
};
