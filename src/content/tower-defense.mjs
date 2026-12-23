export default {
  slug: 'tower-defense',
  status: 'live',
  category: 'strategy',
  order: 1,
  name: 'Tower Defense',
  tagline: 'Build beside the road, hold the line for 12 waves.',
  blurb: 'Place towers beside a winding road, upgrade them and hold off 12 waves on one fixed map.',
  intro:
    'Tower Defense is a fixed-path defence game on a single 12 by 8 grid. Enemies march along one winding road while you spend coins on Dart, Cannon and Frost towers on the squares beside it. Clear 12 waves to win, upgrade towers between waves, and sell them back for part of what you paid. Lives, coins and your best wave are saved in this browser.',
  howTo: [
    'Pick a tower button (Dart, Cannon or Frost), then tap an empty square beside the path to build it. Each tower costs coins.',
    'Press Start wave when you are ready. Enemies walk from the left edge to the exit on the right, and each one that gets through costs lives.',
    'Kills pay coins. Tap a tower to see its range, then upgrade it up to level 3 or sell it for 60% of what you spent.',
    'Clear all 12 waves with at least one life left to win. Cannon shots splash nearby enemies and Frost towers slow them down.',
    'Example: start with two Dart towers on the corner at column 4, press Start wave, then add a Cannon beside the long row on row 6 before wave 3.',
  ],
  tips: [
    'Build on corners. A tower beside a bend covers two stretches of road for the price of one.',
    'Upgrade before you spread. A level 3 Dart tower out-damages two level 1 towers for the same coins.',
    'Frost towers do little damage, so park one at the busiest bend and let Cannon and Dart towers do the work beside it.',
  ],
  faq: [
    { q: 'How many maps and waves are there?', a: 'One built-in map with a single fixed path and 12 waves. There are no extra maps and no endless mode.' },
    { q: 'What happens if I reload the page during a wave?', a: 'That wave restarts from its beginning with the coins, lives and towers you had when it started. Progress between waves is saved exactly, including upgrades.' },
    { q: 'Can I undo a tower or an upgrade?', a: 'There is no undo, but you can sell any tower at any time for 60% of the coins spent on it, including upgrades.' },
    { q: 'How do I win, and what counts as a best wave?', a: 'Clear all 12 waves with at least one life left. Each ordinary enemy that reaches the exit costs 1 life and the final boss costs 5. Your best is the highest wave you have cleared, saved in this browser.' },
  ],
  controls: [
    ['Pick a tower type', ['1', '2', '3'], 'or tap a tower button'],
    ['Aim and build or select', ['←', '↑', '→', '↓', 'Enter'], 'or tap the map'],
    ['Upgrade / sell selected tower', ['U', 'S'], 'sell refunds 60%'],
    ['Pause / speed', ['P', 'Space', 'F'], 'or use the Pause and speed buttons'],
  ],
  meta: { players: '1 player', time: '5–10 min', offline: true },
  stageMax: '480px',
  js: 'games/tower-defense.js',
  css: 'games/tower-defense.css',
};
