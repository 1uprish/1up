// Content fragment for Blackjack. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'blackjack',
  status: 'live',
  category: 'board',
  order: 25,
  name: 'Blackjack',
  tagline: 'Beat the dealer to 21 without going bust.',
  blurb: 'Six-deck blackjack with a 3:2 natural, double after split and a dealer who stands on all 17s.',
  intro:
    'Blackjack is the card game of getting closer to 21 than the dealer without going over. You start with 1,000 practice credits, bet with chips, then hit, stand, double or split against a dealer who stands on every 17. Blackjacks pay 3:2, and the shoe is six decks shuffled by a seeded random-number generator.',
  howTo: [
    'Pick chips (10, 25, 50 or 100) to build a bet, then press Deal. Chips stop at your bankroll, and Clear empties the bet.',
    'Hit to take another card, Stand to keep your total, Double to double your bet for exactly one more card, or Split a pair into two hands.',
    'The dealer reveals the hole card and hits until reaching 17 or more. The dealer stands on all 17s, including soft 17.',
    'Closer to 21 wins even money, a natural blackjack pays 3:2, equal totals push and a bust loses at once.',
    'Example: you are dealt a 10 and a 6 for a total of 16. Hitting a 5 makes 21; hitting a 7 makes 23 and busts, so you lose at once.',
  ],
  tips: [
    'Assume the dealer has a ten in the hole. Hard 12 to 16 is a stand only against a dealer 2 to 6; otherwise hit.',
    'Always split aces and eights. Never split tens or fives.',
    'Double on 11 against every dealer up card, and on 10 against everything except a ten or an ace.',
  ],
  faq: [
    {
      q: 'What are the table rules here?',
      a: 'Six decks, blackjack pays 3:2, and the dealer stands on all 17s. You can double on any first two cards, including after a split, and split any pair of equal value once, so two hands at most. The shoe reshuffles when fewer than 78 of its 312 cards remain.',
    },
    {
      q: 'Can I resplit or double after splitting aces?',
      a: 'No. There is no resplitting. Split aces receive one card each and cannot be hit or doubled, and a 21 made on a split hand counts as 21, not blackjack, so it pays even money.',
    },
    {
      q: 'Is there insurance or surrender?',
      a: 'Neither is offered. When the dealer shows an ace or a ten, the hole card is checked for blackjack before you act, so a double or split can never run into a hidden natural. If you also have blackjack, it is a push.',
    },
    {
      q: 'Is the bankroll real money?',
      a: 'No. It is play money: you start with 1,000 credits saved in this browser, and Reset restores 1,000 credits and clears your session stats. Chips add to your bet up to your bankroll.',
    },
  ],
  controls: [
    ['Deal or start the next hand', ['Enter'], 'when a button is not focused'],
    ['Hit or stand', ['H', 'S'], 'take one card, or keep your total'],
    ['Double or split', ['D', 'P'], 'double is on any first two cards; split needs an equal-value pair'],
    ['Chips, clear and reset', ['click'], 'buttons under the table'],
  ],
  meta: { players: '1 player', time: '2–10 min', offline: true },
  stageMax: '660px',
  js: 'games/blackjack.js',
  css: 'games/blackjack.css',
};
