export default {
  slug: 'globe-guess', status: 'live', category: 'word', order: 13, name: 'Globe Guess',
  tagline: 'Find the country from hot-and-cold clues.',
  blurb: 'Guess the mystery country in six tries. Every guess tells you how far away it is and which way to go.',
  intro: 'Globe Guess is a daily geography game. A mystery country is chosen each day, and you have six guesses to find it. Every guess tells you how far away it is in kilometres, which compass direction to head and how close you are on a hot-or-cold bar, and pins the country on the world map with an arrow toward the target. The target stays hidden until the round ends. A fresh daily puzzle is ready every day, plus unlimited practice rounds.',
  howTo: [
    'Type a country name into the box (or pick one from the suggestions) and press Guess.',
    'Each guess shows its distance from the target, an arrow pointing towards it, a proximity bar that fills as you get closer and a pin on the map. Arrows on the map point toward the target.',
    'Use the distances, arrows and map pins to narrow down the region. You have six guesses. The target is revealed on the map when the round ends.',
    'Guess the country exactly to win. A new daily puzzle arrives each day, the same for everyone; Practice gives you another target.',
    'Example: if your guess shows 1,200 km and an arrow pointing north-east, the target is north-east of that country, about 1,200 km away.',
  ],
  tips: ['Start with a big country near the middle of a continent to get a useful distance and direction.', 'Two guesses on opposite sides of the globe let you triangulate: the target sits where the arrows point towards each other.', 'When the bar is very hot, try neighbouring countries. Small nations can be easy to overshoot.'],
  faq: [{ q: 'Is there a map?', a: 'Yes. The world map pins every country you have guessed and draws a short arrow from each pin toward the target. The target itself is marked and named when you win or run out of guesses.' }, { q: 'How is the daily country chosen?', a: 'Daily number 1 went live on 1 January 2026. The list is shuffled into a fresh random order for each 250-day cycle, so every country and territory appears once before any repeat and the order is not alphabetical or predictable. Everyone gets the same target on the same local date.' }, { q: 'How are distances calculated?', a: 'Straight-line great-circle distance between the approximate centres of the two countries, rounded to the nearest kilometre.' }, { q: 'Which countries are included?', a: '250 countries and territories from a standard world list. You can guess any of them, and the shuffled daily cycle works through the whole list before repeating.' }],
  controls: [['Guess a country', ['Enter'], 'type a name and press Enter or Guess'], ['New practice target', ['Practice'], 'or Play again after a round']],
  meta: { players: '1 player', time: '1–4 min', offline: true }, stageMax: '480px', js: 'games/globe-guess.js', css: 'games/globe-guess.css',
};
