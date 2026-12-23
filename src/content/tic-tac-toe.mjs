// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'tic-tac-toe',
  status: 'live',
  category: 'board',
  order: 20,
  name: 'Tic-Tac-Toe',
  tagline: 'X, O, three in a row.',
  blurb: 'Play a friend or take on a computer that never blinks. Three in a row wins it.',
  intro:
    'The oldest waiting-room game there is, played on a three-by-three grid. Two players take turns marking an empty square, and the first to line up three marks (across, down or diagonally) wins. Here you can pass the device between friends or face a computer at three strengths, from careless to unbeatable. It takes a minute to learn.',
  howTo: [
    'Pick vs Computer or 2 Players. Against the computer you are X and always move first; in two-player mode X also goes first.',
    'Choose an empty square to place your mark. On a keyboard, use the arrow keys and press Enter or Space, or press 1–9.',
    'Line up three of your marks in a row, column or diagonal to win. If all nine squares fill with no line, the round is a draw.',
    'Against the computer, choose Easy, Medium or Hard before the round. Wins, draws and losses are tallied for each mode; New round starts the next game.',
    'Example: X in the top-left, centre and bottom-right squares makes a diagonal line and wins the round.',
  ],
  tips: [
    'Take a corner when you can. A corner sits on three lines, an edge on two, and only the centre sits on four.',
    'Watch for forks: two separate lines that each need blocking on the same turn. A fork usually decides the game.',
    'If the other side has two marks in a line with the third square open, block it, unless you can complete your own line first.',
  ],
  faq: [
    {
      q: 'Can I beat the computer on Hard?',
      a: 'No. Hard checks every possible line with a minimax search, so it never loses. The best result against it is a draw; for a win, drop to Easy or Medium.',
    },
    {
      q: 'How do Easy and Medium play?',
      a: 'Easy picks an empty square at random. Medium takes a winning square or blocks yours when it sees one, then picks at random. Hard plays a perfect game.',
    },
    {
      q: 'Does the scoreboard carry over between rounds?',
      a: 'Yes. Wins, draws and losses are kept in this browser and counted separately for vs Computer and 2 Players. Reset scores clears the tally for the current mode.',
    },
    {
      q: 'Is there a winning strategy for tic-tac-toe?',
      a: 'Not against perfect play: with best play from both sides the game is always a draw. Against a person, open in a corner and look for a fork.',
    },
  ],
  controls: [
    ['Place a mark', ['1', '2', '3', '4', '5', '6', '7', '8', '9'], 'number keys count squares left to right, top to bottom'],
    ['Place a mark (focused square)', ['Enter', 'Space'], 'or click / tap any empty square'],
    ['Move between squares', ['←', '↑', '→', '↓'], 'then press Enter to place your mark'],
    ['Start a new round', ['New round'], 'button above the board; scores are kept'],
  ],
  meta: { players: '1–2 players', time: '1–2 min', offline: true },
  stageMax: '440px',
  js: 'games/tic-tac-toe.js',
  css: 'games/tic-tac-toe.css',
};
