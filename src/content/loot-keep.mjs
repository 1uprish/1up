export default {
  slug: 'loot-keep',
  status: 'live',
  category: 'dungeon',
  order: 1,
  name: 'Loot Keep',
  tagline: 'Open doors, grab the gold, bank it before the keep takes it back.',
  blurb: 'A push-your-luck dungeon. Pick one of three doors each floor, then bank your loot or go deeper.',
  intro:
    'Loot Keep is a push-your-luck dungeon in ten-second rounds. Every floor has three doors: two hold gold and one is a trap. Pick a door, then decide whether to bank your loot or go deeper. Deeper floors pay more and spring more traps. Lose all three lives and the run’s unbanked gold is gone.',
  howTo: [
    'Pick one of the three doors with a click, tap or the 1, 2 and 3 keys.',
    'A gold door adds its value to your run gold. A trap costs one life. You start with three lives.',
    'After each safe door, choose Bank to keep your run gold, or Continue to open another floor with bigger rewards and more traps.',
    'Lose your last life and the run ends with your unbanked gold lost. Banked gold is safe.',
    'Example: with 30 gold on floor 2, banking keeps 30. Continuing could double it on floor 3, but a trap there leaves you with 2 lives and the same 30 still at risk.',
  ],
  tips: [
    'Bank early on a new best. The best score only counts what you actually bank.',
    'Floor 4 and beyond are where big runs happen, but the trap chance climbs on every floor.',
    'Two lives left is usually the point to bank unless you are far behind your best.',
  ],
  faq: [
    { q: 'How many traps are on each floor?', a: 'Exactly one of the three doors is a trap. The trap chance per door rises as you go deeper.' },
    { q: 'What happens when I lose all lives?', a: 'The run ends and any gold you did not bank is lost. Your banked best score stays saved in this browser.' },
    { q: 'Can I undo a door?', a: 'No. Each door is final, which is what makes banking a real choice.' },
  ],
  controls: [
    ['Pick a door', ['1', '2', '3'], 'or click / tap a door'],
    ['Bank loot', ['B'], 'or use the Bank button'],
    ['New run', ['N'], 'or use the New run button'],
  ],
  meta: { players: '1 player', time: '2–5 min', offline: true },
  stageMax: '460px',
  js: 'games/loot-keep.js',
  css: 'games/loot-keep.css',
};
