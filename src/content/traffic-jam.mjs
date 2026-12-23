export default {
  slug: 'traffic-jam',
  status: 'live',
  category: 'puzzle',
  order: 18,
  name: 'Traffic Jam',
  tagline: 'Slide the cars until the red one can leave.',
  blurb: 'Slide cars along their lanes to clear a path for the red car to reach the exit.',
  intro:
    'Traffic Jam is a sliding-block puzzle set in a crowded 6 by 6 car park. Each car can only move forwards or backwards along its own row or column. Shift them out of the way until the red car has a clear run to the exit on the right. There are 30 levels, each checked by a solver for a solution, with 3 undos per level and saved progress.',
  howTo: [
    'Drag a car along its lane, or tap it and use the arrow keys to slide it one square at a time.',
    'Cars only move along their own axis: horizontal cars left and right, vertical cars up and down. They cannot pass through each other.',
    'Clear the lane in front of the red car and slide it to the exit on the right of the middle row to finish the level.',
    'Use Undo up to 3 times per level, or Restart to return every car to its starting square. Fewer moves is better.',
    'Example: if a vertical car blocks the red car\'s row, slide it up or down out of the row first, then slide the red car right.',
  ],
  tips: [
    'Start with the red car\'s row. Every car sitting in that row has to move out of it before the red car can pass.',
    'A vertical car can only leave the red car\'s row if the squares above or below it are free, so clear those first.',
    'Work backwards from the exit: the last move is always the red car sliding right, so plan the moves just before it.',
  ],
  faq: [
    {
      q: 'How many levels are there?',
      a: '30, all on the same 6 by 6 board. They start with short solutions and build up to levels that need more than 20 slides. Every level was checked by a solver to be solvable.',
    },
    {
      q: 'How are moves counted?',
      a: 'Each slide of one car counts as one move, whether you drag it several squares at once or nudge it one square with the arrow keys. Your best score for a level is the fewest moves used.',
    },
    {
      q: 'Can I undo a slide?',
      a: 'Yes, up to 3 times per level. Undo returns the car to its previous square and gives back the move. The count resets when you restart or change level, and reloading keeps your position, history and remaining undos.',
    },
    {
      q: 'What does par mean?',
      a: 'Par is the fewest moves a solver needed for that level. Matching or beating par is optional; any solution clears the level.',
    },
  ],
  controls: [
    ['Select a car', ['Click', 'Tap'], 'or move the cursor with the arrow keys and press Enter'],
    ['Slide a car', ['←', '↑', '→', '↓'], 'one square along its lane, or drag it with a pointer'],
    ['Undo a slide', ['U'], 'up to 3 times per level'],
    ['Restart level', ['R'], 'returns every car to its start'],
  ],
  meta: { players: '1 player', time: '2–10 min', offline: true },
  stageMax: '360px',
  js: 'games/traffic-jam.js',
  css: 'games/traffic-jam.css',
};
