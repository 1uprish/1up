export default {
  slug: 'breakout', status: 'live', category: 'arcade', order: 4, name: 'Breakout',
  tagline: 'Bounce, smash, clear the wall.',
  blurb: 'The brick-breaking classic: bounce the ball off your paddle and clear every brick without losing your three lives.',
  intro: 'Breakout is the original brick breaker. Slide a paddle along the bottom, keep the ball in play and smash every brick in the wall. Each paddle hit speeds the ball up a little, and when a wall is cleared a fresh one appears faster than the last. You get three lives to chase a high score.',
  howTo: [
    'Move the paddle with the mouse, a finger on the board, or the left and right arrow keys.',
    'Press Space or tap the board to launch the ball from the paddle.',
    'Bounce the ball into bricks to score. Clearing the wall builds a new one and speeds the ball up.',
    'Missing the ball costs a life. Lose all three and the run ends.',
    'Example: bounce the ball off the paddle at an angle so it hits the side wall and then a brick in the top row.',
  ],
  tips: ['Hit the ball with the edge of the paddle to change its angle sharply.', 'Aim for the gaps at the sides of a row to send the ball up behind the wall.', 'Keep your eye on the ball, not the last brick. The faster it gets, the more it matters.'],
  faq: [{ q: 'How do I control the paddle on a phone?', a: 'Drag your finger across the board to move the paddle, and tap to launch the ball.' }, { q: 'What happens when I clear all the bricks?', a: 'A new wall is built and the ball speeds up, so the run keeps going until you lose all three lives.' }, { q: 'Is the best score saved?', a: 'Yes. Your best score is kept in this browser and shown in the HUD.' }],
  controls: [['Move paddle', ['←', '→'], 'or mouse / drag on the board'], ['Launch ball', ['Space'], 'or click / tap the board'], ['Pause', ['P'], 'also pauses when the tab is hidden'], ['New game', ['N'], 'or the New game button']],
  meta: { players: '1 player', time: '2–8 min', offline: true }, stageMax: '460px', js: 'games/breakout.js', css: 'games/breakout.css',
};
