// Content fragment for Video Poker. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'video-poker',
  status: 'live',
  category: 'board',
  order: 26,
  name: 'Video Poker',
  tagline: 'Jacks or Better draw poker with a hold-and-draw twist.',
  blurb: 'Full-pay 9/6 Jacks or Better: hold, draw once, and get paid from a pair of jacks up to a 4,000-credit royal.',
  intro:
    'Video Poker is Jacks or Better draw poker played against a paytable instead of an opponent. You get five cards, choose which to hold and replace the rest with one draw. This is the full-pay 9/6 table: a pair of jacks or better returns your bet, and a royal flush pays 4,000 credits on the five-credit max bet. Credits are play money.',
  howTo: [
    'Choose a bet of 1 to 5 credits with Bet One, or press Bet Max to bet the maximum and deal at once. Each deal costs the bet from your credits.',
    'Five cards come from a freshly shuffled 52-card deck. Click a card or its Hold label (or press 1 to 5) to keep it.',
    'Press Draw (or Enter). Every card you did not hold is replaced once, from the same deck.',
    'Winning hands pay the highlighted column of the paytable, and the payout includes your bet. A five-credit royal pays 4,000 credits.',
    'Example: if you are dealt four hearts, hold those four cards, discard the fifth, and press Draw to try for a flush.',
  ],
  tips: [
    'Hold any pair of jacks or better and never add a kicker: the pair alone gives you three cards to improve.',
    'At the five-credit bet, four cards to a royal flush is worth more than a pat flush, straight or full house.',
    'Bet five credits when you can. The royal pays 800 per credit only at five credits instead of 250, which is worth about 1.5 points of return.',
  ],
  faq: [
    {
      q: 'What paytable does this use?',
      a: 'The full-pay 9/6 Jacks or Better table: a full house pays 9 per credit and a flush 6. The highlighted column shows the total payout for your current bet, stake included, so a pair of jacks on a 5-credit bet pays 5 credits.',
    },
    {
      q: 'How does the royal flush bonus work?',
      a: 'A royal flush pays 250 credits per credit bet at 1 to 4 credits. At the 5-credit max bet it pays 800 per credit, or 4,000 credits in total. Every other hand pays the same per credit at any bet size.',
    },
    {
      q: 'Are aces high or low in straights?',
      a: 'Both. A-2-3-4-5 is a straight, and a straight flush if the cards share a suit, while 10-J-Q-K-A is the royal flush. There are no wild cards, and a pair of tens or lower pays nothing.',
    },
    {
      q: 'Is this real money, and what does Reset do?',
      a: 'No. Credits are play money saved in this browser. You start with 200 credits, and Reset restores 200 credits, returns the bet to 1 and clears your session stats.',
    },
  ],
  controls: [
    ['Hold or release a card', ['1', '2', '3', '4', '5'], 'or click a card or its Hold label'],
    ['Deal or draw', ['Enter'], 'always deals or draws, even when a card is focused'],
    ['Bet One, Bet Max, Deal and Reset', ['click'], 'Bet Max bets the maximum and deals at once'],
  ],
  meta: { players: '1 player', time: '2–10 min', offline: true },
  stageMax: '680px',
  js: 'games/video-poker.js',
  css: 'games/video-poker.css',
};
