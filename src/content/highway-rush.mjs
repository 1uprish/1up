export default {
  slug: 'highway-rush',
  status: 'live',
  category: 'racing',
  order: 1,
  name: 'Highway Rush',
  tagline: 'Three lanes, endless traffic, one clean run.',
  blurb: 'Swipe between three lanes and dodge traffic. Near misses pay extra before the crash.',
  intro:
    'Highway Rush is an endless three-lane traffic dodger. Your car stays at the bottom while the road speeds up and traffic comes down. Switch lanes with the arrow keys, A and D, or a swipe. Passing close to a car in the next lane scores a near-miss bonus. One crash ends the run and saves your best score.',
  howTo: [
    'Press an arrow key, A or D, tap the on-screen arrows, or swipe left and right to start and change lanes.',
    'Traffic cars come down all three lanes. Stay in a clear lane and let them pass.',
    'Passing in the lane beside a car scores a near-miss bonus. The road gets faster as you go.',
    'One crash ends the run. Your best score is saved in this browser.',
    'Example: if a car is in the middle lane, move to the left or right lane before it reaches your car. Passing it in the next lane adds a near-miss bonus.',
  ],
  tips: [
    'Change lanes early. Two quick taps beat one late swerve.',
    'Watch the top of the road: new traffic always appears there first.',
    'Near misses are worth more than distance, but only if you survive the pass.',
  ],
  faq: [
    { q: 'Can I pause a run?', a: 'Yes. Press P or Escape, or use the Pause button. The game also pauses when the tab is hidden.' },
    { q: 'Does it work on a phone?', a: 'Yes. Swipe left or right on the road, or use the arrow buttons below it.' },
    { q: 'Is the traffic random?', a: 'Yes. Lanes and spacing are random, with at least one lane always left open.' },
  ],
  controls: [
    ['Change lane', ['←', '→', 'A', 'D'], 'or swipe left / right on the road'],
    ['Pause', ['P', 'Esc'], 'also pauses when the tab is hidden'],
    ['New run', ['N'], 'or use the New run button'],
  ],
  meta: { players: '1 player', time: '1–3 min', offline: true },
  stageMax: '318px',
  js: 'games/highway-rush.js',
  css: 'games/highway-rush.css',
};
