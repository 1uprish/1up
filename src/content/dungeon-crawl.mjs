export default {
  slug: 'dungeon-crawl',
  status: 'live',
  category: 'dungeon',
  order: 2,
  name: 'Dungeon Crawl',
  tagline: 'Ten floors, one life, and a seed worth replaying.',
  blurb: 'A turn-based roguelike in ten floors. Fight monsters, find potions and reach the exit in one life.',
  intro:
    'Dungeon Crawl is a turn-based roguelike played one step at a time on a small grid. Every floor is built from a seed, so the same seed always gives the same rooms, monsters and potions. Fight by walking into monsters, drink potions to heal, and take the stairs down through ten floors. Die once and the run is over.',
  howTo: [
    'Move with the arrow keys, WASD or the on-screen pad. Each step, attack, wait or drink is one turn, and every monster takes a turn after you.',
    'Walk into a monster to attack it for 3 damage. Rats have 2 to 4 health, goblins have 5 to 9 and wraiths have 8 to 11, so later floors take more than one hit.',
    'Step on a potion to pick it up, then press Q or tap Potion to drink it and recover 5 health. You can carry up to 3 potions.',
    'Take the stairs to go down one floor. Reach the stairs on floor 10 to escape and win the run.',
    'Example: on floor 1 a rat has 2 health, so one hit kills it before it bites back. A goblin on floor 4 has 6 health and needs two hits, so it gets one bite in unless you drink first.',
  ],
  tips: [
    'Let monsters come to you through corridors. Fighting in a doorway means only one can reach you at a time.',
    'Keep a potion in reserve for floors 8 to 10, where wraiths hit for 3. At 3 health or less, a single hit can end the run.',
    'The seed is shown under the board. Use Retry seed on the result screen to replay the same ten floors and learn a safer route.',
  ],
  faq: [
    { q: 'What happens when I die?', a: 'The run ends for good. This is a permadeath game: there are no extra lives and no undo. Your best depth stays saved in this browser.' },
    { q: 'How does the seed work?', a: 'Each run has a numeric seed that decides the layout, monsters and potions on every floor. Retry seed rebuilds the same ten floors, while New run picks a fresh seed.' },
    { q: 'How long is a run?', a: 'Ten floors. A careful run takes about five to ten minutes, and the stairs on floor 10 end the run with a win.' },
    { q: 'Is there a save in the middle of a run?', a: 'Yes. The current run is stored in this browser, so a reload puts you back on the same floor with the same health. A finished run stays finished.' },
  ],
  controls: [
    ['Move or attack', ['↑', '↓', '←', '→'], 'or WASD, or the on-screen pad'],
    ['Wait one turn', ['Space'], 'or the Wait button'],
    ['Drink a potion', ['Q'], 'or tap Potion'],
    ['New run', ['N'], 'or use the New run button'],
  ],
  meta: { players: '1 player', time: '5–10 min', offline: true },
  stageMax: '460px',
  js: 'games/dungeon-crawl.js',
  css: 'games/dungeon-crawl.css',
};
