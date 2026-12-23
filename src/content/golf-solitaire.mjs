export default {
  slug: 'golf-solitaire',
  status: 'live',
  category: 'board',
  order: 15,
  name: 'Golf Solitaire',
  tagline: 'Five columns, one waste pile, cards one rank apart.',
  blurb: 'Clear five columns by playing a card one rank above or below the waste. K wraps to A, one redeal per deal.',
  intro:
    'Golf Solitaire deals 35 cards into five columns of seven, with 17 left in the stock. Only the exposed card at the foot of each column can be played, and it must be one rank higher or lower than the waste pile, whatever its suit. Kings and Aces wrap, so a King can go on an Ace and an Ace on a King. Clear all 35 cards to win the deal.',
  howTo: [
    'Play the exposed card at the foot of any column when its rank is one higher or lower than the top of the waste pile. Suits do not matter, and the waste pile is never taken back.',
    'Kings and Aces wrap, so an Ace can be played on a King and a King on an Ace. When no column card fits, press the stock or Draw to turn the next stock card onto the waste. Drawing is allowed at any time.',
    'Clear all 35 column cards to win the deal. If the stock runs out and no column card fits, the deal ends. Score +2 for each cleared card, -2 for each card left in the columns, and +10 for clearing all 35.',
    'Pick 7 deals for a seven-deal run or Endless to keep dealing. You get 1 redeal per deal, which restarts the same shuffle from the start and discards that attempt. Undo takes back a move, up to 3 times per deal.',
    'Example: the waste shows 5♥, so you may play 4♠ or 6♦ from the foot of a column. If you play 4♠, the next card played must be a 3 or a 5.',
  ],
  tips: [
    'Look at the card underneath before you play. Uncovering a useful rank matters more than clearing a card you could take later.',
    'Draw early when neither rank next to the waste is available. The next stock card often opens a new chain.',
    'Save your redeal for a deal that stalls with few cards left, not one that stalls after a handful of moves.',
  ],
  faq: [
    {
      q: 'How many deals and redeals are there?',
      a: 'A run is 7 deals in 7-deal mode, or as many as you like in Endless mode. Each deal allows 1 redeal, which restarts the same shuffle from the beginning and discards the abandoned attempt. There are no other redeals.',
    },
    {
      q: 'How is the score worked out?',
      a: '+2 for each column card you clear, -2 for each card still in the columns when the deal ends, and a +10 bonus for clearing all 35, so a cleared deal scores 80. The best deal score and the best seven-deal run total are saved in this browser.',
    },
    {
      q: 'Can I undo, and does a reload keep my game?',
      a: 'Undo takes back your last play or draw, up to 3 times per deal, and the count resets on a new deal or a redeal. The current deal, undo history, undo count and score are saved, so a reload restores the table as it was.',
    },
    {
      q: 'Does the suit of a card matter?',
      a: 'No. Only the rank counts and every suit plays the same. The suit symbols are printed on each card to make the ranks easy to read.',
    },
  ],
  controls: [
    ['Play a column card', ['1', '–', '5'], 'or click / tap the exposed card'],
    ['Draw from the stock', ['D', 'Space'], 'or click the stock pile'],
    ['Undo', ['U'], 'up to 3 times per deal'],
    ['Redeal', ['R'], '1 per deal, restarts the same shuffle'],
  ],
  meta: { players: '1 player', time: '4–8 min', offline: true },
  stageMax: '440px',
  js: 'games/golf-solitaire.js',
  css: 'games/golf-solitaire.css',
};
