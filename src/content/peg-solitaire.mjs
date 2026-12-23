export default {
  slug: 'peg-solitaire',
  status: 'live',
  category: 'puzzle',
  order: 15,
  name: 'Peg Solitaire',
  tagline: 'Jump pegs on the cross board until one is left.',
  blurb: 'Jump pegs over each other on the 33-hole cross board and finish with a single peg left.',
  intro:
    'Peg Solitaire is the classic one-player board puzzle. The English cross board has 33 holes, and a game starts with every hole filled except the centre. Each jump hops one peg over an adjacent peg into the empty hole beyond and removes the peg that was jumped. Clear the board down to a single peg to win, with 3 undos per game and your best result saved in this browser.',
  howTo: [
    'Tap or click a peg to select it. Every hole it can jump to is marked with a ring.',
    'Tap a marked hole to jump: the peg hops over its neighbour into the empty hole, and the jumped peg is removed.',
    'Keep jumping until one peg is left to win. If no jumps remain first, the game ends and you can undo the last jump or start again.',
    'Press Undo (or U) up to 3 times per game, or New game to reset the cross. The undo count resets on a new game.',
    'Example: with pegs at row 4, columns 2 and 3 and an empty centre at column 4, select the peg at column 2 and jump it to column 4. The peg at column 3 is removed.',
  ],
  tips: [
    'Work from the outside in. Pegs in the tips of the arms have the fewest jumps, so clear the arms before the centre fills up.',
    'A peg stranded alone in an arm usually ends the game. Plan the last jumps of each arm before you make them.',
    'Any single peg wins here, but finishing with the last peg in the centre is the classic target if you want a harder goal.',
  ],
  faq: [
    {
      q: 'Which board do I play on?',
      a: 'The English 33-hole cross: a 7 by 7 grid with the four 2 by 2 corners removed. Every game starts with pegs in every hole except the centre.',
    },
    {
      q: 'Can I undo a jump?',
      a: 'Yes, up to 3 times per game. Undo puts the jumped peg back and returns the jumping peg. The count resets when you start a new game, and reloading keeps your board, history and remaining undos.',
    },
    {
      q: 'What does Best left mean?',
      a: 'It is the fewest pegs you have finished a game with in this browser. A solved game finishes with 1, which is the lowest possible.',
    },
    {
      q: 'Does the last peg have to be in the centre?',
      a: 'No. The game is won as soon as only one peg remains, wherever it sits. A centre finish from the standard start is possible too, but it is left as an extra challenge.',
    },
  ],
  controls: [
    ['Move the cursor', ['←', '↑', '→', '↓'], 'moves between holes when no peg is selected'],
    ['Select, then jump', ['Enter', 'Space'], 'selects the cursor peg; an arrow key then jumps it, or click / tap a peg then a marked hole'],
    ['Undo a jump', ['U'], 'up to 3 per game'],
    ['New game', ['N'], 'resets the board and the undo count'],
  ],
  meta: { players: '1 player', time: '3–10 min', offline: true },
  stageMax: '360px',
  js: 'games/peg-solitaire.js',
  css: 'games/peg-solitaire.css',
};
