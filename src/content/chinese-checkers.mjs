export default {
  slug: 'chinese-checkers',
  status: 'live',
  category: 'strategy',
  order: 5,
  name: 'Chinese Checkers',
  tagline: 'Hop every peg across the star before your rivals do.',
  blurb: 'Race ten pegs across a six-point star. Step, jump and chain jumps against bots or friends.',
  intro:
    'Chinese Checkers is a race across a six-pointed star of 121 holes. Each player starts with ten numbered pegs in one point and tries to fill the opposite point first. Pegs step to a neighbouring hole or jump over another peg into the empty hole beyond, and jumps can be chained in one turn. Play with two, three or six seats against bots or in pass and play.',
  howTo: [
    'Pick 2, 3 or 6 seats and choose Bots (you are Player 1, the rest are bots) or Pass & play (every seat is human). Each player starts with ten numbered pegs in one point of the star.',
    'On your turn tap one of your pegs, or move the cursor to it with the arrow keys and press Enter. Every hole it can reach lights up.',
    'A peg moves one step to an empty neighbouring hole, or jumps over any peg into the empty hole straight beyond it. Tap any lit hole: if it takes several jumps to get there, the peg chains them in one move.',
    'Press New game at any time. The first player to fill all ten holes of the opposite point wins.',
    'Example: from your starting point a peg can hop over a neighbour, land beyond it, then keep hopping while each landing hole is empty. A chain of four jumps moves it eight rows in one turn.',
  ],
  tips: [
    'Build columns and diagonals of pegs across the middle of the star. A jump needs a peg to hop over, so a convoy helps every peg behind it.',
    'The centre is the crossroads. A peg that reaches the middle can chain jumps toward almost any point on the board.',
    'Do not leave a peg alone behind the pack. Every turn spent moving one straggler is a turn nobody else has to spend on theirs.',
  ],
  faq: [
    { q: 'How many players can play?', a: 'Two, three or six. With two players you take the right and left points. With three players opposite points are left empty, and each player still aims for the opposite point of the star. Six players use every point.' },
    { q: 'Can I choose some seats as bots and some as humans?', a: 'No. Bots mode makes every seat after Player 1 a bot, and Pass and play makes every seat human. The bot is a simple greedy player that always takes the move that brings a peg closest to its goal.' },
    { q: 'Can I jump over my own pegs, or the same peg twice?', a: 'You may jump over any peg, yours or an opponent. Pegs are never removed or captured, and only empty holes can be landed on. In a single turn each landing hole is used once, and you can stop at any highlighted hole.' },
    { q: 'Is my game saved if I close the page?', a: 'Yes. The board, whose turn it is and your Player 1 win count are saved after every move. If you reload during a bot turn, the bot finishes that move when the page loads.' },
  ],
  controls: [
    ['Move the cursor', ['←', '↑', '→', '↓'], 'on the focused board, or tap a hole'],
    ['Select a peg / move to a highlighted hole', ['Enter'], 'Enter or Space on the focused board'],
    ['Clear selection', ['Esc'], 'or tap the selected peg again'],
    ['New game', ['New game button'], 'changing seats or mode also starts a new game'],
  ],
  meta: { players: '1–6 players', time: '5–15 min', offline: true },
  stageMax: '430px',
  js: 'games/chinese-checkers.js',
  css: 'games/chinese-checkers.css',
};
