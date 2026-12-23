export default {
  slug: 'jigsaw', status: 'live', category: 'arcade', order: 9, name: 'Jigsaw',
  tagline: 'Swap the pieces, rebuild the picture.',
  blurb: 'A picture cut into squares and shuffled. Swap any two pieces at a time and put it back together in as few moves as you can.',
  intro: 'Jigsaw is the picture puzzle without the lost corner pieces. A geometric artwork is sliced into a grid of square tiles and shuffled. Tap two tiles to swap them, study the edges and the colours, and rebuild the picture in the fewest swaps you can. Start on a quick 3×3, move up to 4×4 or test yourself on 5×5.',
  howTo: [
    'Tap or click a tile to select it, then tap another tile to swap the two.',
    'Use the edge lines and colours to work out where each piece belongs.',
    'Hold Preview to see the finished picture whenever you need a reminder.',
    'Keep swapping until every tile is back in place. The puzzle ends when the picture is whole.',
    'Example: if a corner tile shows a straight top and left edge, swap it into the top-left corner.',
  ],
  tips: ['Solve the corners first. Each corner piece only has two edges to match.', 'Work outwards from the corners and keep the outer border intact as you go.', 'On 5×5, sort the top row into place before moving on to the rest.'],
  faq: [{ q: 'How many swaps will it take?', a: 'Any shuffled grid can be solved in at most one fewer swap than there are tiles, so a 4×4 is always solvable in 15 swaps or fewer.' }, { q: 'Are there different pictures?', a: 'Every new game draws a fresh geometric artwork, so the picture changes each time.' }, { q: 'Is my best score saved?', a: 'Yes. Best moves for each grid size and any puzzle in progress are saved in this browser.' }],
  controls: [['Select / swap', ['Click', 'Tap'], 'or Tab to a tile and press Enter'], ['Preview', ['Preview'], 'hold to see the finished picture']],
  meta: { players: '1 player', time: '2–8 min', offline: true }, stageMax: '340px', js: 'games/jigsaw.js', css: 'games/jigsaw.css',
};
