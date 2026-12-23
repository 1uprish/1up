// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'merge-drop',
  status: 'live',
  category: 'puzzle',
  order: 10,
  name: 'Merge Drop',
  tagline: 'Drop, merge and keep the pile below the line.',
  blurb: 'Drop numbered tokens into a box. Matching pairs merge into a bigger tier, and overflow ends the run.',
  intro:
    'Merge Drop is a physics puzzle with eleven tiers of numbered tokens. Aim the dropper, release a token and let gravity do the rest. When two tokens of the same tier touch, they fuse into the next tier up and score triangular points. Keep the pile low: if any token sits above the danger line for two seconds, the box overflows and the run is over.',
  howTo: [
    'Move the dropper left and right with the mouse, a finger, or the arrow keys (or A and D).',
    'Click, tap or press Space to drop the token. It falls, bounces and settles against the walls, the floor and the tokens already there.',
    'When two tokens of the same tier touch, they merge into one token of the next tier and add points to your score.',
    'The Next slot always shows the next token. Only tiers 1, 2 and 3 are ever dropped.',
    'If a resting token stays above the dashed danger line for two seconds, the box overflows and the game ends.',
    'Example: drop a 2 onto another 2 and they merge into a 4. Two 4s then make an 8.',
  ],
  tips: [
    'Keep big tokens in the corners and drop small ones towards the middle. They are easier to pair up where there is space.',
    'Two tier-11 tokens both vanish and score 66 points, which is often the safest way to rescue a crowded box.',
    'Watch the Next slot before you drop. Pairing the current token with the next one is the quickest route to a chain merge.',
  ],
  faq: [
    {
      q: 'How does scoring work in Merge Drop?',
      a: 'Merging two tokens of tier 1 into tier 2 scores 1 point, tier 2 into tier 3 scores 3, and so on up to 55 for making a tier-11 token. The amounts are the triangular numbers. When two tier-11 tokens merge they both vanish and score 66.',
    },
    {
      q: 'What happens when the pile reaches the top?',
      a: 'A dashed danger line runs across the box near the top. If any resting token stays above that line for two seconds, the timer bar along the line fills up and the game ends. The timer drains again if the token drops below the line in time.',
    },
    {
      q: 'Why did two matching tokens not merge straight away?',
      a: 'They only merge when they actually touch after falling. A token that has just merged can touch a neighbour of its new tier immediately, which sets off a chain reaction and scores every step.',
    },
    {
      q: 'Is Merge Drop free and playable offline?',
      a: 'Yes. It runs entirely in your browser with no account and no downloads, keeps working offline once loaded, and saves your best score on this device.',
    },
  ],
  controls: [
    ['Aim the dropper', ['←', '→', 'A', 'D'], 'or move / drag the pointer over the box'],
    ['Drop the token', ['Space', '↓'], 'or click / tap inside the box'],
    ['Start fresh', ['New game'], 'button above the box'],
  ],
  meta: { players: '1 player', time: '3–10 min', offline: true },
  stageMax: '360px',
  js: 'games/merge-drop.js',
  css: 'games/merge-drop.css',
};
