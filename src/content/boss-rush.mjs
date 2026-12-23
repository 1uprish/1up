export default {
  slug: 'boss-rush',
  status: 'live',
  category: 'dungeon',
  order: 5,
  name: 'Boss Rush',
  tagline: 'Five bosses, three lives, one clock.',
  blurb: 'Five pattern-based boss fights with three lives. Dodge the bullets, then hold fire when the boss opens up.',
  intro:
    'Boss Rush is a run of five boss fights with three shared lives and a clock that keeps running. Each boss attacks in a fixed pattern, then opens up for a short window where your shots actually land. Learn the patterns, survive the windows and clear all five bosses as fast as you can.',
  howTo: [
    'Move with WASD, the arrow keys or by dragging on the arena. Hold Space, the Fire button or the mouse button to shoot at the boss.',
    'Bosses are armoured while their pattern runs, so shots only spark. Dodge the bullet rings, aimed spreads, spirals and marked blast circles until the shield ring drops.',
    'When the boss turns orange and the label reads Exposed, hold fire. Every hit lands during the window and the boss stops attacking until the window closes.',
    'A hit costs one of your three lives and clears every bullet and blast circle, then gives you a moment of invulnerability. Lose all three lives and the run is over.',
    'Example: the Slime King fires rings for 4 seconds, then opens for 2.8 seconds. Holding fire for the whole window lands about 50 damage, a little over a third of its 140 health.',
  ],
  tips: [
    'Do not hold fire while a boss is armoured. Watch the boss rather than your shots: the moment the shield ring drops and the label reads Exposed, hold fire until the window closes.',
    'When a ring of bullets spreads out, step toward the gap in the ring rather than away from it. The Slime King fires 10 bullets per ring, so the gaps are wide.',
    'A hit clears the whole screen and gives you about a second and a half of invulnerability. If you are trapped, taking the hit early can be safer than saving it for the next pattern.',
  ],
  faq: [
    { q: 'How many bosses are there?', a: 'Five: the Slime King, Bat Queen, Bone Golem, Ember Witch and Dungeon Heart. Each has its own attack pattern, health and exposure window, and the run ends when all five are down.' },
    { q: 'Do my lives refill between bosses?', a: 'No. You get three lives for the whole run. A hit costs one life and clears the screen, and losing all three ends the run on the spot.' },
    { q: 'Why do my shots do nothing?', a: 'Each boss is armoured while its pattern runs and only takes damage during the Exposed window, when its shield ring disappears and the label above the arena changes. Shots that land while armoured only spark.' },
    { q: 'What gets saved?', a: 'Your fastest full clear and the highest boss number you have cleared are saved in this browser. A run in progress restarts from the Slime King after a reload.' },
  ],
  controls: [
    ['Move', ['W', 'A', 'S', 'D'], 'or arrow keys, or drag on the arena'],
    ['Fire', ['Space'], 'hold, or hold the Fire button, or hold the mouse on the arena'],
    ['Pause', ['P'], 'or Esc, or the Pause button'],
    ['New run', ['N'], 'or use the New run button'],
  ],
  meta: { players: '1 player', time: '3–6 min', offline: true },
  stageMax: '460px',
  js: 'games/boss-rush.js',
  css: 'games/boss-rush.css',
};
