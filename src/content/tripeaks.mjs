// Content fragment for TriPeaks Solitaire. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'tripeaks',
  status: 'live',
  category: 'board',
  order: 19,
  name: 'TriPeaks Solitaire',
  tagline: 'Clear three peaks, one rank at a time.',
  blurb: 'Play cards one rank higher or lower than the waste and clear all three peaks before the stock runs dry.',
  intro:
    'TriPeaks lays 28 cards into three overlapping peaks above a 24-card stock. Every face-up card is in play: move it to the waste when its rank is one higher or lower than the card showing there, with Ace and King wrapping around. Clear all 28 peak cards to win. Two redeals make the finish more forgiving than the single pass of the original.',
  howTo: [
    'Play any face-up peak card that is one rank higher or lower than the waste top. Suits do not matter, and Ace and King connect: an Ace plays on a King or a 2, a King on an Ace or a Queen.',
    'If the waste is empty, any face-up peak card can start it. Click the stock (or press Space) at any time to turn the top stock card onto the waste.',
    'A covered card turns face up as soon as both cards overlapping it have been played, so the peaks open from the bottom row of ten upwards.',
    'When the stock runs out you get two redeals: click the stock or the waste to turn the whole waste back into a stock. The waste is empty again, so any face-up card can start it.',
    'Clear all 28 peak cards to win. If the stock is empty, both redeals are gone and no face-up card fits the waste, the deal is lost.',
    'Example: if the waste top is a 7, you can play a 6 or an 8 from the peaks. If the waste is empty, any face-up peak card can start it.',
  ],
  tips: [
    'Chase long chains. Each card in a chain scores one more than the last, so six in a row score 21 points where two chains of three score only 12.',
    'Look at what a card uncovers before you play it. Clearing a middle card can expose two cards underneath at once and keep a chain alive.',
    'Drawing resets your chain, so play every fitting card you can see before you reach for the stock. The peak tips are worth 15, 15 and 30 points when you clear them.',
  ],
  faq: [
    {
      q: 'Can a King go on an Ace, and an Ace on a King?',
      a: 'Yes. The ranks wrap around, so an Ace plays on a King or a 2, and a King plays on a Queen or an Ace. Suits and colours never matter.',
    },
    {
      q: 'How many times can I redeal?',
      a: 'Two redeals per deal, so you can go through the stock up to three times. When the stock is empty, click the stock or the waste: the whole waste becomes the new stock in the same order and the waste is empty again, so any face-up card can start it. The deal starts with 24 stock cards and an empty waste.',
    },
    {
      q: 'How is the score worked out?',
      a: 'Each peak card scores its place in the current chain: 1 for the first card after a draw, then 2, 3 and so on. Drawing from the stock or recycling starts a new chain. Clearing a peak tip adds 15, 15 and 30 points, and clearing all 28 cards adds 50.',
    },
    {
      q: 'Can I undo? Is my deal saved?',
      a: 'Yes. Undo steps back up to 3 moves per deal, even after a lost deal, and the current deal, timer, best score, undo count and games won are saved in this browser. A reload picks up where you left off.',
    },
  ],
  controls: [
    ['Play a peak card', ['Click'], 'tap a face-up card that fits the waste, or Tab to it and press Enter'],
    ['Turn or recycle the stock', ['Space'], 'also works by clicking the stock (or the waste when it can be recycled)'],
    ['Hint, undo, new deal', ['H', 'U', 'N'], 'hints and undos are each limited to 3 per deal; or use the buttons above the table'],
  ],
  meta: { players: '1 player', time: '3–8 min', offline: true },
  stageMax: '640px',
  js: 'games/tripeaks.js',
  css: 'games/tripeaks.css',
};
