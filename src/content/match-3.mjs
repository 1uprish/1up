export default {
  slug: 'match-3', status: 'live', category: 'arcade', order: 3, name: 'Match-3',
  tagline: 'Swap, match three, chain a cascade.',
  blurb: 'Swap neighbouring gems to line up three or more. Every cascade multiplies your score before the moves run out.',
  intro: 'Match-3 is the swap-and-clear puzzler at its purest. Trade two neighbouring gems to line up three or more of the same kind. Matched gems vanish, new ones drop in from above, and any chain reaction scores again with a multiplier. You get 30 moves to chase the highest score you can.',
  howTo: [
    'Tap or click a gem, then tap an adjacent gem to swap them. On a keyboard, use the arrow keys and Space.',
    'A swap only sticks if it makes a line of three or more matching gems, across or down.',
    'Cleared gems fall away and new ones drop in. Chains that clear again in the same move multiply your score.',
    'Keep going until the 30 moves run out, then try to beat your best score.',
    'Example: with three red gems in a row and a red gem above the middle one, swap that red gem into the row to clear all four.',
  ],
  tips: ['Look at the bottom of the board first. Matches low down cause bigger cascades when new gems drop in.', 'Set up a four or five gem line for a big clear rather than taking the first match you see.', 'Before spending a move, check whether it opens a match for the other side of the board.'],
  faq: [{ q: 'What happens if there are no moves left?', a: 'The board reshuffles automatically whenever no valid swap exists, so you never get stuck.' }, { q: 'How is the score calculated?', a: 'Each cleared gem is worth 10 points, multiplied by the cascade number within that move. A chain of three separate clears scores 10, then 20, then 30 per gem.' }, { q: 'Is the best score saved?', a: 'Yes. Your best score is stored in this browser, and a run in progress is restored if you reload.' }],
  controls: [['Select / swap', ['Click', 'Tap'], 'or arrow keys and Space / Enter'], ['New game', ['N'], 'or the New game button']],
  meta: { players: '1 player', time: '3–10 min', offline: true }, stageMax: '352px', js: 'games/match-3.js', css: 'games/match-3.css',
};
