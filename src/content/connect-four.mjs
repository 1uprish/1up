// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'connect-four',
  status: 'live',
  category: 'board',
  order: 21,
  name: 'Connect Four',
  tagline: 'Four in a row, one drop at a time.',
  blurb: 'Drop discs into a seven-by-six grid and be the first to line up four in any direction.',
  intro:
    'Connect Four is the drop-and-stack classic: two players take turns dropping discs into a seven-column, six-row grid, and gravity does the rest. Line up four of your colour in a row, column or diagonal to win. Play a friend on the same screen or take on the computer at three strengths. On Hard it searches six moves ahead and punishes any open line.',
  howTo: [
    'Pick vs Computer or 2 Players. Against the computer you are Red and drop first; in two-player mode Red also goes first.',
    'Choose one of the seven columns. Your disc falls to the lowest empty slot. Press 1–7 on the keyboard, or Tab to a column and press Enter.',
    'Take turns until one colour has four discs in a row: across, down or diagonally. If the grid fills with no four, the round is a draw.',
    'Against the computer, choose Easy, Medium or Hard before the round. New round clears the grid and keeps the scoreboard; Reset scores clears the tally.',
    'Example: dropping four Red discs into the same column, one per turn, stacks them vertically and wins.',
  ],
  tips: [
    'The centre column feeds the most lines. Owning it is worth more than grabbing an edge.',
    'Watch for double threats: two different winning squares at once. Only one of them can be blocked.',
    'A disc with an empty slot below it can never join a line, so build every plan from the bottom up.',
  ],
  faq: [
    {
      q: 'How strong is the Hard computer?',
      a: 'Hard runs an alpha-beta search six moves deep and scores positions by threats and centre control. It takes any win and blocks any open three, so you have to beat it with a trap rather than a slip.',
    },
    {
      q: 'Can discs float or be taken back?',
      a: 'No. Each disc drops to the lowest empty slot in its column and stays there for the rest of the round. Only standard drop play is included, not the PopOut or Pop 10 variants.',
    },
    {
      q: 'What happens if the grid fills up?',
      a: 'If all 42 slots are full and neither colour has four in a row, the round is a draw. It adds one to Draws in both modes.',
    },
    {
      q: 'Is a round saved if I reload the page?',
      a: 'Yes. The grid, whose turn it is, the mode, the level and the scoreboard are saved in this browser, so a reload picks up where you stopped.',
    },
  ],
  controls: [
    ['Drop a disc', ['1', '2', '3', '4', '5', '6', '7'], 'columns left to right; or click / tap a column'],
    ['Move between columns', ['←', '→'], 'then press Enter to drop in the focused column'],
    ['Start a new round', ['New round'], 'button above the board; scores are kept'],
  ],
  meta: { players: '1–2 players', time: '2–5 min', offline: true },
  stageMax: '456px',
  js: 'games/connect-four.js',
  css: 'games/connect-four.css',
};
