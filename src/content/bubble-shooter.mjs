export default {
  slug: 'bubble-shooter', status: 'live', category: 'arcade', order: 3, name: 'Bubble Shooter',
  tagline: 'Aim, pop, drop the whole cluster.',
  blurb: 'Match three or more bubbles of the same colour to pop them. Cut a cluster loose from the ceiling and it all falls for bonus points.',
  intro: 'Bubble Shooter is the aim-and-pop arcade classic. Fire coloured bubbles from the launcher at the bottom and match three or more of the same kind to burst them. Any bubbles left hanging with no path to the ceiling drop away too. Every few shots a fresh row pushes down from the top, so clear the board before it reaches the launcher.',
  howTo: [
    'Aim by moving the pointer or dragging on the board, then click or release to fire. Arrow keys aim and Space fires.',
    'A bubble sticks where it lands. If it touches two or more of the same colour, the whole connected group pops.',
    'Any bubbles no longer connected to the top row fall for bonus points.',
    'Every seven shots a new row appears at the top. If bubbles reach the launcher line, the game is over.',
    'Example: firing a red bubble next to two other red bubbles pops all three. If a blue cluster was only held up by those reds, it falls for extra points.',
  ],
  tips: ['Bank shots off the side walls to reach gaps you cannot hit straight on.', 'Aim for the narrow neck of a cluster: popping the connector drops everything below it.', 'Watch the next bubble in the launcher and plan the shot after it too.'],
  faq: [{ q: 'How do I aim on a phone?', a: 'Touch and drag on the board to aim, then lift your finger to fire. The dotted line shows the path.' }, { q: 'When does a new row appear?', a: 'After every seven shots, a fresh row of bubbles is added at the top and everything shifts down one row.' }, { q: 'Is the best score saved?', a: 'Yes. Your best score is stored in this browser and shown in the HUD.' }],
  controls: [['Aim', ['←', '→'], 'or move / drag on the board'], ['Fire', ['Space'], 'or click / release on the board'], ['New game', ['N'], 'or the New game button']],
  meta: { players: '1 player', time: '3–10 min', offline: true }, stageMax: '320px', js: 'games/bubble-shooter.js', css: 'games/bubble-shooter.css',
};
