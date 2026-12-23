export default {
  slug: 'wall-jumper',
  status: 'live',
  category: 'action',
  order: 23,
  name: 'Wall Jumper',
  tagline: 'Kick off the walls and stay above the surge.',
  blurb: 'Jump between two shifting walls, climb as high as you can and keep ahead of the rising surge.',
  intro:
    'Wall Jumper is a vertical climbing game. You hang in a narrow shaft between two rock walls, and the only way up is to kick off one wall, cross to the other and kick again. Some walls carry spikes, the shaft drifts sideways as you climb, and a hot surge rises from below. Height in metres is your score, and your best climb is saved in this browser.',
  howTo: [
    'Press Space, Up or W, or tap Jump, while touching a wall to kick off it. You shoot upward and away from that wall.',
    'Use the left and right arrows, A and D, or the Left and Right buttons to steer toward the far wall, then kick again. You cannot kick the same wall twice in a row.',
    'The shaft drifts left and right as you climb. Amber spikes on a wall hurt, so cross to the other side or touch that wall above or below the strip.',
    'A hot surge rises from the bottom of the shaft. If it reaches your feet, the climb is over. Each kick is counted, and every metre adds to your height.',
    'Example: kick off the left wall, steer right to touch the right wall, then press Space again at once to kick back left and gain height.',
  ],
  tips: [
    'Kick the moment you touch a wall. Hanging on a wall only slows your fall and lets the surge close in.',
    'Steer toward the next wall as soon as you kick. Quicker crossings mean more height for each kick.',
    'Spikes cover only the middle of a wall band. Aim to touch that wall above or below the strip, or take the other wall.',
  ],
  faq: [
    { q: 'Is the shaft the same every climb?', a: 'Yes. The walls follow the same fixed pattern every climb, so you can learn where each gap and spike strip sits. The pattern repeats endlessly, so there is no finish line to reach.' },
    { q: 'Can I kick the same wall twice?', a: 'No. After a kick you must touch the other wall before the first one will launch you again. If you drift back to the wall you just left, nothing happens until you reach the other side.' },
    { q: 'Is there a ceiling or an ending?', a: 'No. The climb is endless, and the surge gets faster the longer you last. Your score is the highest point you reach, saved as your best height in metres.' },
    { q: 'How do I play on a phone?', a: 'Hold Left and Right on the buttons below the shaft to steer, and tap Jump when you touch a wall. Pause and New climb sit above the shaft, and the climb pauses itself when the tab is hidden.' },
  ],
  controls: [
    ['Steer left and right', ['←', '→', 'A', 'D'], 'or hold the on-screen Left and Right buttons'],
    ['Kick off a wall', ['Space', '↑', 'W'], 'or tap Jump while touching a wall'],
    ['Pause', ['P', 'Esc'], 'also pauses when the tab is hidden'],
    ['New climb', ['N'], 'or use the New climb button'],
  ],
  meta: { players: '1 player', time: '1–3 min', offline: true },
  stageMax: '300px',
  js: 'games/wall-jumper.js',
  css: 'games/wall-jumper.css',
};
