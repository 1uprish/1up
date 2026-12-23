// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'freecell',
  status: 'live',
  category: 'board',
  order: 23,
  name: 'FreeCell',
  tagline: 'Every card face up. Every deal a puzzle.',
  blurb: 'All 52 cards face up, four free cells and pure logic. Play classic numbered deals or shuffle a new one.',
  intro:
    'FreeCell is the open-information cousin of solitaire: all 52 cards are face up from the first move, so every deal is a logic puzzle rather than a gamble. Eight columns build down in alternating colours, four free cells hold one card each, and four foundations build up by suit from Ace to King. Deals are numbered, compatible with the classic Microsoft layouts, and you can replay any of them.',
  howTo: [
    'Move cards by dragging them, or click a card or run and then click its destination. Columns build down in alternating colours; send Aces and low cards to the foundations.',
    'Each free cell holds one card. Use the four free cells as parking spaces, then move a card out onto the tableau or its foundation when you are ready.',
    'A run of descending, alternating-colour cards moves as one unit while it fits the limit: (empty free cells + 1) × 2 to the power of usable empty columns.',
    'Type a deal number from 1 to 1,000,000 and press Deal for a classic layout, or press New deal for a random one. Deal #1 is the original classic.',
    'With Auto on, safe cards go home for you. Move all 52 cards onto the foundations to win.',
    'Example: a red 6 can go on a black 7. With 2 empty free cells and 1 empty column, you can move a run of (2 + 1) × 2 = 6 cards at once.',
  ],
  tips: [
    'Keep a free cell spare. Spend all four and sequences shrink to single cards.',
    'Empty columns double what you can move, but a column you are filling does not count. Clear a column before a big merge.',
    'Low cards buried under Kings are the usual reason a game stalls. Unload from the bottom up and avoid burying Aces and 2s.',
  ],
  faq: [
    {
      q: 'Are the numbered deals the same as Microsoft FreeCell deals?',
      a: 'Yes. Every number from 1 to 1,000,000 uses the same shuffle as the classic Microsoft game, so Deal #1, #617 and the rest match the familiar layouts card for card. New deal and Random pick a fresh number in that range.',
    },
    {
      q: 'How many cards can I move at once, and what does Auto do?',
      a: 'A descending, alternating-colour run moves as a unit while it fits (empty free cells + 1) × 2 to the power of usable empty columns; an empty column you are moving into does not count. If a run is too long the game tells you the current limit. With Auto on, only safe cards go home: an Ace, a 2, or a card whose opposite-colour cards one rank lower are already home. Auto moves do not add to your move count.',
    },
    {
      q: 'Can I undo, and are foundation cards stuck?',
      a: 'Undo steps back up to 3 moves per deal, counts a whole sequence as one move, and the count survives a reload. A card on a foundation can return to the tableau when the move is legal, but not to a free cell. Wins, games played, best time and fewest moves are saved in this browser.',
    },
    {
      q: 'Is FreeCell free to play offline?',
      a: 'Yes. There is no account, no download and no paywall, and the page keeps working offline once loaded. Your current deal, undo history and stats stay in this browser only.',
    },
  ],
  controls: [
    ['Select a card or run, then its destination', ['Click'], 'or drag and drop'],
    ['Send the selected card to its foundation', ['Enter'], 'or double-click the card'],
    ['Undo · New deal · Auto-play toggle', ['U', 'N', 'A'], 'undo is limited to 3 per deal; or use the buttons above the board'],
    ['Cancel selection', ['Esc'], ''],
  ],
  meta: { players: '1 player', time: '5–15 min', offline: true },
  stageMax: '760px',
  js: 'games/freecell.js',
  css: 'games/freecell.css',
};
