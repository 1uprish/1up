export default {
  slug: 'table-tennis',
  status: 'live',
  category: 'racing',
  order: 11,
  name: 'Table Tennis',
  tagline: 'Topspin, angles and a net at 10–10.',
  blurb: 'Serve, rally and spin your way past the computer. First to 11, win by two, with three difficulty levels.',
  intro:
    'Table Tennis is a side-view rally game against a computer opponent. Move your paddle up and down to meet the ball after it bounces on your half, then send it back over the net. Where you meet the ball and how fast your paddle is moving set the angle and spin of the return. First to 11 points, win by two, across three difficulty levels.',
  howTo: [
    'Move your paddle with the mouse or a finger on the table, or hold the Up and Down arrow keys or W and S. The serve is automatic and alternates every two points, then every point at 10–10.',
    'After each hit the ball must bounce once on the opponent\'s half of the table. Meet it with your paddle after that bounce to return it.',
    'You lose the point if your shot hits the net, lands on your own half or off the table, or if you fail to return after the ball has bounced on your side.',
    'Meet the ball with the top of the paddle to angle it shorter, or the bottom to send it deeper. Moving the paddle as you hit adds spin that bends the ball in the air.',
    'Example: on Easy, hold your paddle low and meet the ball on its way down to lift a deep return away from the computer. First to 11 points wins, but you need a two-point lead, so 10–10 goes to deuce.',
  ],
  tips: [
    'Watch the ball\'s first bounce on your side, then move to where it rises. Do not park your paddle at one height all point.',
    'Keep your paddle still on contact if you want a straight return. Spin helps against higher difficulties but also bends the ball off the table.',
    'The computer waits briefly before reacting to each shot. Quick returns to alternating corners are harder for it to reach.',
  ],
  faq: [
    { q: 'Is this real table tennis rules?', a: 'It is an arcade side-view version of the rally rules: one bounce on the opponent\'s half, points for net, out or a missed return, first to 11 and win by two. Serves are automatic, let serves are not replayed, and there is no doubles or equipment detail.' },
    { q: 'How do the three difficulty levels differ?', a: 'They change how fast the computer paddle moves, how long it waits before reacting and how far it misreads the ball. Easy misses fairly often, while Hard tracks most returns.' },
    { q: 'Can two people play?', a: 'No. This version is single player against the computer only.' },
    { q: 'What is saved between visits?', a: 'Your wins and losses against the computer, the difficulty, and the current match score. Reloading resumes the match from that score with a fresh serve.' },
  ],
  controls: [
    ['Move paddle', ['Mouse', 'Touch'], 'slide up and down on the table'],
    ['Move paddle', ['↑', '↓'], 'or W and S'],
    ['New match', ['Buttons'], 'difficulty and New match sit in the HUD'],
  ],
  meta: { players: '1 player', time: '3–6 min', offline: true },
  stageMax: '600px',
  js: 'games/table-tennis.js',
  css: 'games/table-tennis.css',
};
