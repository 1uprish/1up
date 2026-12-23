export default {
  slug: 'simon-says', status: 'live', category: 'arcade', order: 10, name: 'Simon Says',
  tagline: 'Watch the pattern. Repeat it. Survive one more round.',
  blurb: 'Four pads, one growing sequence. Watch the lights, repeat them in order and see how many rounds you can remember.',
  intro: 'Simon Says is the memory-and-reflex classic. Four pads light up in a growing sequence, each with its own symbol and tone. Watch carefully, then repeat the pattern in order. Every round adds one more step and plays a little faster. One wrong pad ends the run, so the best score is pure concentration.',
  howTo: [
    'Press Start and watch the pads light up in order.',
    'Repeat the sequence by tapping or clicking the pads in the same order.',
    'Every correct round adds one more step to the sequence and speeds it up slightly.',
    'One wrong pad ends the run. Try to beat your best level.',
    'Example: if the pads light up red, then blue, tap red and then blue. The next round adds a third pad to the sequence.',
  ],
  tips: ['Say the pad symbols to yourself as they light up. Rhythm helps more than staring.', 'Keep your finger resting between pads so you can move straight to the next one.', 'If the sequence feels too fast, focus on the first four steps and let the rest follow by feel.'],
  faq: [{ q: 'How many pads are there?', a: 'Four, each with its own colour, symbol and tone.' }, { q: 'Does the sequence get faster?', a: 'Yes. Each round plays a little quicker than the last.' }, { q: 'Is my best level saved?', a: 'Yes. Your best level is stored in this browser.' }],
  controls: [['Repeat a pad', ['1', '2', '3', '4'], 'or click / tap the pad, or arrow keys'], ['Start / restart', ['Space'], 'or the Start button']],
  meta: { players: '1 player', time: '1–6 min', offline: true }, stageMax: '380px', js: 'games/simon-says.js', css: 'games/simon-says.css',
};
