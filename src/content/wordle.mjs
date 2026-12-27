// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'wordle',
  status: 'live',
  category: 'word',
  order: 3,
  name: 'Wordle',
  tagline: 'Five letters, six guesses, one shared puzzle a day.',
  blurb: 'Guess the five-letter word in six tries. Fresh words every round and unlimited practice.',
  intro:
    'Wordle is the five-letter deduction game: every guess is scored letter by letter against a hidden word. Green marks the right letter in the right place, amber marks a letter that belongs somewhere else, and grey rules a letter out. You have six guesses, and each new round serves a fresh word.',
  howTo: [
    'Type a five-letter word and press Enter, or tap the on-screen keys.',
    'Green means the right letter in the right spot. Amber means the letter is in the word but in a different spot. Grey means the letter is not in the word at all.',
    'Repeated letters are counted exactly: each amber or green tile uses up one copy of that letter in the answer.',
    'Every guess must be a real five-letter word. A guess that is too short or not on the list shakes and costs you nothing.',
    'Solve in six guesses or fewer. Each round serves a fresh word, with unlimited play.',
    'Example: if the answer is CRANE and you guess PLACE, A and E turn green, C turns amber because it belongs in position 1, and P and L turn grey.',
  ],
  tips: [
    'Open with a word that mixes common letters and two vowels, such as CRANE or SLATE.',
    'Once you have two or three letters, test where they sit instead of spending rows on brand-new letters.',
    'The keys and tiles carry shape marks as well as colour: a square is correct, a diamond is present and a bar is absent.',
  ],
  faq: [
    {
      q: 'Can I play more than one word?',
      a: 'Yes. Each round picks a fresh random word from the answer list and keeps going, avoiding repeats until the whole list has been used.',
    },
    {
      q: 'How are repeated letters scored?',
      a: 'Green matches are counted first, then amber marks are handed out from whatever copies of the letter the answer has left. Guess BABES against ABBEY and the first B turns amber while the second B is green: the answer has no third B to spare.',
    },
    {
      q: 'Which words can I guess?',
      a: 'Any five-letter word from the cleaned ENABLE1 word-game dictionary, about 12,000 accepted guesses, including common inflections such as ACTED and ACRES. Answers come from a smaller common-word list of about 1,250 answers.',
    },
    {
      q: 'Are my stats saved?',
      a: 'No. Each mode keeps its own played, win, streak and guess-distribution records in this browser, and the Stats panel has a tab for each.',
    },
    {
      q: 'Can I share my result or keep playing?',
      a: 'Yes. The result panel and the Share button both copy a spoiler-free grid, and play is unlimited.',
    },
  ],
  controls: [
    ['Type a letter', ['A', '–', 'Z'], 'or tap the on-screen keys'],
    ['Submit the guess', ['Enter'], 'or the Enter key on screen'],
    ['Delete a letter', ['Backspace'], 'or the backspace key on screen'],
    ['New round', ['New'], 'start a fresh word; Stats and Share sit beside the board'],
  ],
  meta: { players: '1 player', time: '1–5 min', offline: true },
  stageMax: '520px',
  js: 'games/wordle.js',
  css: 'games/wordle.css',
};
