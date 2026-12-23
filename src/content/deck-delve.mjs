export default {
  slug: 'deck-delve',
  status: 'live',
  category: 'dungeon',
  order: 3,
  name: 'Deck Delve',
  tagline: 'Ten fights, one growing deck, three acts of bad intentions.',
  blurb: 'A solo deck-building dungeon. Play attack and block cards, read intents and grow your deck over ten fights.',
  intro:
    'Deck Delve is a single-player deck-building dungeon in three acts. You start with ten basic cards, three energy a turn and sixty health, then fight ten encounters with nothing between them but the rewards you pick. Every enemy shows its next move, so you can decide whether to block or strike. Clear all ten encounters to win.',
  howTo: [
    'Each turn you draw 5 cards and get 3 energy. Click a card, tap it or press its number key to play it, then end your turn with E or the End turn button.',
    'Attack cards deal damage to the enemy. Skill cards add block, which soaks damage until your next turn, or heal you. Unspent energy is lost when you end the turn.',
    'Read the enemy intent above its health bar. It shows exactly what the enemy will do on its next turn, so block the big hits and spend the quiet turns attacking.',
    'After each win, pick one of three cards to add to your deck or skip. Act breaks after encounters 3 and 6 heal 8 health, and the Dungeon Lord waits in encounter 10.',
    'Example: the enemy intends to attack for 9, you have 3 block and 3 energy. One Defend adds 5 block, so 8 is blocked and only 1 health is lost. Two Defends would block all 9 but leave no energy to attack.',
  ],
  tips: [
    'Block disappears at the start of your next turn. Spend it on the turns the enemy actually attacks and use the quiet turns to hit hard.',
    'Skipping a reward is a real choice once your deck has enough damage. A smaller deck draws its best cards more often.',
    'Poison ignores block and keeps ticking down each enemy turn. Venom is strongest against the Dungeon Lord, who has 72 health and no way to cleanse it.',
  ],
  faq: [
    { q: 'How many encounters are in a run?', a: 'Ten across three acts: encounters 1 to 3 are act I, 4 to 6 are act II, and 7 to 10 are act III, ending with the Dungeon Lord. Act breaks after encounters 3 and 6 heal 8 health.' },
    { q: 'Can I remove cards from my deck?', a: 'No. You can skip card rewards, but starter cards stay for the whole run. Deck editing, shops and multiple enemies in one fight are outside the scope of this version.' },
    { q: 'Can I undo a card?', a: 'No. Every card you play and every end turn is final. Check the enemy intent before you commit your energy.' },
    { q: 'Does a run save if I close the tab?', a: 'Yes. The current fight, deck and health are stored in this browser, so a reload resumes where you stopped. Your best encounter reached is saved too.' },
  ],
  controls: [
    ['Play a card', ['1', '2', '3', '4', '5', '6', '7'], 'or click / tap a card in hand'],
    ['Pick a reward', ['1', '2', '3'], 'or click a card, S skips'],
    ['End turn', ['E'], 'or Space, or the End turn button'],
    ['New run', ['N'], 'or use the New run button'],
  ],
  meta: { players: '1 player', time: '10–15 min', offline: true },
  stageMax: '560px',
  js: 'games/deck-delve.js',
  css: 'games/deck-delve.css',
};
