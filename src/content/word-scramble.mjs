// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'word-scramble',
  status: 'live',
  category: 'word',
  order: 16,
  name: 'Word Scramble',
  tagline: 'Untangle ten scrambled words and chase a high score.',
  blurb: 'Unscramble ten themed words against the clock. Speed, streaks and hints all move your score.',
  intro:
    'Word Scramble hands you ten words with their letters knocked out of order. Read the clue, check the category and type the word before the speed bonus drains away. Solve in a row to build a streak multiplier, spend one of your three run-wide hints on a stubborn word, and skip only when you must. After ten rounds the scoreboard shows how many you cracked and whether you set a new best.',
  howTo: [
    'Read the clue and the category, then study the shuffled letter tiles.',
    'Type the word into the answer box with your keyboard or on-screen keys, then press Check or Enter.',
    'A correct answer scores 100 points plus a speed bonus of up to 50, multiplied by your streak from ×1 up to ×2.',
    'Stuck? You get 3 hints for the entire 10-word game, not per word. Each hint reveals the next letter of the current word and takes 25 points off that word. Skip costs the round and resets your streak.',
    'Finish all ten rounds to see your score, your correct count and your best.',
    'Example: with the clue “a red fruit” and letters P L E A P, the answer is APPLE. Typing APPLE and pressing Enter scores 100 plus the speed bonus.',
  ],
  tips: [
    'Hunt for common endings first: -ING, -TION, -ED and -LY lock several letters into place at once.',
    'Rare letters are anchors. A V, K or Z, or a pair of Cs, narrows the clue down fast.',
    'Do not sit on an answer. The speed bonus drops by 2 points every second until it reaches zero.',
  ],
  faq: [
    {
      q: 'How is the score calculated?',
      a: 'Each correct word is worth 100 points plus a speed bonus of up to 50, which drops by 2 points per second. Multiply that by your current streak (×1, ×1.25, ×1.5, ×1.75, then ×2 from a streak of four), then subtract 25 for each hint used on that word. A skipped word scores nothing and resets the streak.',
    },
    {
      q: 'What does a hint cost?',
      a: 'Each hint reveals the next letter of the current word from the left and takes 25 points off that word’s score. You get 3 hints for the entire 10-word game, not 3 per word: the button shows how many remain and disables at zero, and a new round does not refill them. The timer keeps running while you decide, and a new game resets the allowance to 3.',
    },
    {
      q: 'Does a wrong answer end the round?',
      a: 'No. A wrong answer is rejected with a message and you can try again straight away. The speed bonus keeps draining while you think, and only Skip moves on without a correct answer.',
    },
    {
      q: 'Can the same word come up twice in one game?',
      a: 'No. Every game draws ten different words from a pool of 300 across Animals, Food & Drink, Science & Nature and General Knowledge, so a word never repeats inside a single game.',
    },
  ],
  controls: [
    ['Type the word', ['A', '–', 'Z'], 'physical keyboard or the answer box'],
    ['Check the answer', ['Enter'], 'or press the Check button'],
    ['Reveal the next letter', ['Hint −25'], '3 hints for the whole 10-word game; 25 points off that word'],
    ['Skip the round', ['Skip'], 'scores nothing and resets your streak'],
  ],
  meta: { players: '1 player', time: '2–4 min', offline: true },
  stageMax: '600px',
  js: 'games/word-scramble.js',
  css: 'games/word-scramble.css',
};
