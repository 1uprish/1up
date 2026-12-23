export default {
  slug: 'flap-run', status: 'live', category: 'arcade', order: 8, name: 'Flap Run',
  tagline: 'Tap to flap. Thread the gaps.',
  blurb: 'One-button flying: tap or press Space to flap through the gaps in the towers. Simple, brutal, hard to put down.',
  intro: 'Flap Run is the one-button reflex classic. Your bird falls under gravity and every tap, click or press of Space gives it a small upward burst. Thread the gap between each pair of towers to score a point. The towers keep coming, the gaps stay the same, and the only thing standing between you and a new best is timing.',
  howTo: [
    'Press Space, click or tap the board to flap upward. Release and the bird falls.',
    'Fly through the gap between the top and bottom tower to score one point.',
    'Touching a tower or the ground ends the run. The ceiling stops the bird from flying higher.',
    'Press New game or Play again to start a fresh run. Your best score is saved.',
    'Example: tap once to lift the bird, then let it drop into the gap between two towers. Passing the gap scores 1 point.',
  ],
  tips: ['Small, regular taps keep the bird steadier than big panicked ones.', 'Aim for the middle of the gap, not the top edge, so you have room to recover.', 'Look ahead to the next tower and start adjusting as soon as you pass the current one.'],
  faq: [{ q: 'How do I play on a phone?', a: 'Tap anywhere on the board to flap. The bird rises a little with every tap.' }, { q: 'Does it get harder?', a: 'The speed and gap stay steady, so the difficulty comes from your own rhythm. That makes every score easy to compare.' }, { q: 'Is the best score saved?', a: 'Yes. Your best score is stored in this browser and restored when you come back.' }],
  controls: [['Flap', ['Space'], 'or click / tap the board'], ['New game', ['N'], 'or the New game button']],
  meta: { players: '1 player', time: '1–5 min', offline: true }, stageMax: '340px', js: 'games/flap-run.js', css: 'games/flap-run.css',
};
