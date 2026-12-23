// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'spades',
  status: 'live',
  category: 'board',
  order: 28,
  name: 'Spades',
  tagline: 'Bid your tricks, break spades and make the contract.',
  blurb: 'Bid your tricks, take them with a partner and mind the bags. First partnership to 500 wins.',
  intro:
    'Spades is the four-player partnership trick-taking game where spades are always trump. You and West bid the tricks you expect, then race North and East to take them. Make your contract to score, count overtricks as bags and call Nil when you think you can dodge every trick. The first partnership to reach the target wins the match.',
  howTo: [
    'Each hand deals thirteen cards to four seats. You and West are partners, against North and East, and spades are always trump.',
    'Bidding starts left of the dealer and runs clockwise once. Bid Nil (0) to promise no tricks, or 1 to 13. Your non-nil bids add up to your team contract.',
    'The player left of the dealer leads first, and nobody may lead a spade until one has been played. Follow suit if you can; otherwise play any card.',
    'The highest spade wins the trick, or the highest card of the suit led if no spade was played. The winner leads next.',
    'Make your contract to score 10 per trick bid plus 1 per overtrick, called a bag. Miss it and you lose 10 per trick bid. Nil pays +100 or costs 100. Bags cost 100 for every ten, and the first team to 500 wins.',
    'Example: if your team bids 4 tricks and wins 5, you score 40 for the contract plus 1 for the bag, 41 total. If you win only 3, you lose 40.',
  ],
  tips: [
    'Count your sure winners before you bid: the ace and king of spades, side-suit aces and kings with length, and voids you can ruff.',
    'Bags are not free. Ten overtricks cost 100 points, so once the contract is safe, stop chasing tricks and duck.',
    'When your partner bids Nil, win the trick cheaply whenever you can and lead your high cards so they can throw off losers.',
    'As the Nil bidder, play the highest card that still loses the trick. Only win when every legal card you hold would take it.',
  ],
  faq: [
    {
      q: 'How is Nil scored?',
      a: 'Nil is settled on its own: +100 if the bidder takes no tricks, or −100 if they take one or more. Your partner’s bid is scored separately as the team contract. Tricks taken by a failed Nil bidder never help that contract; each one scores 1 point and counts as a bag instead. If both partners bid Nil, each is scored on its own.',
    },
    {
      q: 'How do bags and the bag penalty work?',
      a: 'Every trick above your contract is a bag: it is worth 1 point straight away and adds 1 to your bag count. Each time your team’s bags reach 10, 100 points come off your score and 10 bags are dropped, so any extra bags carry over.',
    },
    {
      q: 'Is Blind Nil or a misdeal rule included?',
      a: 'No. Blind Nil, the pre-look bid worth ±200 with a two-card exchange, is not included, and there is no misdeal or reshuffle: every deal is played as dealt. Both partners may still bid ordinary Nil, scored separately as above.',
    },
    {
      q: 'What happens if both teams pass the target?',
      a: 'The higher score wins the match. If the scores are level at or above the target, another hand is played until one team leads at the end of a hand. There is no −200 forfeit, so a team can always climb back from a bad start.',
    },
    {
      q: 'Can I change the target or take a break?',
      a: 'Yes. Pick 200, 300 or 500 on the bidding bar; the default is 500 and the higher score wins if both teams pass it on the same hand. Every deal, bid, card and score is saved in this browser, so a reload picks the match up exactly where you left it.',
    },
  ],
  controls: [
    ['Pick a bid', ['←', '→', '0–9', 'Enter'], 'arrows move through Nil and 1–13, digits jump straight to a bid, Enter confirms; or click a bid button'],
    ['Play a card', ['←', '→', 'Enter'], 'arrows move between your legal cards and Enter plays the focused one; tap or click works too'],
    ['New match', ['N'], 'or press the New match button in the HUD at any time'],
    ['Next hand', ['Enter'], 'after a hand is scored, Enter presses Next hand on the summary'],
  ],
  meta: { players: '1 player vs 3 AI', time: '15–25 min', offline: true },
  stageMax: '720px',
  js: 'games/spades.js',
  css: 'games/spades.css',
};
