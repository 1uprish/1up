export default {
  slug: 'darts',
  status: 'live',
  category: 'sports',
  order: 4,
  name: 'Darts',
  tagline: 'Lock the angle, time the power, check out.',
  blurb: 'Count down from 301 or 501 by timing the swing and the power meter. Solo or against the AI.',
  intro:
    'Darts is a timing game on a full 20-wedge board. A marker sweeps around the board to set your angle, then a power marker slides out from the bull to set where the dart lands. Singles, doubles, triples and both bulls all count. Count down from 301 or 501, solo or against a simple AI, and finish on a double or switch to straight out.',
  howTo: [
    'When the sweeping marker reaches the angle you want, press Space, Enter or tap the board to lock it. In doubles and triples, aim for the middle of the wedge you are after.',
    'A second marker now travels from the bull to beyond the double ring and back. Press again to release the dart: the closer to a stop it is, the nearer the bull it lands.',
    'Each dart scores its ring value: singles as numbered, doubles twice, triples three times, outer bull 25 and inner bull 50. Three darts per visit, then the turn passes or your visit resets in solo play.',
    'With double out on, the dart that reaches exactly zero must be a double or the inner bull. Going below zero, leaving 1 or reaching zero without a double busts the visit and restores the score from the start of the visit.',
    'Example: on 50 with double out, lock any angle and press again as soon as the power marker leaves the bull to land the inner bull for 50 and check out.',
  ],
  tips: [
    'Watch the power marker for a full sweep before throwing. It spends the same time in each ring every pass.',
    'When the checkout line shows a route, trust the first dart. Three clean singles beat one rushed triple.',
    'The outer ring beyond the doubles is a miss, so release early rather than late when the marker is near the edge.',
  ],
  faq: [
    { q: 'How does double out work?', a: 'You must land on zero with a double or the inner bull, which counts as a double 25. You can switch to straight out with the Finish buttons, where any ring can check out.' },
    { q: 'How strong is the computer opponent?', a: 'The AI aims at a checkout route when one exists and misses the intended ring roughly a third of the time, so it is beatable. There is only one AI level.' },
    { q: 'What does the checkout line show?', a: 'It suggests a shortest route from your current score when it fits in the darts you have left. Routes are valid but not always the conventional one.' },
    { q: 'Where is my best finish kept?', a: 'The fewest darts used to check out is stored for each start score and finish rule, so 301 double out and 301 straight out have separate bests. Current legs resume after a reload.' },
  ],
  controls: [
    ['Lock angle, then power', ['Space'], 'or Enter, or tap / click the board'],
    ['New leg', ['N'], 'also the New leg button'],
    ['Change rules', ['Buttons'], 'mode, start score and finish rule sit below the board'],
  ],
  meta: { players: '1–2 players', time: '2–5 min', offline: true },
  stageMax: '500px',
  js: 'games/darts.js',
  css: 'games/darts.css',
};
