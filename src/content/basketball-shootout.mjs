export default {
  slug: 'basketball-shootout',
  status: 'live',
  category: 'racing',
  order: 8,
  name: 'Basketball Shootout',
  tagline: 'Sixty seconds, ten shots, one arc.',
  blurb: 'Drag to set your arc and let fly. Swishes pay three, and the hoop starts moving after three shots.',
  intro:
    'Basketball Shootout is a one-hoop scoring game in two modes. Drag away from the ball to set the angle and power of your shot, then watch the arc drop. A basket is worth two points and a clean swish without touching the rim or backboard is worth three. The hoop starts moving once you have taken three shots.',
  howTo: [
    'Drag away from the ball in the direction you want to shoot and release. The distance of the drag sets the power, and the dotted trail previews the arc.',
    'On a keyboard, Left and Right turn the aim, Up and Down change power, and Space or Enter shoots.',
    'A basket is worth 2 points. If the ball drops through the rim without touching the rim or the backboard, it is a swish worth 3 points.',
    'For your first three shots the hoop stays still. From shot four it drifts up and down, and from shot seven it also slides sideways.',
    'Example: a clean drop through the middle scores 3, while a shot that rattles in off the rim scores 2. Use the mode buttons for 60 seconds, where the clock starts on your first shot and a shot already in the air can still count, or 10 shots. Your best score is saved for each mode.',
  ],
  tips: [
    'Aim for the centre of the rim, not the backboard. The ball drops about 40 pixels after crossing the rim line.',
    'Full power is not always best. From the starting spot, about 92% power at a 60 degree angle drops straight through for a swish.',
    'When the hoop starts moving, release a little earlier for a hoop drifting up and later for one drifting down.',
  ],
  faq: [
    { q: 'What is the difference between the two modes?', a: '60 seconds is a race against the clock with unlimited shots. 10 shots counts attempts instead. Each mode keeps its own best score.' },
    { q: 'When does the hoop start moving?', a: 'Shots one to three are against a still hoop. Starting with shot four the hoop drifts up and down, and from shot seven it also slides from side to side.' },
    { q: 'Does reloading lose my run?', a: 'No. The current score, shots used and time left are saved in this browser, so a reload resumes the same run.' },
    { q: 'Can I miss and still score?', a: 'Not on the same shot. A rim or backboard touch turns a 3-point swish into a 2-point basket, and a miss scores nothing.' },
  ],
  controls: [
    ['Aim and shoot', ['Drag'], 'drag away from the ball and release'],
    ['Turn aim', ['←', '→'], 'or A and D'],
    ['Set power', ['↑', '↓'], 'or W and S'],
    ['Shoot', ['Space'], 'also Enter when the canvas is focused'],
  ],
  meta: { players: '1 player', time: '1–5 min', offline: true },
  stageMax: '560px',
  js: 'games/basketball-shootout.js',
  css: 'games/basketball-shootout.css',
};
