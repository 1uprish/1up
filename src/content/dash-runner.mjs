export default {
  slug: 'dash-runner',
  status: 'live',
  category: 'arcade',
  order: 12,
  name: 'Dash Runner',
  tagline: 'Sprint, jump, slide and chase the horizon.',
  blurb: 'Endless sprint: jump crates, slide under beams and grab coins as the pace climbs.',
  intro:
    'Dash Runner is an endless side-scrolling sprint. Your runner never stops, so the only jobs are timing jumps, double jumps and slides beneath hanging beams. The pace climbs with every metre, each coin adds ten points, and one bad landing ends the run. Best score and best distance are saved in this browser.',
  howTo: [
    'Press Space, Up or W, or tap Jump, to leave the ground. Hold it a little longer for a higher jump, and press again in mid-air for one double jump.',
    'Press Down or S, or hold Slide, to slide under hanging beams. In mid-air the same key fast-falls and slides on landing.',
    'Crates and ground spikes must be jumped. Hanging beams can only be beaten with a slide.',
    'Distance and coins both score: every metre is a point and every coin adds ten. Your first collision ends the run.',
    'Example: jump late over a crate so your double jump is still spare, then start a slide just before a hanging beam reaches the runner.',
  ],
  tips: [
    'Save the double jump for mistakes. One clean jump clears any crate or spike, so the extra hop is your safety net.',
    'Beams are the one obstacle a jump cannot beat, so read the shape above the runner before leaving the ground.',
    'Coins sit in arcs. Following an arc puts you at a safe height and often carries you over the next crate.',
  ],
  faq: [
    { q: 'Is the course the same every run?', a: 'No. Obstacles and coin arcs are spaced at random, but each obstacle type always looks the same and is always cleared the same way.' },
    { q: 'Does the run start straight away?', a: 'No. The runner waits until your first jump or slide, and that first input starts the run as well.' },
    { q: 'Can I pause or restart?', a: 'Yes. Press P or Escape, or use the Pause button. N or New run starts again at once, and the run pauses itself when the tab is hidden.' },
    { q: 'What is saved between visits?', a: 'Best score, best distance and lifetime coins are saved in this browser. A run in progress is not kept when you reload.' },
  ],
  controls: [
    ['Jump and double jump', ['Space', '↑', 'W'], 'hold for a higher jump, or hold Jump'],
    ['Slide', ['↓', 'S'], 'hold to stay low, or hold Slide'],
    ['Pause', ['P', 'Esc'], 'also pauses when the tab is hidden'],
    ['New run', ['N'], 'or use the New run button'],
  ],
  meta: { players: '1 player', time: '1–3 min', offline: true },
  stageMax: '600px',
  js: 'games/dash-runner.js',
  css: 'games/dash-runner.css',
};
