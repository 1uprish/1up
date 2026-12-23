export default {
  slug: 'cave-flyer',
  status: 'live',
  category: 'arcade',
  order: 13,
  name: 'Cave Flyer',
  tagline: 'Thrust, glide and thread the cave.',
  blurb: 'Hold to thrust through a narrowing cave, dodge the walls and collect gems for extra points.',
  intro:
    'Cave Flyer is an endless side-scrolling cave run. Hold to fire the thruster and rise, then release and let gravity do the rest. The cave narrows, bends and speeds up as you go, and touching either wall ends the run. Gems add ten points each, and your best distance and score are saved in this browser.',
  howTo: [
    'Press and hold Space, Up or W, or press and hold on the cave, to fire the thruster and climb.',
    'Release to fall. Tap the thrust in short bursts to hover through the narrow gaps.',
    'Stay between the ceiling and the floor. Touching either wall ends the run at once.',
    'Collect gems for ten bonus points each. Distance scores one point per metre, and the cave gets faster and tighter as you go.',
    'Example: if the cave floor slopes up ahead, give two short taps of thrust to lift over it instead of one long burn that carries you into the roof.',
  ],
  tips: [
    'Short taps beat long burns. One tap nudges you upward, while a long hold carries you into the ceiling.',
    'Look ahead to where the cave bends and start rising before the floor climbs.',
    'Gems sit near the middle of the passage, so chasing them also keeps you clear of both walls.',
  ],
  faq: [
    { q: 'Is the cave the same every run?', a: 'Yes. The cave shape is fixed and identical on every run, so you can learn its bends. Gems appear in random spots along the way.' },
    { q: 'Can I pause a run?', a: 'Yes. Press P or Escape, or use the Pause button. The run also pauses itself when the tab is hidden, and the thruster cuts out until you press it again.' },
    { q: 'How do I thrust on a phone?', a: 'Press and hold anywhere on the cave to thrust, and lift your finger to fall. Pause and New run are tap buttons above and below the cave.' },
    { q: 'What is saved between visits?', a: 'Best score, best distance and lifetime gems are saved in this browser. A run in progress is not kept when you reload.' },
  ],
  controls: [
    ['Thrust (hold)', ['Space', '↑', 'W'], 'or press and hold on the cave'],
    ['Pause', ['P', 'Esc'], 'also pauses when the tab is hidden'],
    ['New run', ['N'], 'or use the New run button'],
  ],
  meta: { players: '1 player', time: '1–3 min', offline: true },
  stageMax: '600px',
  js: 'games/cave-flyer.js',
  css: 'games/cave-flyer.css',
};
