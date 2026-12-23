export default {
  slug: 'dungeon-dash',
  status: 'live',
  category: 'dungeon',
  order: 4,
  name: 'Dungeon Dash',
  tagline: 'One arena, endless waves, and a new trick every level.',
  blurb: 'Survive endless waves in one arena. Bolts fire on their own; each level you choose one of three upgrades.',
  intro:
    'Dungeon Dash drops you in a single arena with no safe corner. Your character fires at the nearest monster automatically, so all you control is movement and the upgrades you choose. Clear a wave to summon the next, and pick one of three upgrades every time you level up. Survive as long as you can.',
  howTo: [
    'Move with WASD, the arrow keys or by dragging anywhere on the arena. Your character attacks the nearest monster in range on its own.',
    'Monsters spawn at the edges and chase you. Touching one costs health, so keep moving and let your bolts do the work.',
    'Each kill earns experience. When the bar at the top of the arena fills, the game pauses and offers three upgrades. Pick one with a click, tap or the 1, 2 and 3 keys.',
    'Clear every monster in a wave to start the next, harder wave. The run ends when your health reaches zero.',
    'Example: at level 2 you are offered Sharp bolts, Rapid fire and Leech. With two bats closing in and health at 40, Leech is the safe pick because each kill heals 3 health; Rapid fire pays off only if you can keep your distance.',
  ],
  tips: [
    'Long shot and Rapid fire multiply each other. A bolt that fires faster and reaches further spends more time killing and less time missing.',
    'Move in wide loops around the arena edge instead of backing into a corner. Brutes are slow, so pull them round while you clear the bats.',
    'Leech only pays out on kills. Take it early when slimes and bats die quickly, not when only brutes are left.',
  ],
  faq: [
    { q: 'Is there a final wave?', a: 'No. Dungeon Dash is an endless survival game with no win screen. Waves get larger and tougher until your health runs out.' },
    { q: 'How many upgrades are there?', a: 'Seven, and each can be taken more than once. Every level-up offers three at random, so a run rarely builds the same way twice.' },
    { q: 'Does the run pause if I switch tabs?', a: 'Yes. The arena pauses when the tab is hidden and waits for you to resume. You can also pause at any time with P or the Pause button.' },
    { q: 'What is saved between visits?', a: 'Your best survival time and highest level are saved in this browser. A run in progress starts again from wave 1 after a reload.' },
  ],
  controls: [
    ['Move', ['W', 'A', 'S', 'D'], 'or arrow keys, or drag on the arena'],
    ['Pick upgrade', ['1', '2', '3'], 'or click / tap one of the three cards'],
    ['Pause', ['P'], 'or the Pause button'],
    ['New run', ['N'], 'or use the New run button'],
  ],
  meta: { players: '1 player', time: '3–8 min', offline: true },
  stageMax: '520px',
  js: 'games/dungeon-dash.js',
  css: 'games/dungeon-dash.css',
};
