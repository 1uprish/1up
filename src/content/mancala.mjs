export default {
  slug: 'mancala',
  status: 'live',
  category: 'strategy',
  order: 6,
  name: 'Mancala',
  tagline: 'Sow, capture and fill your store before the computer does.',
  blurb: 'Play Kalah on a six-pit mancala board. Sow stones, capture across, earn extra turns and win.',
  intro:
    'Mancala here is Kalah: six pits of four stones each and one store per player. Pick a pit, sow its stones around the board, and land your last stone in your store for another turn. Land it in an empty pit on your side to capture the opposite stones. Finish with more stones than the computer. The board and win count are saved in this browser.',
  howTo: [
    'You play the bottom row and the store on the right, and the computer plays the top row with its store on the left. On your turn tap one of your non-empty pits, or press 1 to 6, to pick up all of its stones.',
    'The stones drop one at a time into the following pits, moving right along your row, into your store, then left along the computer row and into its store, skipping the opponent store. Pit 6 is the one next to your store.',
    'If your last stone lands in your own store you take another turn. If it lands in an empty pit on your side, you capture that stone plus every stone in the opposite pit and move them all to your store.',
    'When one side has no stones left in its six pits after a move, the game ends and the other side takes every stone still on its side. The larger store wins. Undo takes back your move and the reply, up to 3 times per game.',
    'Example: your pit 4 holds 3 stones. They drop into pit 5, into pit 6 and then into your store, so you play again. If your last stone had landed in an empty pit 5 instead, you would capture the stones in the computer pit directly above it.',
  ],
  tips: [
    'Count the stones before you choose. Landing in your store gives another turn and landing in an empty pit can win several stones at once.',
    'Watch the pit opposite each empty pit on your side. A big computer pit directly across from an empty one of yours is a gift waiting to be captured.',
    'Try to keep at least one stone on your side. If your six pits are empty when your move ends, the computer sweeps everything it still has into its own store.',
  ],
  faq: [
    { q: 'Which mancala rules are used?', a: 'Kalah: six pits of four stones per side and one store each. Landing the last stone in your own store gives another turn. Landing it in an empty pit on your side captures that stone and the opposite pit. When one side runs out of stones, the other side takes the rest.' },
    { q: 'How many opponents or difficulty levels are there?', a: 'One computer opponent and no levels. It searches four moves ahead over every legal pit, so it punishes loose play but is not perfect.' },
    { q: 'How does undo work?', a: 'Undo takes back your last move and the computer reply together, so you are back at your turn. You get 3 undos per game and the count resets on a new game. Undo is not available once the game is over.' },
    { q: 'Is my game saved if I close the page?', a: 'Yes. The board, whose turn it is, the undo count and your win count are saved after every move. If the computer was about to move when you left, it finishes that move when the page loads.' },
  ],
  controls: [
    ['Pick a pit', ['1', '–', '6'], 'or tap one of your pits, numbered left to right'],
    ['Undo', ['U'], 'up to 3 per game, takes back your move and the reply'],
    ['New game', ['N'], 'or use the New game button'],
  ],
  meta: { players: '1 player', time: '5–10 min', offline: true },
  stageMax: '480px',
  js: 'games/mancala.js',
  css: 'games/mancala.css',
};
