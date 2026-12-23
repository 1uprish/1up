export default {
  slug: 'flow-free', status: 'live', category: 'puzzle', order: 12, name: 'Flow Free',
  tagline: 'Connect every pair and fill the whole grid.',
  blurb: 'Draw pipes between matching dots so every pair connects and every square is filled. Simple rules, absorbing puzzles.',
  intro: 'Flow Free is the connect-the-dots puzzle that eats spare minutes. Each grid has pairs of matching coloured dots. Draw a path between each pair so that every pair is connected and every square on the board is used. Paths cannot cross, and one missed square means the puzzle is not solved. Three board sizes, a new puzzle every time and your progress saved as you go.',
  howTo: [
    'Tap a coloured dot, then tap the neighbouring squares one by one to draw a path to its matching dot.',
    'Paths cannot cross another colour or reuse a square. Tap the previous square to take back a step.',
    'Tap either dot of a colour to clear that whole path so you can redraw it.',
    'Connect every pair and fill all of the squares to solve the puzzle.',
    'Example: two dots with one empty square between them need a path through that square. If another colour already uses it, move that path first.',
  ],
  tips: ['Look for colours with the shortest distance between their dots first. They have the fewest routes.', 'If a colour seems blocked, try routing it around the edge of the board instead of through the middle.', 'When one square is left empty, trace back along the nearest path to see which colour can detour through it.'],
  faq: [{ q: 'Are the puzzles always solvable?', a: 'Yes. Every puzzle is built from a complete route through all squares, so a full solution always exists and uses every square exactly once.' }, { q: 'What happens if I get stuck?', a: 'Tap either dot of a colour to clear its path and redraw it, or press Restart to clear the whole board.' }, { q: 'Is my best time saved?', a: 'Yes. Best times for each board size and any puzzle in progress are saved in this browser.' }],
  controls: [['Draw a path', ['Tap', 'Drag'], 'tap a dot then neighbouring squares, or drag through them'], ['Backtrack', ['Tap previous square'], 'takes back the last step of the path'], ['Restart', ['Restart'], 'clears every path on the board']],
  meta: { players: '1 player', time: '2–8 min', offline: true }, stageMax: '336px', js: 'games/flow-free.js', css: 'games/flow-free.css',
};
