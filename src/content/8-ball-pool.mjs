export default {
  slug: '8-ball-pool',
  status: 'live',
  category: 'sports',
  order: 1,
  name: '8-Ball Pool',
  tagline: 'Rack, aim, pot, and run the table.',
  blurb: 'Rack fifteen balls, pot your group, then sink the 8-ball. Play the computer or a friend.',
  intro:
    '8-Ball Pool is the full rack game on one screen. Break the triangle, claim solids or stripes on the open table, and clear your group before potting the 8-ball. Play against a simple computer opponent or pass and play with a friend. Fouls hand the table over, and every legal pot keeps your turn going.',
  howTo: [
    'Drag away from the cue ball in the direction you want to shoot. The distance sets power up to full. On a keyboard, Left and Right turn the aim, Up and Down change power, and Space shoots.',
    'Break the rack. The table stays open after the break, and the first group potted legally on a later shot becomes yours.',
    'Pot every ball in your group to continue shooting. If you pot nothing, or pot only your opponent\'s balls, the turn passes.',
    'A foul gives the table to your opponent: a scratch, hitting no ball, hitting the wrong group first, or hitting the 8-ball first. After a scratch the cue ball is re-spotted on the head spot.',
    'Example: with solids as your group, hit the 3-ball first, pot it, and you shoot again. Pot the 8-ball after clearing your group to win; pot it early, or scratch on the 8-ball shot, and you lose.',
  ],
  tips: [
    'Plan the next ball before the current pot. A soft shot that leaves the cue ball near your next target is worth more than a hard one.',
    'Thin cuts need more power than straight pots because the cue ball keeps travelling after contact. Full power crosses about one and a half table lengths.',
    'If the 8-ball sits near a pocket while you still have group balls left, avoid it completely. Contacting the 8-ball first is a foul.',
  ],
  faq: [
    { q: 'How does the computer opponent play?', a: 'The computer picks a ball in its group and a pocket, checks that both paths are clear and aims with a small amount of error. It follows the same rules and fouls as you do.' },
    { q: 'Can two people play on one device?', a: 'Yes. Switch the mode buttons to 2 players. Player 1 breaks, the device is passed after each turn, and the HUD and table show whose turn it is and which group each player owns.' },
    { q: 'What happens after a scratch or foul?', a: 'A foul passes the turn to your opponent. A potted cue ball is re-spotted on the head spot, while other fouls leave the cue ball where it stopped, so there is no free ball-in-hand placement in this version.' },
    { q: 'Does the game remember my table?', a: 'Yes. The rack, turn, groups and score are saved in this browser, so reloading resumes the game. Wins and losses against the computer are kept too.' },
  ],
  controls: [
    ['Aim and shoot', ['Drag'], 'drag away from the cue ball and release, or use the keys below'],
    ['Turn aim', ['←', '→'], 'or A and D'],
    ['Set power', ['↑', '↓'], 'or W and S'],
    ['Shoot', ['Space'], 'also Enter; New game in the HUD'],
  ],
  meta: { players: '1–2 players', time: '5–10 min', offline: true },
  stageMax: '600px',
  js: 'games/8-ball-pool.js',
  css: 'games/8-ball-pool.css',
};
