// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'minesweeper',
  status: 'live',
  category: 'number',
  order: 22,
  name: 'Minesweeper',
  tagline: 'Clear the field without hitting a mine.',
  blurb: 'Flag the mines, open every safe square and beat your best time on three board sizes.',
  intro:
    'Minesweeper is the desk-classic logic game: a field of covered squares hides a fixed number of mines, and every number you uncover counts the mines touching that square. Your first click is always safe. Work out where the mines are, flag them, and open every other square. Three board sizes are included, from a 9×9 warm-up to the 16×30 expert field.',
  howTo: [
    'Pick Easy (9×9, 10 mines), Medium (16×16, 40 mines) or Hard (16×30, 99 mines). Your first click is always safe.',
    'Click or tap a square to open it. A number tells you how many of its eight neighbours hold mines. An empty square opens its neighbours automatically.',
    'Right-click, long-press or switch on Flag mode to mark a mine. Flag every mine and open every safe square to win.',
    'Click a revealed number when it already has that many flags around it to open its remaining neighbours in one go. A wrong flag there costs you the game.',
    'Example: a square showing 2 touches exactly two mines. Flag those two, then click the 2 to open the other squares around it.',
  ],
  tips: [
    'Start with the first click, then look for numbers that already have all their mines flagged. Clicking that number opens the rest of its neighbours in one move.',
    'A 1 touching a flagged mine clears every other covered neighbour around it. Chains of these deductions solve most boards without guessing.',
    'If a covered square touches a number that already has enough flags around it, the square is safe. On Hard, work along the edges and corners first, where each number covers fewer squares.',
  ],
  faq: [
    {
      q: 'Is the first click always safe?',
      a: 'Yes. Mines are placed after your first reveal and never under the square you opened, so you always start on a safe square. The timer starts with that first reveal.',
    },
    {
      q: 'How do I flag on a phone or tablet?',
      a: 'Long-press a covered square, or switch on Flag mode and tap. In Flag mode, tapping a revealed number still chords. Right-click flags with a mouse on a desktop.',
    },
    {
      q: 'What happens when I click a number with enough flags around it?',
      a: 'That is chording: every covered, unflagged neighbour opens at once. If your flags are right they are all safe. If one is wrong and a mine is among them, the game ends.',
    },
    {
      q: 'Are best times saved?',
      a: 'Yes. Your fastest win on each difficulty is saved in this browser, and a game in progress is restored if you reload the page.',
    },
  ],
  controls: [
    ['Open a square', ['Click'], 'or tap a covered square'],
    ['Flag a mine', ['Right-click'], 'or long-press on touch, or use Flag mode'],
    ['Chord a number', ['Click'], 'a revealed number with its full count of flags beside it'],
    ['Move / open / flag', ['←', '↑', '→', '↓', 'Enter', 'F'], 'arrows move the cursor, Enter opens or chords, F flags'],
  ],
  meta: { players: '1 player', time: '2–20 min', offline: true },
  stageMax: '440px',
  js: 'games/minesweeper.js',
  css: 'games/minesweeper.css',
};
