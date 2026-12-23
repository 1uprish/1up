export default {
  slug: 'mini-golf',
  status: 'live',
  category: 'sports',
  order: 2,
  name: 'Mini Golf',
  tagline: 'Nine holes, one club, no green fees.',
  blurb: 'Putt across nine built-in holes with walls, sand and water. Fewest strokes wins.',
  intro:
    'Mini Golf is a nine-hole putting course you can finish in one sitting. Drag away from the ball to set direction and power, release to putt, and read the fairway before you swing. Water costs a stroke and sends the ball back, sand kills your roll, and the best round is saved in this browser.',
  howTo: [
    'Drag away from the ball in the direction of the putt. The length of your drag sets the power, and the dotted line previews the line.',
    'Release to putt. On a keyboard, use Left and Right to turn the aim, Up and Down for power, and Space to putt.',
    'Fairway rolls true. Rough slows the ball quickly, sand stops it dead, and water adds a one-stroke penalty and replaces the ball.',
    'Sink the ball to move to the next hole. Nine holes, par 28 in total, and your lowest total round is saved.',
    'Example: on hole 3 the water sits across the middle of the lane, so line up through the gap in the centre and use about 45% power.',
  ],
  tips: [
    'A full-power putt rolls well past the cup on hole 1 and on most short holes. Scale the drag back or you will sail through the break.',
    'Bank shots off the dark pillars in hole 7. The walls bounce back about three quarters of the ball speed.',
    'If a putt stops in the rough, tap it gently straight back onto the fairway instead of forcing a long recovery.',
  ],
  faq: [
    { q: 'How many holes are there?', a: 'Nine built-in holes, played in order with a combined par of 28. Every round starts again from hole 1.' },
    { q: 'What happens when the ball goes in the water?', a: 'You take a one-stroke penalty and the ball is replaced where you hit it from. Sand and rough slow the ball instead.' },
    { q: 'Does the game remember my round?', a: 'Yes. The current hole, stroke count and ball position are saved in this browser, so reloading resumes the round. Your best total score is kept too.' },
    { q: 'Can I undo a putt?', a: 'No. Mini Golf has no undo, so every stroke counts. Use New round to start again from hole 1.' },
  ],
  controls: [
    ['Aim and putt', ['Drag'], 'press near the ball, drag away in the shot direction and release'],
    ['Turn aim', ['←', '→'], 'or A and D'],
    ['Set power', ['↑', '↓'], 'or W and S'],
    ['Putt', ['Space'], 'or Enter when the canvas is focused'],
  ],
  meta: { players: '1 player', time: '5–10 min', offline: true },
  stageMax: '580px',
  js: 'games/mini-golf.js',
  css: 'games/mini-golf.css',
};
