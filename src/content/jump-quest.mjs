export default {
  slug: 'jump-quest',
  status: 'live',
  category: 'action',
  order: 22,
  name: 'Jump Quest',
  tagline: 'Twelve compact levels. One flag each.',
  blurb: 'Run, jump and climb through 12 handcrafted levels, dodging spikes and patrols to reach the flag.',
  intro:
    'Jump Quest is a compact 2D platformer with twelve single-screen levels. Each one asks for a short run of jumps: over gaps, up steps, across moving platforms and past spikes or patrol enemies. Coins are optional extras. Clear a level to unlock the next, and your progress is saved in this browser.',
  howTo: [
    'Move with the left and right arrows or A and D, or the on-screen Left and Right buttons. Hold Space, Up or W, or Jump, to jump higher, and release early for a short hop.',
    'Jump over gaps, spikes and patrol enemies, and jump up steps or onto moving platforms. There is no double jump.',
    'Collect coins for your own satisfaction; they do not block progress. Touch the flag at the end of a level to clear it.',
    'Spikes, enemies and falls cost only time: the level restarts straight away. Press R or use Restart level at any point.',
    'Example: on level 1, run right and jump the two-tile gap, then jump over the patrol enemy and touch the flag near the right edge.',
  ],
  tips: [
    'Hold jump for the full height. A full jump clears a two-tile step up and a three-tile gap with room to spare.',
    'You can brush against a wall while rising and still land on top. Hold the direction towards a ledge and keep jump held.',
    'Patrol enemies turn at ledges, walls and spikes. Wait on safe ground, then jump over them as they walk away.',
  ],
  faq: [
    { q: 'How many levels are there?', a: 'Twelve, each a single screen. You unlock them in order, and clearing the last one shows the quest complete screen with the option to play again from level 1.' },
    { q: 'Can I stomp on enemies?', a: 'No. Enemies hurt from every side, so jump clean over them. Touching one, a spike or a fall restarts the level at once, with no lives to lose.' },
    { q: 'Is there a level select?', a: 'Not at the moment. You always resume on the level you reached, and each cleared level unlocks the next. After the finale, Play again returns to level 1.' },
    { q: 'What is saved between visits?', a: 'The level you are on, the highest level unlocked and your total banked coins are saved in this browser. Coins collected in the current level reset if you reload or restart it.' },
  ],
  controls: [
    ['Move', ['←', '→', 'A', 'D'], 'or the on-screen Left and Right buttons'],
    ['Jump', ['Space', '↑', 'W'], 'hold for a higher jump, or hold Jump'],
    ['Pause', ['P', 'Esc'], 'also pauses when the tab is hidden'],
    ['Restart level', ['R'], 'or use the Restart level button'],
  ],
  meta: { players: '1 player', time: '3–10 min', offline: true },
  stageMax: '580px',
  js: 'games/jump-quest.js',
  css: 'games/jump-quest.css',
};
