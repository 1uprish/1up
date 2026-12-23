// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'spider-solitaire',
  status: 'live',
  category: 'board',
  order: 24,
  name: 'Spider Solitaire',
  tagline: 'Two decks, ten columns, eight runs to clear.',
  blurb: 'Build eight King-to-Ace runs in one suit. Play 1, 2 or 4 suits with classic scoring and 3 undos per deal.',
  intro:
    'Spider Solitaire deals two decks into ten columns and asks for eight complete runs, each from King down to Ace in a single suit. Any card may sit on a card one rank higher, but only same-suit runs travel as a group. Pick one, two or four suits, deal from the stock when the table stalls, and watch completed runs leave automatically.',
  howTo: [
    'Move a face-up card onto any card one rank higher, whatever its suit, or into an empty column. Only a same-suit descending run moves together as a group.',
    'Click or tap a card or run and then its destination, or drag it. A run is the card you pick plus every card below it in the same suit.',
    'When you are stuck, click the stock to deal ten more cards, one onto each column. You cannot deal while any column is empty, and the stock holds five deals.',
    'A complete King-to-Ace run in one suit leaves the table automatically for 100 points. Clear all eight runs to win.',
    'Choose 1 suit, 2 suits or 4 suits above the board; changing mode starts a new game. Score starts at 500, drops 1 per move and gains 100 per completed run.',
    'Example: a red 6 can go on any black 7. A 7-6-5 run in the same suit moves together, while mixed-suit cards must move one at a time.',
  ],
  tips: [
    'Keep a column empty before dealing if you can. Empty columns are the only way to untangle mixed-suit piles and park long runs.',
    'In two- and four-suit games, dig for the same-suit cards that extend a run before you expose a new row from the stock.',
    'Do not empty a column just before you need to deal. A single stray card in the gap keeps the stock available.',
  ],
  faq: [
    {
      q: 'How is Spider scored?',
      a: 'Every game starts at 500 points. Each move or stock deal costs 1 point and each completed King-to-Ace run adds 100, so a game can dip below zero if it runs long. Undo restores the score to what it was before the move, so taking a move back never costs points. Your best winning score is saved for each suit mode.',
    },
    {
      q: 'What is the difference between 1, 2 and 4 suits?',
      a: 'One suit uses eight copies of spades and is the easiest way to learn. Two suits use spades and hearts (four copies of each), and four suits uses two full decks (two copies of every card). The rules are identical; more suits mean fewer same-suit runs and a harder game. Changing mode starts a new game.',
    },
    {
      q: 'Why can I not move a run, or deal from the stock?',
      a: 'A group only moves if it is a descending run in one suit; a mixed-suit sequence has to be moved one card at a time from the top. The stock deals one card onto every column, so it is blocked while any column is empty. A deal also counts as a move, and the stock is empty after five deals.',
    },
    {
      q: 'Does my game survive a reload, and can I undo?',
      a: 'Yes. Your current game, suit mode, score, move count, timer and up to 3 undos per deal are saved in this browser, and the page works offline once loaded. Games won, games played and the best score for each suit mode are saved too.',
    },
  ],
  controls: [
    ['Select a card or run, then its destination', ['Click'], 'or drag and drop'],
    ['Deal ten cards from the stock', ['Space'], 'or click the stock; needs every column non-empty'],
    ['Undo · New game', ['U', 'N'], 'undo is limited to 3 per deal; or use the buttons above the board'],
    ['Cancel selection', ['Esc'], ''],
  ],
  meta: { players: '1 player', time: '10–25 min', offline: true },
  stageMax: '780px',
  js: 'games/spider-solitaire.js',
  css: 'games/spider-solitaire.css',
};
