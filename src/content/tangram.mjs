export default {
  slug: 'tangram',
  status: 'live',
  category: 'puzzle',
  order: 20,
  name: 'Tangram',
  tagline: 'Seven pieces, twelve silhouettes.',
  blurb: 'Drag, rotate and flip seven tangram pieces to fill each silhouette exactly.',
  intro:
    'Tangram is the classic seven-piece dissection puzzle. Two large triangles, one medium triangle, two small triangles, a square and a parallelogram can be rearranged to form a square, a triangle and many other shapes. Here you get 12 silhouettes to fill. Drag pieces into place, rotate them in 45 degree steps and flip the parallelogram when you need to. Pieces snap into place when they match the outline.',
  howTo: [
    'Drag a piece onto the dark silhouette, or tap a piece to select it and move it with the arrow keys.',
    'Rotate the selected piece with R or the Rotate button, in 45 degree steps. Flip it with F or the Flip button; only the parallelogram really needs flipping.',
    'A piece snaps into place when its shape and position match the outline. Close is not enough: if it will not snap, rotate or flip it and try again.',
    'Fill the whole silhouette with all seven pieces to solve the puzzle. Stuck? Hint places the next piece for you, up to 3 hints per silhouette. Restart returns every piece to its starting position.',
    'Example: the square silhouette is the seven pieces arranged as a 4 by 4 square. The two large triangles form the top and left halves, and the square piece sits in the middle as a diamond.',
  ],
  tips: [
    'Find the biggest corner first. A 90 degree corner of the silhouette is a natural home for a large triangle or the square.',
    'The two large triangles cover half of the total area, so place them before worrying about the small pieces.',
    'The parallelogram is the only piece that looks different when flipped. If a gap has the right shape but the wrong slant, flip it.',
  ],
  faq: [
    {
      q: 'How many silhouettes are there?',
      a: '12: square, triangle, rectangle, parallelogram, trapezoid, letter L, letter U, rocket, sailboat, kite, hexagon and diamond. Each one uses all seven pieces.',
    },
    {
      q: 'Why will a piece not snap into place?',
      a: 'Snapping needs the right shape and the right position. If a piece sits close to its spot but will not lock, its rotation or flip is wrong. Rotate it in 45 degree steps and try again.',
    },
    {
      q: 'Is there more than one way to solve a silhouette?',
      a: 'The checker compares each piece with the stored solution for that silhouette. If you find a different arrangement that fills the outline, it may not be accepted; the Hint button shows the intended placement, up to 3 hints per silhouette.',
    },
    {
      q: 'Can I undo a move?',
      a: 'There is no undo. Drag a piece back out, or press Restart to return all seven pieces to their starting positions. Your progress on the current silhouette is saved in this browser.',
    },
  ],
  controls: [
    ['Select and drag a piece', ['Click', 'Tap'], 'or press Tab to move between pieces'],
    ['Move the selected piece', ['←', '↑', '→', '↓'], 'one unit at a time'],
    ['Rotate and flip', ['R', 'F'], 'R rotates 45 degrees; F flips the piece'],
    ['Hint, deselect', ['H', 'Esc'], 'H places the next piece (max 3 per silhouette); Esc deselects'],
  ],
  meta: { players: '1 player', time: '2–10 min', offline: true },
  stageMax: '360px',
  js: 'games/tangram.js',
  css: 'games/tangram.css',
};
