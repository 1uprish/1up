// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'solitaire',
  status: 'live',
  category: 'board',
  order: 18,
  name: 'Solitaire',
  tagline: 'Klondike, the way it was always dealt.',
  blurb: 'Build all four suits from Ace to King. Draw one card or three, undo up to 3 moves per deal and chase your best time.',
  intro:
    'Straight Klondike: 28 cards dealt into seven columns, four foundations waiting for their Aces, and a stock you turn one card or three at a time. Drag a card or a whole run onto a card one rank higher in the opposite colour, send Aces home, and let Kings claim empty columns. Every deal is random, undo goes deep, and your stats stay in this browser.',
  howTo: [
    'Click or tap the stock to turn cards onto the waste: one at a time in Draw 1, three at a time in Draw 3. Click it again when empty to recycle the waste.',
    'Move cards by dragging them, or click a card (or a run) and then click its destination. Tableau cards build down in alternating red and black; only a King can start an empty column.',
    'Send Aces to the foundations and build each suit up to its King. Double-click a top tableau or waste card to send it home, or click it and then its foundation.',
    'When the stock and waste are empty and every tableau card is face up, press Auto-finish to send the rest home. Clear all four foundations to win the deal.',
    'Example: a red 6 can go on a black 7. An Ace goes to an empty foundation, and the 2 of the same suit goes on that Ace.',
  ],
  tips: [
    'Turn over face-down cards early, especially in the longest columns. Every card you expose is a card you can use.',
    'Hold an empty column for a King if you can. Parking a stray Queen there usually costs you the space you needed.',
    'In Draw 3 only the last card turned is playable, so count how many cards sit above the one you want before you draw.',
  ],
  faq: [
    {
      q: 'Is this solitaire free, and does it work offline?',
      a: 'Yes. There is no account, no download and no paywall, and the page keeps working offline once loaded. Your current deal and stats are stored in this browser only.',
    },
    {
      q: 'What is the difference between Draw 1 and Draw 3?',
      a: 'Draw 1 turns one card onto the waste at a time. Draw 3 turns up to three, and only the last one drawn can be played. Both modes allow unlimited passes through the stock, and Draw 3 is the harder game.',
    },
    {
      q: 'Can I undo moves, and are the deals always winnable?',
      a: 'Undo takes back up to 3 moves per deal, including draws and recycles, and the count survives a reload. Deals are shuffled at random, so some are unwinnable; undo lets you explore a deal again but does not change the cards.',
    },
    {
      q: 'How is a win recorded?',
      a: 'A deal is won when all 52 cards sit on the foundations. Wins, games played, best time, fewest moves and your current streak are saved in this browser. Starting a new deal after making a move resets the streak.',
    },
  ],
  controls: [
    ['Draw or recycle the stock', ['Space'], 'or click the stock pile'],
    ['Send a card to its foundation', ['Enter'], 'or double-click it, or click it and then its foundation'],
    ['New deal · Undo', ['N', 'U'], 'undo is limited to 3 per deal; or use the buttons above the board'],
    ['Auto-finish · Cancel selection', ['A', 'Esc'], 'Auto-finish appears when the deal is ready'],
  ],
  meta: { players: '1 player', time: '5–15 min', offline: true },
  stageMax: '740px',
  js: 'games/solitaire.js',
  css: 'games/solitaire.css',
};
