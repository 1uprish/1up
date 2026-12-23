export default {
  slug: 'snakes-and-ladders',
  status: 'live',
  category: 'strategy',
  order: 4,
  name: 'Snakes & Ladders',
  tagline: 'Climb the ladders, dodge the snakes, land on 100.',
  blurb: 'Race to square 100 on a 10x10 board with 8 ladders, 8 snakes and bots for one to four players.',
  intro:
    'Snakes & Ladders is the classic race to square 100 on a 10 by 10 board with 8 ladders and 8 snakes. Play alone against up to three bots or pass the device around for two to four people. Roll the die, follow the numbered path, climb ladders, slide down snakes and land on 100 exactly to win. Your game in progress and your win count are saved in this browser.',
  howTo: [
    'Choose one to four players and whether the extra seats are bots or people sharing the screen. Player 1 always rolls first and every token starts on square 1.',
    'Press Roll (or the R key) to throw the die. Your token moves that many squares along the numbered path, which runs left to right on the bottom row, right to left on the next row, and so on up to 100.',
    'Land on the foot of a ladder and you climb straight to its top. Land on the head of a snake and you slide down to its tail.',
    'You must land on 100 exactly. A roll that would take you past 100 does not move you and the turn passes on. The first token to reach 100 wins.',
    'Example: from square 26 a roll of 2 lands on 28, and the ladder there carries you up to 84. A roll of 4 then takes you to 88, safely past the snake at 93.',
  ],
  tips: [
    'The ladders at 28 and 80 are the big shortcuts, while the snakes at 87 and 98 guard the finish. Landing on either costs you the most ground.',
    'Near the end you need the exact number. From 97 only a 3 wins, and from 94 only a 6 does.',
    'With several players, watch who is close to a ladder rather than who is furthest along. A single throw from 28 or 80 jumps more than 50 squares and can change the lead.',
  ],
  faq: [
    { q: 'How many players can play?', a: 'One to four. In Bots mode Player 1 is you and every other seat is a bot. In Pass and play mode every seat is human, so the extra seats are either all bots or all people.' },
    { q: 'Do I get another roll for a six?', a: 'No. Every roll of 1 to 6 moves once and passes the turn to the next player.' },
    { q: 'Do I need an exact roll to win?', a: 'Yes. You must land on 100 exactly. A roll that overshoots leaves your token where it is and the turn moves on.' },
    { q: 'Is the board the same every game?', a: 'Yes. Every game uses this one 10 by 10 board with 8 ladders and 8 snakes, so the layout is the same each time. All tokens start on square 1 and there is no rule that you must roll a 1 to enter.' },
  ],
  controls: [
    ['Roll the die', ['R', 'Space'], 'or press the Roll button'],
    ['Change players or mode', ['1', '2', '3', '4'], 'number keys 1 to 4 start a new game with that many players'],
    ['New game', ['New game button'], 'keeps the player count and mode'],
  ],
  meta: { players: '1–4 players', time: '5–15 min', offline: true },
  stageMax: '560px',
  js: 'games/snakes-and-ladders.js',
  css: 'games/snakes-and-ladders.css',
};
