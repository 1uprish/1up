export default {
  slug: 'gomoku', status: 'live', category: 'board', order: 13, name: 'Gomoku',
  tagline: 'Five in a row on a 15×15 board.',
  blurb: 'The classic five-in-a-row game. Place stones on the grid and be the first to line up five, against the computer or a friend.',
  intro: 'Gomoku is one of the oldest board games in the world: players take turns placing a stone on an empty intersection of a 15-by-15 grid, and the first to get five of their own stones in a row (across, down or diagonally) wins. Play Black against the computer at three levels, or pass the board between two players. Stones never move once placed.',
  howTo: [
    'Tap or click an empty intersection to place your stone, or Tab to the board and use the arrow keys to move the cursor and Enter to place. Black moves first.',
    'Line up five or more of your own stones in a row (horizontally, vertically or diagonally) to win.',
    'Choose Computer or 2 Players, and pick Easy, Medium or Hard for the computer.',
    'Undo takes back your last move (and the computer’s reply), up to 3 times per game. New game clears the board and resets the undo count.',
    'Example: five Black stones on five touching intersections in a diagonal line win the game, as long as the row is not broken by an empty intersection.',
  ],
  tips: ['Build in more than one direction. A line that can grow two ways is much harder to block.', 'Watch for the computer making three in a row with both ends open. Block one end before it becomes four.', 'The centre of the board is the most valuable ground. Start near the middle and expand outwards.'],
  faq: [{ q: 'What is the difference between the levels?', a: 'Easy picks a random nearby move. Medium and Hard both score attack and defence, but Hard gives your threats more defensive weight, so it blocks open threes and fours more reliably.' }, { q: 'Does an overline (six or more) count as a win?', a: 'Yes. Any unbroken run of five or more stones wins, which is the standard freestyle Gomoku rule.' }, { q: 'Is my game saved?', a: 'Yes. The board, whose turn it is and the score are saved in this browser and restored after a reload.' }],
  controls: [['Place a stone', ['Click', 'Tap'], 'on any empty intersection'], ['Move cursor', ['←', '↑', '↓', '→'], 'then Enter or Space places a stone'], ['Undo', ['U'], 'takes back your last move and the reply, 3 per game'], ['New game', ['N'], 'or the New game button']],
  meta: { players: '1–2 players', time: '3–15 min', offline: true }, stageMax: '288px', js: 'games/gomoku.js', css: 'games/gomoku.css',
};
