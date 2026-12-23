export default {
  slug: 'city-builder',
  status: 'live',
  category: 'tycoon',
  order: 5,
  name: 'City Builder',
  tagline: 'Roads, homes, shops and power on a small grid.',
  blurb: 'Lay roads, power homes and shops, keep residents happy and clear three city goals.',
  intro:
    'City Builder is a compact grid sim about keeping a small town working. Roads link everything to the entrance gate, homes bring residents, shops bring income, and a power plant keeps both running at full strength. Parks and a good balance of homes and shops lift happiness, which multiplies every pound you earn. Three scenarios ask for different goals, and each one saves as you build.',
  howTo: [
    'Pick a tool, then tap or click a tile to place it. Every building needs a road beside it, and roads only count once they join the entrance gate in the bottom-left corner.',
    'Houses add residents and shops add income, but both earn less without power. A Power plant that touches a connected road supplies every road-connected building within two tiles in each direction, diagonals included.',
    'Watch happiness: each open park adds 10 points, a city where every building is road-connected and powered adds 12, and enough shops for your residents adds 8. Unpowered or roadless houses and shops cost points.',
    'Income arrives every second as base takings multiplied by 0.5 plus happiness divided by 100. Meet every number in the scenario goal to clear it and unlock the next scenario.',
    'Example: a road beside the gate, a power plant beside that road, and two houses beside the road within two tiles of the plant gives 12 residents and £4 a second in base income.',
  ],
  tips: [
    'Place the power plant early. Two houses and a shop inside its two-tile square is cheaper per resident than scattering homes along long roads.',
    'Three parks are the cheapest happiness points in the game. Add them beside any connected road once your income covers the £15 each.',
    'Coverage is a square two tiles out in every direction, so a plant in a corner covers only a quarter of the grid. Keep it near the middle of your homes.',
  ],
  faq: [
    {
      q: 'Do roads have to touch the gate?',
      a: 'Only roads joined to the gate in the bottom-left corner carry traffic. A road that is not joined to the gate is drawn faded and connects nothing.',
    },
    {
      q: 'Does the city earn while the tab is closed?',
      a: 'No. Income is added once a second while the page is visible and pauses when the tab is hidden. Coins, the grid and unlocked scenarios are saved in this browser.',
    },
    {
      q: 'How is happiness calculated?',
      a: 'Start at 50, add 10 per open park up to 30, add 12 when every building, park and plant is road-connected and every house and shop has power, and add 8 when there are at least 12 residents, 2 shops and one shop per 12 residents. Subtract 12 per unpowered house or shop and 8 per roadless house or shop, up to three of each, then clamp to 0 to 100.',
    },
    {
      q: 'Can I keep building after clearing a goal?',
      a: 'Yes. Choose Keep building on the result card and the city stays open with no further goal checks until you start a new city or switch scenario.',
    },
  ],
  controls: [
    ['Select a tool', ['1', '–', '6'], 'or click / tap a tool button'],
    ['Move around the city', ['←', '↑', '→', '↓'], 'when a tile has focus'],
    ['Build or clear', ['Enter', 'Space'], 'applies the selected tool to the focused tile'],
    ['Restart scenario', ['New city'], 'button above the map'],
  ],
  meta: { players: '1 player', time: '3–8 min', offline: true },
  stageMax: '600px',
  js: 'games/city-builder.js',
  css: 'games/city-builder.css',
};
