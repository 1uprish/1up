// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'checkers',
  status: 'live',
  category: 'board',
  order: 5,
  name: 'Checkers',
  tagline: 'Jump, crown and clear the board.',
  blurb: 'English draughts on the shaded squares: compulsory jumps, chain captures and kings.',
  intro:
    'Checkers is English draughts: twelve pieces each on the shaded squares, a diagonal step forward, and jumps that are always compulsory. Capture every enemy piece, or leave your opponent with no legal move, to win. Play a friend on the same screen or take on the computer at three strengths, from a careless shuffle to a six-ply search.',
  howTo: [
    'Red moves first from the bottom three rows. A man steps one square diagonally forward onto a shaded square; a king steps and jumps in all four diagonal directions.',
    'If any of your pieces can jump an enemy, you must jump. When several jumps are offered, pick any one. Men here may jump forwards or backwards.',
    'If the jumping piece can capture again, it must keep going with the same piece until no jumps remain. Reach the back row and it is crowned a king, and the turn ends there.',
    'Win by capturing every enemy piece or leaving your opponent with no legal move. The game is drawn on threefold repetition or after 40 moves each with no capture and no man move.',
    'Pick vs Computer (Easy, Medium or Hard) or 2 Players. Undo takes back the last full turn, up to 3 times per game; New game resets the board and the undo count and keeps the scoreboard.',
    'Example: if an enemy piece sits diagonally in front of your piece with an empty square behind it, jump over the enemy piece to that empty square and remove it from the board.',
  ],
  tips: [
    'Back-row pieces are hard to attack, but they cannot win the game. Push them forward once the centre is safe.',
    'Kings can change direction mid-jump. Trade men for kings, and never leave a piece undefended next to an enemy king.',
    'When you must capture, count the trades first. Losing three men to take two is how most games slip away.',
  ],
  faq: [
    {
      q: 'Do men capture backwards in this version?',
      a: 'Yes. Here a man may jump an adjacent enemy in any diagonal direction, forward or backward, while still stepping only forward on ordinary moves. Tournament English draughts limits men to forward jumps; this is a deliberate house rule.',
    },
    {
      q: 'What happens if my last jump lands on the back row?',
      a: 'Your man is crowned a king and the turn ends at once, even if the new king could jump again. It can carry on from that square on your next turn.',
    },
    {
      q: 'When is the game a draw?',
      a: 'When the same position with the same player to move appears for a third time, or when 40 moves by each side pass with no capture and no man moving forward. Both draws are applied automatically.',
    },
    {
      q: 'How strong is the computer on Hard?',
      a: 'Hard searches six plies ahead with alpha-beta pruning and weighs material, kings, advancement and back-row defence. Medium searches three plies; Easy often plays a random legal move.',
    },
  ],
  controls: [
    ['Move a piece', ['Click', 'Enter'], 'select a piece, then a highlighted square'],
    ['Move around the board', ['←', '↑', '→', '↓'], 'between shaded squares; Enter selects and moves'],
    ['Undo last turn', ['U'], 'takes back your last move and the computer reply, 3 per game'],
    ['New game', ['New game'], 'button above the board'],
  ],
  meta: { players: '1–2 players', time: '5–15 min', offline: true },
  stageMax: '440px',
  js: 'games/checkers.js',
  css: 'games/checkers.css',
};
