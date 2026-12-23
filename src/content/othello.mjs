// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'othello',
  status: 'live',
  category: 'board',
  order: 22,
  name: 'Othello',
  tagline: 'Trap, flip and hold the corners.',
  blurb: "Trap your opponent's discs between two of yours and flip them. Most discs at the end wins.",
  intro:
    'Othello is a game of few rules and deep consequences. Players place discs on an eight-by-eight board; each new disc must trap opposing discs between two of yours, and every trapped disc flips to your colour. Black moves first. When neither side can move, the player with more discs wins. Face the computer at three levels or pass the board between two players.',
  howTo: [
    'Pick vs Computer or 2 Players. You play Black against the computer and move first; in two-player mode Black also starts. Each round opens with four discs in the centre.',
    'Place a disc on an empty square so that one or more of your opponent’s discs are trapped in a straight line between the new disc and one of yours. Every trapped disc flips to your colour.',
    'If you have no legal move, your turn is skipped automatically and the other player moves again. You can never pass on purpose.',
    'The round ends when neither side has a legal move. The player with more discs on the board wins, and 32 each is a draw.',
    'Example: if your disc is at D4 and an opponent’s disc is at E4, placing your disc at F4 traps E4 in between, so E4 flips to your colour.',
  ],
  tips: [
    'Corners can never be flipped. Take one whenever it is offered, and avoid the squares next to an empty corner.',
    'Early on, fewer discs can be better: every disc you expose is one your opponent can flip. Aim for safe edges and corners later.',
    "Count your opponent's replies before you move. Handing over a position with no legal move lets them play twice in a row.",
  ],
  faq: [
    {
      q: 'How strong is the Hard computer?',
      a: 'Hard searches five moves ahead with an evaluation that values corners and edges, and switches to an exact endgame search once ten or fewer squares are empty. Medium looks one move ahead with the same weights; Easy picks at random.',
    },
    {
      q: 'Why did the computer play twice in a row?',
      a: 'Passing is never optional. If the player to move has no legal move, their turn is forfeited and the other player moves again. The status line tells you whenever a pass happens.',
    },
    {
      q: 'What do the dots on the board mean?',
      a: 'They mark the squares where the player to move can legally place a disc. Use the Hints button (or press H) to show or hide them; the setting is remembered in this browser.',
    },
    {
      q: 'Who moves first, and how is the winner decided?',
      a: 'Black always moves first. When neither player can move, every disc on the board counts for its colour; the larger total wins and 32–32 is a draw. A round can end before the board is full.',
    },
  ],
  controls: [
    ['Place a disc', ['Enter', 'Space'], 'on a legal square (marked with a dot), or click / tap it'],
    ['Move between squares', ['←', '↑', '→', '↓'], 'then press Enter to place a disc if the move is legal'],
    ['Show or hide hints', ['H'], 'or use the Hints button above the board'],
    ['Start a new round', ['New round'], 'button above the board; the record is kept'],
  ],
  meta: { players: '1–2 players', time: '5–12 min', offline: true },
  stageMax: '440px',
  js: 'games/othello.js',
  css: 'games/othello.css',
};
