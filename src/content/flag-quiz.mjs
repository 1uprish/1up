export default {
  slug: 'flag-quiz',
  status: 'live',
  category: 'strategy',
  order: 7,
  name: 'Flag Quiz',
  tagline: 'One flag, four choices, ten questions.',
  blurb: 'Name the country behind each flag. Ten multiple-choice questions, region filters and a streak to protect.',
  intro:
    'Flag Quiz shows you ten flags drawn in code and asks you to name the country each one belongs to. Every question has four options, and a correct answer builds your streak for bonus points. Filter by region, chase a new best score, and review every answer with its country name at the end of the round.',
  howTo: [
    'Pick a region chip or leave it on All, then read the flag. Choose one of the four countries, or press 1 to 4 (or A to D) on your keyboard.',
    'A correct answer scores 100 points, plus 25 for each consecutive correct answer in the same run, up to 100 extra. A wrong answer resets the streak.',
    'Press Next or Enter for the next flag. After 10 questions your score, correct count and best streak are shown.',
    'Choose Review answers to see all ten flags with the country names and what you picked, or Play again for a new round.',
    'Example: three correct answers in a row score 100, 125 and 150 points. One wrong answer then resets the streak, so the next correct answer scores 100 again.',
  ],
  tips: [
    'Look at the big shapes first: vertical bands, horizontal bands, a cross, a triangle at the hoist or one central emblem.',
    'Similar palettes need a second look. Red over white is Indonesia, white over red is Poland, green, white and orange is Ireland, and green, white and red is Italy.',
    'When two answers feel right, check the detail: a canton, a star, a crescent or the order of the stripes is usually the difference.',
  ],
  faq: [
    {
      q: 'How many flags are in Flag Quiz?',
      a: 'The quiz covers 82 countries across five regions: Africa, Americas, Asia, Europe and Oceania. Each round picks 10 at random from the region you choose, with four country options per flag.',
    },
    {
      q: 'How is the score worked out?',
      a: 'A correct answer is worth 100 points, plus a streak bonus of 25 for every consecutive correct answer after the first, capped at 100 extra. The highest round score and the longest streak are saved in this browser.',
    },
    {
      q: 'Why do some flags look simplified?',
      a: 'Every flag is drawn as a compact inline SVG, so fine details such as coats of arms are reduced to simple emblems. Colours, bands, crosses and stars stay as close to the real flags as a small drawing allows.',
    },
    {
      q: 'Does Flag Quiz work offline?',
      a: 'Yes. The flag bank loads once when you open the game and is kept for later visits, so the quiz keeps working with no connection; scores and progress stay in this browser.',
    },
    {
      q: 'Is there a timer, and can I undo an answer?',
      a: 'There is no timer and no undo. Once you pick an answer it is locked in, the result is shown straight away, and New round deals a fresh set of ten whenever you want.',
    },
  ],
  controls: [
    ['Pick an answer', ['1', '2', '3', '4'], 'or A to D, or click / tap an option'],
    ['Next question', ['Enter', 'Space'], 'after answering'],
    ['New round', ['N'], 'or use the New round button'],
  ],
  meta: { players: '1 player', time: '1–3 min', offline: true },
  stageMax: '520px',
  js: 'games/flag-quiz.js',
  css: 'games/flag-quiz.css',
};
