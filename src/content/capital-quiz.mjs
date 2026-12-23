export default {
  slug: 'capital-quiz',
  status: 'live',
  category: 'strategy',
  order: 8,
  name: 'Capital Quiz',
  tagline: 'Match each country to its capital city.',
  blurb: 'Ten countries, four capitals each time. Build a streak, beat your best score and review the ones you missed.',
  intro:
    'Capital Quiz gives you ten countries and asks for the capital of each one. Four cities are offered for every question, and a correct pick builds a streak worth bonus points. Choose a region or play the whole world, then review every answer you missed at the end of the round. No timer and no lookups.',
  howTo: [
    'Choose a region chip or leave it on All. Read the country on the card and pick its capital from the four options, or press 1 to 4 (or A to D).',
    'A correct answer scores 100 points, plus 25 for each consecutive correct answer in the same run, up to 100 extra. A wrong answer resets the streak.',
    'Press Next or Enter to move on. After 10 questions the round ends with your score, correct count and best streak.',
    'Choose Review missed to see each country you got wrong with the capital you picked and the right one, or Play again for a fresh round.',
    'Example: if the card shows Kenya, the options might be Nairobi, Kampala, Dodoma and Kigali. Nairobi is the capital, so picking it scores the points.',
  ],
  tips: [
    'Learn capitals in clusters: Vienna, Bratislava and Budapest sit close together on the map and are easy to mix up.',
    'Watch for near misses. Canberra is the capital of Australia, not Sydney, and Ottawa is the capital of Canada, not Toronto.',
    'Several capitals are smaller names than the famous city beside them: Bern for Switzerland, not Zurich, and Ankara for Turkey, not Istanbul.',
  ],
  faq: [
    {
      q: 'How many countries are in Capital Quiz?',
      a: 'The quiz covers 132 countries across five regions: Africa, Americas, Asia, Europe and Oceania. Countries with more than one official capital, no official capital or a contested capital are left out, so every question has one accepted answer.',
    },
    {
      q: 'How is the score worked out?',
      a: 'A correct answer is worth 100 points, plus a streak bonus of 25 for every consecutive correct answer after the first, capped at 100 extra. The highest round score and the longest streak are saved in this browser.',
    },
    {
      q: 'Can I review the answers I missed?',
      a: 'Yes. When a round ends, choose Review missed to see every missed country, the capital you picked and the correct capital. The review stays open if you reload the page.',
    },
    {
      q: 'Does Capital Quiz need an internet connection?',
      a: 'No. The full country and capital list is stored in the game itself, so there are no lookups at runtime and it keeps working offline after the first visit.',
    },
  ],
  controls: [
    ['Pick an answer', ['1', '2', '3', '4'], 'or A to D, or click / tap an option'],
    ['Next question', ['Enter', 'Space'], 'after answering'],
    ['New round', ['N'], 'or use the New round button'],
  ],
  meta: { players: '1 player', time: '1–3 min', offline: true },
  stageMax: '500px',
  js: 'games/capital-quiz.js',
  css: 'games/capital-quiz.css',
};
