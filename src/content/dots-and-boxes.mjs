// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'dots-and-boxes',
  status: 'live',
  category: 'board',
  order: 24,
  name: 'Dots & Boxes',
  tagline: 'Close a box, keep the turn.',
  blurb: 'Draw lines between dots, claim boxes as you close them and chain extra turns.',
  intro:
    'Dots and Boxes is the pencil-and-paper classic: players take turns drawing one line between two neighbouring dots. Complete the fourth side of a box and you claim it, plus another turn. Claim more boxes than your opponent once every line is drawn. Play a friend or face the computer at three strengths on grids from 3×3 to 7×7 boxes.',
  howTo: [
    'Pick a grid from 3×3 up to 7×7 boxes (4×4 is included so a level draw is possible). Red (X) draws first; players then alternate.',
    'On your turn draw one line between two neighbouring dots, horizontal or vertical. A drawn line stays for the rest of the game.',
    'If your line closes the fourth side of a box, that box becomes yours, marked with your X or O, and you take another turn straight away.',
    'The game ends when every line is drawn. More boxes wins; level scores are a draw. Undo takes back the whole last turn, extra turns and the computer reply included, up to 3 times per game.',
    'Example: if a box already has three lines, drawing its fourth side wins you the box, marks it X or O, and you draw again.',
  ],
  tips: [
    'Avoid drawing the third side of a box unless you have a plan. Every three-sided box is a gift waiting to be taken.',
    'When you have to give boxes away, hand over the shortest chain you can. Two boxes is better than four.',
    'Late in the game, count the chains. A long chain taken at the right moment decides who is forced to open the next one.',
  ],
  faq: [
    {
      q: 'What happens when I complete a box?',
      a: 'You claim it with your mark and colour and you move again immediately. If one line completes two boxes at once, you claim both and still keep the turn.',
    },
    {
      q: 'Do I have to take a box when I can?',
      a: 'No. You may draw any undrawn line on your turn, even if another line would close a box. Closing one never costs your turn, so taking boxes is usually the better move.',
    },
    {
      q: 'How does the Hard computer play?',
      a: 'Hard takes every box on offer, plays a safe line whenever one exists, and when forced to give boxes away it simulates the greedy reply and picks the line that concedes the fewest. It is a solid heuristic rather than a solved endgame, so a well-timed chain still beats it.',
    },
    {
      q: 'Can the game end in a draw?',
      a: 'Yes. The 4×4 grid has 16 boxes, so an 8–8 finish is a draw. The 3×3, 5×5 and 7×7 grids each have an odd number of boxes and always produce a winner.',
    },
  ],
  controls: [
    ['Draw a line', ['Click', 'Enter'], 'tap or click any undrawn edge between two dots'],
    ['Move between lines', ['←', '↑', '→', '↓'], 'while a line has focus, then Enter to draw it'],
    ['Undo last turn', ['U'], 'takes back a whole turn, extra moves included, 3 per game'],
    ['New game', ['New game'], 'button above the board; changing grid starts a new game'],
  ],
  meta: { players: '1–2 players', time: '2–10 min', offline: true },
  stageMax: '440px',
  js: 'games/dots-and-boxes.js',
  css: 'games/dots-and-boxes.css',
};
