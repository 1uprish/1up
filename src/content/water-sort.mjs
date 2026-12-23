export default {
  slug: 'water-sort',
  status: 'live',
  category: 'puzzle',
  order: 16,
  name: 'Water Sort',
  tagline: 'Pour the colours until every tube is one colour.',
  blurb: 'Sort coloured liquid between tubes. Pour only onto the same colour or into an empty tube.',
  intro:
    'Water Sort gives you six tubes and four colours. Tap a tube to pick up its top colour, then tap another tube to pour. You can pour onto the same colour or into an empty tube, and a pour moves as much of the top block as fits. Every puzzle is checked to have a solution, and you get 3 undos per puzzle.',
  howTo: [
    'Tap a tube to select its top colour. Tap a second tube to pour into it.',
    'A pour is legal only when the second tube is empty or its top colour matches, and it has room for at least one unit.',
    'The pour moves as many units of that top colour as will fit. Keep sorting until every non-empty tube holds four units of one colour.',
    'Use Undo up to 3 times per puzzle, or New puzzle for a fresh shuffle. Fewer moves is better.',
    'Example: a tube ending in blue on top of red can pour its blue onto another blue tube, but not onto an empty tube if the blue block is larger than the space left.',
  ],
  tips: [
    'Keep one empty tube free for as long as you can. Empty tubes are where mixed stacks get unpicked.',
    'Finish a colour before opening another. A completed tube cannot be disturbed by a legal pour.',
    'If two tubes look identical, look one layer deeper: the order of the colours underneath decides which one to pour first.',
  ],
  faq: [
    { q: 'Is every puzzle solvable?', a: 'Yes. Each shuffle is checked by a solver before it is dealt, and New puzzle only uses shuffles that can be finished.' },
    { q: 'Can I undo more than three times?', a: 'No. Undo is capped at 3 per puzzle, and the count resets on a new puzzle or a restart.' },
    { q: 'How is the best score saved?', a: 'The fewest moves used to clear a puzzle is kept in this browser, along with your current puzzle and undo count.' },
  ],
  controls: [
    ['Select or pour', ['1', '–', '6'], 'or click / tap a tube'],
    ['Undo', ['U'], 'up to 3 times per puzzle'],
    ['New puzzle', ['N'], 'starts a fresh shuffle'],
  ],
  meta: { players: '1 player', time: '2–5 min', offline: true },
  stageMax: '440px',
  js: 'games/water-sort.js',
  css: 'games/water-sort.css',
};
