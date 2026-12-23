export default {
  slug: 'go-9x9',
  status: 'live',
  category: 'strategy',
  order: 2,
  name: 'Go 9x9',
  tagline: 'Surround more than you lose on a small Go board.',
  blurb: 'Play Black against a simple computer on a 9x9 Go board with captures, ko and area scoring.',
  intro:
    'Go 9x9 is the classic surrounding game shrunk to an 81-point board. You play Black against a simple computer opponent and take turns placing stones on empty intersections. Surround a group to capture it, obey the ko rule, and pass only when you are ready to score. Area scoring counts stones on the board plus surrounded empty points, with 7.5 komi for White.',
  howTo: [
    'You play Black and move first. Tap an empty intersection, or move the cursor with the arrow keys and press Enter, to place a stone.',
    'A connected group of stones is captured and removed when the opponent fills its last empty neighbouring point. You cannot play a stone that would have no liberties unless the move captures first.',
    'The ko rule forbids a move that would recreate the board position from just before your opponent moved. Play elsewhere first.',
    'Press Pass or P to pass. The computer always passes back, so the game ends and area scoring decides: your stones plus the empty points only you surround, against White stones, White territory and 7.5 komi.',
    'Example: a White stone on the edge with one liberty left is captured when Black fills that liberty. If Black then has a single stone with one liberty and White could take it straight back, the ko rule makes White wait one move.',
  ],
  tips: [
    'Corners first, then sides, then the centre. A stone near the edge surrounds territory with fewer moves.',
    'Count liberties. A group with one liberty left is in atari and can be captured on the next move.',
    'Passing ends the game at once because the computer passes back. Fill or defend anything you still want before you pass.',
  ],
  faq: [
    { q: 'Which rules does the computer follow?', a: 'Simple ko, no suicide, captures and Chinese-style area scoring with 7.5 komi for White. There are no handicaps, no superko and no resign button.' },
    { q: 'How strong is the computer?', a: 'It is a casual opponent. It scores each legal move on captures, saving its own groups in atari, putting yours in atari, liberties and influence near existing stones, and it never fills its own eyes.' },
    { q: 'What happens when I pass?', a: 'The computer passes straight back, so a pass always ends the game and triggers scoring. Passing is the only way to finish, so only pass when the board is settled.' },
    { q: 'Can I undo a move?', a: 'Yes, up to 3 times per game. Undo takes back your last move and the computer reply together, and the count resets on a new game. Reloading restores the board, the undo count and any pending computer move.' },
  ],
  controls: [
    ['Place a stone', ['Arrows', 'Enter'], 'or tap an intersection'],
    ['Pass', ['P'], 'the computer passes back and the game is scored'],
    ['Undo', ['U'], 'up to 3 per game'],
    ['New game', ['N'], 'or use the New game button'],
  ],
  meta: { players: '1 player', time: '5–15 min', offline: true },
  stageMax: '420px',
  js: 'games/go-9x9.js',
  css: 'games/go-9x9.css',
};
