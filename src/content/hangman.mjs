// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'hangman',
  status: 'live',
  category: 'word',
  order: 14,
  name: 'Hangman',
  tagline: 'Five lives, one hidden word and a gallows to keep at bay.',
  blurb: 'Guess the hidden word one letter at a time. You have five lives before the drawing is finished.',
  intro:
    'Hangman is the classic letter-guessing game, played here with clean gallows linework and five lives. Pick one of six word packs, read the clue, then call letters from your keyboard or the on-screen keys. Every correct letter fills the blanks; every wrong one adds a stroke. Five wrong letters are allowed, and the sixth completes the drawing, so solve the word before the last stroke lands.',
  howTo: [
    'Pick a word pack, then read the clue above the blanks.',
    'Guess a letter with your keyboard or the on-screen A to Z keys.',
    'A correct letter fills every blank where it appears. A wrong letter adds one more stroke to the gallows drawing.',
    'You have five lives: five wrong letters are allowed, and the sixth wrong letter completes the drawing and ends the round.',
    'Solve the word to score 10 points plus 2 for each life still unused, and keep your streak going.',
    'Example: if the clue is “a fruit” and the blanks show _ A _ A _ A, guessing N fills the third and fifth blanks to make BANANA.',
  ],
  tips: [
    'Start with the common letters: E, T, A, O, I, N and S turn up in most English words.',
    'Watch the blanks. A letter that appears twice fills two cells at once, so long words reward a quick vowel guess.',
    'A solved word is worth 10 to 20 points. Using fewer wrong letters pays better and protects your streak.',
  ],
  faq: [
    {
      q: 'How many wrong letters can I make in Hangman?',
      a: 'You have five lives, so five wrong letters are allowed. The sixth wrong letter completes the gallows drawing (all six stages) and loses the round.',
    },
    {
      q: 'How does scoring work?',
      a: 'Each solved word scores 10 points plus 2 for every life still unused, so a clean solve is worth 20 and a solve on the last allowed mistake is worth 10. A lost or skipped word scores nothing and resets your streak; your best streak is kept.',
    },
    {
      q: 'Can I guess the whole word at once?',
      a: 'No. This version is letter by letter, with a clue for every word. No whole-word guess is offered, so every blank has to be earned one letter at a time.',
    },
    {
      q: 'Is my score saved if I reload or change pack?',
      a: 'Yes. Your score, streak and best streak are saved in this browser, and a word in progress survives a reload. Changing pack or pressing New word during a round abandons that word and resets your streak.',
    },
  ],
  controls: [
    ['Guess a letter', ['A', '–', 'Z'], 'physical keyboard, or tap the on-screen keys'],
    ['Start a fresh word', ['New word'], 'skips the current word and resets your streak'],
    ['Change pack', ['Animals', 'Countries', 'Food & Drink', 'Science', 'Sports', 'General'], 'pick any pack to start a word from it'],
  ],
  meta: { players: '1 player', time: '2–5 min', offline: true },
  stageMax: '600px',
  js: 'games/hangman.js',
  css: 'games/hangman.css',
};
