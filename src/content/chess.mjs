// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'chess',
  status: 'live',
  category: 'board',
  order: 12,
  name: 'Chess',
  tagline: 'The complete game of kings, move by move.',
  blurb: 'Full-rules chess with castling, en passant and every draw, against the computer or a friend.',
  intro:
    'Chess is the two-player classic: sixteen pieces each, White moves first, and the aim is checkmate. This version plays by the complete rulebook, including castling, en passant, under-promotion, the 50-move rule, threefold repetition and insufficient material. Take on the computer as White at three strength levels, or pass the board between two players on the same screen.',
  howTo: [
    'You are White in vs Computer mode and move first. Click a piece to see its legal squares, then click a dot to move or a ring to capture.',
    'Castle by moving your king two squares towards a rook. You cannot castle out of, through or into check, and every square between king and rook must be empty.',
    'A pawn that reaches the last rank must promote. Pick queen, rook, bishop or knight in the dialog; queen is preselected.',
    'En passant is offered for one move only, straight after an enemy pawn advances two squares beside yours.',
    'The game ends on checkmate, stalemate, threefold repetition, 50 moves each without a pawn move or capture, or insufficient material. Undo takes back your last move and the computer reply, up to 3 times per game.',
    'Example: moving a pawn from e2 to e4 on the first move is legal. Moving it to e5 is not, because a pawn moves one square, or two on its first move.',
  ],
  tips: [
    'Open with a centre pawn and a knight, then castle early. A king left in the centre is the quickest way to lose.',
    'Before every capture, count attackers and defenders on the square. A trade is only good if you come out ahead after the recaptures.',
    'Look for checks, captures and threats, for both players, before you play a quiet move.',
    'In the endgame, bring your king towards the action and push passed pawns. Extra material only wins if you use it.',
  ],
  faq: [
    {
      q: 'Can I undo a move?',
      a: 'Yes, up to 3 times per game. Undo takes back your last move together with the computer reply, or just the last move in 2 Players mode. Undoing after a finished game also removes it from your record. The 3 undos reset on a new game.',
    },
    {
      q: 'How strong is the computer?',
      a: 'Easy looks one move ahead and mixes in random choices and the odd blunder. Medium searches two plies with capture extensions and punishes loose pieces. Hard deepens up to four plies within about a second, so it usually spots free material and short mates.',
    },
    {
      q: 'Are castling, en passant and promotion included?',
      a: 'Yes, all three, with the full legality rules: no castling out of, through or into check, en passant only on the immediate reply, and a choice of queen, rook, bishop or knight when a pawn promotes.',
    },
    {
      q: 'Is chess here free and offline?',
      a: 'Yes. There is no account, download or paywall. Load the page once and it keeps working offline, with your game in progress, settings and win-loss record saved in this browser.',
    },
  ],
  controls: [
    ['Select and move', ['Click', 'Enter'], 'click a piece, then a highlighted square; or use the keyboard'],
    ['Move around the board', ['←', '↑', '→', '↓'], 'arrows move the square focus, Enter selects and moves'],
    ['Undo last move', ['U'], 'takes back your move and the computer reply, 3 per game'],
    ['Flip the board', ['F'], 'or use the flip button above the board'],
  ],
  meta: { players: '1–2 players', time: '10–30 min', offline: true },
  stageMax: '808px',
  js: 'games/chess.js',
  css: 'games/chess.css',
};
