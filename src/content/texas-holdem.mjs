export default {
  slug: 'texas-holdem', status: 'live', category: 'board', order: 16, name: 'Texas Hold’em',
  tagline: 'Heads-up poker against the house AI.',
  blurb: 'Heads-up No-Limit-style Hold’em: blinds, four betting rounds and a showdown. Read the board, pick your spots and take the AI’s chips.',
  intro: 'Texas Hold’em is the world’s most played poker game, boiled down to a heads-up duel against the computer. You both start with 1,000 chips, post blinds, get two private cards and share five community cards dealt in three stages. Bet, call, raise or fold through each round, then show the best five-card hand at showdown. Take every chip to win the match.',
  howTo: [
    'Each hand starts with blinds. You and the AI get two hole cards, then the flop (three cards), turn (one) and river (one) are dealt to the board.',
    'Choose Fold, Check / Call or Raise when it is your turn. A Raise adds 20 chips on top of any call.',
    'After the river, the best five-card hand from your two cards plus the board wins the pot. A tie splits it.',
    'Win the hand to take the pot. Lose all your chips and the match is over; take all of the AI’s chips to win.',
    'Example: with A♠ K♠ in hand and Q♠ J♠ 10♠ on the board, your best hand is a royal flush, which beats a pair or two pair.',
  ],
  tips: ['With two cards, pairs and high cards in the same suit are worth continuing with; junk hands are fine to fold to a raise.', 'Look at what the board makes possible. Three cards of one suit or three in a row can turn a weak hand into a draw.', 'Small raises can buy the pot when the board looks scary, but do not bloat the pot with a marginal hand.'],
  faq: [{ q: 'Is this real No-Limit Hold’em?', a: 'It is heads-up Hold’em with fixed 10/20 blinds and a single 20-chip raise size, so it plays quickly in a browser. Betting is capped at four raises per street.' }, { q: 'How does the AI play?', a: 'The computer weighs its hand category and the board, checks or calls with medium hands and raises with strong ones, and folds when the price is too high.' }, { q: 'Is my chip stack saved?', a: 'Yes. Both stacks, the current hand and all progress are saved in this browser and restored after a reload.' }],
  controls: [['Fold / Check / Call', ['Fold', 'Check'], 'buttons on your turn'], ['Raise', ['Raise'], 'adds 20 chips on top of the call'], ['Next hand', ['Next hand'], 'deals the next hand after a showdown or fold']],
  meta: { players: '1 player vs AI', time: '5–15 min', offline: true }, stageMax: '480px', js: 'games/texas-holdem.js', css: 'games/texas-holdem.css',
};
