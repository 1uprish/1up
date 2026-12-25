// Content fragment for Pyramid Solitaire. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'pyramid',
  status: 'live',
  category: 'board',
  order: 22,
  name: 'Pyramid Solitaire',
  tagline: 'Pair cards to thirteen and take the pyramid apart.',
  blurb: 'Clear a 28-card pyramid by pairing exposed cards that add to 13. Kings go on their own.',
  intro:
    'Pyramid Solitaire deals 28 cards into seven overlapping rows, from a single card at the top to seven at the base, and keeps 24 in the stock. Remove exposed pairs whose ranks add to 13 (Ace with Queen down to Six with Seven), and send exposed Kings off alone. Clear all 28 pyramid cards to win; the cards in the stock and waste are only there to help.',
  howTo: [
    'Click an exposed pyramid card, then a second exposed card that makes 13 with it: Ace + Queen, 2 + Jack, 3 + 10, 4 + 9, 5 + 8 or 6 + 7. Suits do not matter. Click the same card again to deselect it.',
    'A pyramid card is exposed when both cards directly below it are gone. Only the bottom row of seven starts exposed; the top card is exposed last.',
    'Kings count as 13, so click any exposed King to remove it on its own. An exposed King on top of the waste pile can be removed the same way.',
    'Click the stock to turn the next card face up onto the waste. The waste top is available too: select it, then click an exposed pyramid card that makes 13, or select the pyramid card first. Removing the waste top turns up the card beneath it.',
    'When the stock runs out you get two redeals: click the stock to turn the waste back into a stock. Win by clearing all 28 pyramid cards. If the stock is empty, no redeal is possible and no pair or King is left, the deal is lost.',
    'Example: an exposed 6 and an exposed 7 add to 13, so click one and then the other to remove both. An exposed King goes off on its own.',
  ],
  tips: [
    'Clear pyramid cards before spending the waste top. Two pyramid cards can uncover up to four new cards, while a pyramid-and-waste pair only uncovers two.',
    'Kings are free moves: take an exposed King as soon as you see it, and take one off the waste top to get at the card underneath.',
    'Watch what a pair uncovers. If a 3 sits under a 6 and a 7, pairing the 6 with the 7 exposes the 3, which only needs a 10 to clear.',
  ],
  faq: [
    {
      q: 'Which cards add up to 13?',
      a: 'Ace (1) pairs with Queen (12), 2 with Jack (11), 3 with 10, 4 with 9, 5 with 8 and 6 with 7. A King counts as 13 and is removed on its own. Suits never matter.',
    },
    {
      q: 'How many redeals are there, and does the waste stack up?',
      a: 'Two redeals, for three passes through the 24-card stock. When the stock is empty, click it to turn the waste back into a stock in the same order. Only the top waste card is available; when it is removed, the card beneath it becomes the new waste top.',
    },
    {
      q: 'How is the score worked out?',
      a: 'One point for each pyramid card you clear, so 28 for a cleared pyramid, plus a par bonus of 50, 35 or 20 for finishing on the first, second or third pass. Best score, best time, games played and games won are saved in this browser.',
    },
    {
      q: 'Is this Draw 1 or Draw 3? Can I undo?',
      a: 'Draw 1: the stock turns one card at a time, which is the standard game. Undo steps back up to 3 moves per deal, even after a lost deal, and the current deal, timer, undo count and stats survive a reload.',
    },
  ],
  controls: [
    ['Select or remove a card', ['Click'], 'click an exposed pyramid card or the waste top; Kings go on their own'],
    ['Turn or recycle the stock', ['Space'], 'also works by clicking the stock'],
    ['Clear the selection', ['Esc'], 'or click the selected card again'],
    ['Hint, undo, new deal', ['H', 'U', 'N'], 'hints and undos are each limited to 3 per deal; or use the buttons above the table'],
  ],
  meta: { players: '1 player', time: '3–8 min', offline: true },
  stageMax: '540px',
  js: 'games/pyramid.js',
  css: 'games/pyramid.css',
};
