// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'mahjong',
  status: 'live',
  category: 'board',
  order: 8,
  name: 'Mahjong Solitaire',
  tagline: 'Dismantle the turtle, two matching free tiles at a time.',
  blurb: 'Clear a five-layer turtle of 144 tiles by pairing free matches. Three hints, three undos and three shuffles included.',
  intro:
    'Mahjong Solitaire is the one-player tile puzzle built on the classic 144-tile set. Tiles are stacked in the five-layer Turtle layout, and only free tiles (nothing on top, one side open) can be taken. Remove matching pairs: same suit and number, same wind or dragon, or any two flowers and any two seasons. Clear the board to win.',
  howTo: [
    'Pick a free tile: one with nothing stacked on top and at least one open side. Free tiles are bright; blocked tiles are dimmed.',
    'Pick a second free tile with the same face and the pair is removed. If the two do not match, your selection moves to the new tile.',
    'Flowers match any flower and seasons match any season. Every other tile needs its exact twin: same suit and number, same wind or same dragon.',
    'Stuck? Hint outlines a pair that keeps a winning line alive, up to 3 hints per game. Shuffle redeals the remaining tiles in place, three times per game.',
    'Clear all 144 tiles to win. Undo takes back the last pair or shuffle, up to 3 times per game.',
    'Example: two free Bamboo 5 tiles match and leave the board. A free Flower matches any other free Flower, not a Bamboo tile.',
  ],
  tips: [
    'Open the tall middle stack first. The four tiles under the top cap cannot move until the cap is gone, and the layers below follow one at a time.',
    'Take the head and outer tail tiles at the ends of the base rows when their twins are free. They pin the rows behind them, and the outer tail tile is free from the start.',
    'A hint pair is legal, not compulsory. Check whether one of the two tiles is holding down a tile you will need soon before you take it.',
  ],
  faq: [
    {
      q: 'Which tiles can I remove?',
      a: 'Any two free tiles whose faces match. A tile is free when nothing sits on top of it and its left or right side is open.',
    },
    {
      q: 'Do flowers and seasons have to match exactly?',
      a: 'No. Any free flower pairs with any other free flower, and any free season pairs with any other free season. The other tiles need their exact twin.',
    },
    {
      q: 'Can every board be won?',
      a: 'Every deal is built backwards from the empty table, so a winning line always exists, and Shuffle redeals the remaining tiles the same way. You can still strand yourself with a poor pair, so use Hint, Undo or a shuffle when the board tightens.',
    },
    {
      q: 'How many shuffles do I get, and how is my streak kept?',
      a: 'Three shuffles per game; Undo also takes back a shuffle and restores the count. A win streak builds with each cleared board and resets when a board runs out of moves with no shuffles left.',
    },
  ],
  controls: [
    ['Move between free tiles', ['←', '→', '↑', '↓'], 'when the board is focused'],
    ['Select the highlighted tile', ['Enter', 'Space'], 'the same as clicking a free tile'],
    ['Hint, shuffle, undo', ['H', 'S', 'U'], 'hints, shuffles and undos are each limited to 3 per game; or use the buttons above the board'],
    ['New game', ['N'], 'deals a fresh Turtle board'],
  ],
  meta: { players: '1 player', time: '5–15 min', offline: true },
  stageMax: '640px',
  js: 'games/mahjong.js',
  css: 'games/mahjong.css',
};
