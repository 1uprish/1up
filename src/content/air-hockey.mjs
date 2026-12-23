export default {
  slug: 'air-hockey',
  status: 'live',
  category: 'racing',
  order: 10,
  name: 'Air Hockey',
  tagline: 'First to seven on a slick top-down table.',
  blurb: 'Slide your mallet, slam the puck and beat the computer to seven goals. Three difficulty levels.',
  intro:
    'Air Hockey is a fast top-down duel on a low-friction rink. Move your mallet with a mouse, a finger or the keyboard, meet the puck and send it toward the far goal. The computer opponent defends its end and shoots back, and the first side to score seven goals wins the match. Three difficulty levels change how quickly it reacts.',
  howTo: [
    'Move your mallet with the mouse or a finger on the left half of the table, or with the arrow keys or W A S D. The faster the mallet meets the puck, the harder the shot travels.',
    'Hit the puck so it crosses the far red goal line between the posts. The puck rebounds off the side walls and the top and bottom rails.',
    'The computer guards the right end and clears the puck back toward your goal. You can only hit the puck inside your own half.',
    'After a goal the puck is served toward the side that conceded. The first side to reach seven goals wins the match, and your wins against the computer are saved.',
    'Example: on Easy, wait for the puck near your right side, then sweep the mallet into it toward the top right corner of the AI goal. Pick Easy, Normal or Hard to start a fresh match at that level.',
  ],
  tips: [
    'Do not chase the puck into the corner. Sit slightly in front of your goal and meet it as it comes to you.',
    'Pull your mallet back, then move it forward as you touch the puck. A moving mallet adds its own speed to the shot.',
    'Aim for the corners of the goal mouth. The AI recovers more slowly when the puck changes direction sharply.',
  ],
  faq: [
    { q: 'Can two people play each other?', a: 'No. This version is single player against the computer at three difficulty levels. There is no two-mallet local mode.' },
    { q: 'Are there fouls or crease rules?', a: 'No. It is an arcade table: you can play the puck anywhere in your own half, and the only way to score is to send the whole puck across the opponent\'s goal line between the posts.' },
    { q: 'Does changing difficulty keep the score?', a: 'No. Pressing Easy, Normal or Hard starts a new match at that level. Your total wins against the computer are kept across matches.' },
    { q: 'Will my match resume if I reload?', a: 'Yes. The score, difficulty, mallet positions and puck are saved in this browser after every goal and input, so a reload resumes the match.' },
  ],
  controls: [
    ['Move mallet', ['Mouse', 'Touch'], 'slide on your half of the table'],
    ['Move mallet', ['←', '↑', '→', '↓'], 'or W A S D'],
    ['New match', ['Buttons'], 'difficulty and New match sit in the HUD'],
  ],
  meta: { players: '1 player', time: '2–4 min', offline: true },
  stageMax: '600px',
  js: 'games/air-hockey.js',
  css: 'games/air-hockey.css',
};
