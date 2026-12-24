// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'spelling-bee',
  status: 'live',
  category: 'word',
  order: 8,
  name: 'Spelling Bee',
  tagline: 'Seven letters, one centre letter. Find every word you can.',
  blurb: 'Build words of four letters or more from a hive of seven. Every word must use the centre letter.',
  intro:
    'Spelling Bee hands you a hive of seven letters with one centre letter and asks how many words you can build. Every word needs at least four letters, may use any of the seven letters as often as you like, and must include the centre letter. Each round uses the full cleaned ENABLE1 word list for its hive and has at least one pangram that uses all seven letters for a bonus. Climb the ranks from Beginner to Queen Bee in today’s daily hive or in practice.',
  howTo: [
    'Tap the honeycomb letters or type on a keyboard to build a word of four letters or more.',
    'Every word must contain the centre letter and use only the seven letters on the comb. Letters can be repeated as often as you like.',
    'Press Enter to submit. Four-letter words score 1 point, longer words score 1 point per letter, and a pangram (a word using all seven letters) earns 7 extra points.',
    'Your score moves a rank ladder from Beginner through Genius to Queen Bee. The total number of words stays hidden until you reach Queen Bee.',
    'Shuffle rearranges the six outer letters, Delete removes the last letter, Clear empties the word, and New puzzle opens another practice hive.',
    'Daily changes with the local date, the same for everyone; Practice draws a fresh hive on demand.',
    'Example: with A in the centre, BANANA is valid because it contains A and uses only comb letters. A word that uses all seven letters earns the 7-point pangram bonus.',
  ],
  tips: [
    'Look for the pangram early. A single seven-letter word is worth its length plus seven, which is often enough to jump two ranks at once.',
    'Plurals and past tenses pay. Add S, ED, ER or ING to any word you find to see whether the longer form is on the list too.',
    'Keep the centre letter in plain sight. Every answer needs it, so most words start or end on it, and the list hides how many words are left.',
  ],
  faq: [
    {
      q: 'How is the score calculated?',
      a: 'Four-letter words score 1 point. Words of five letters or more score 1 point per letter. A pangram, a word that uses all seven letters, adds 7 bonus points, so a seven-letter pangram is worth 14. Your rank climbs a percentage ladder of the puzzle’s maximum score: Good Start 2%, Moving Up 5%, Good 10%, Great 15%, Amazing 25%, Genius 40%, Brilliant 50%, Prodigy 60%, and Queen Bee when every word is found.',
    },
    {
      q: 'Can I use a letter more than once in a word?',
      a: 'Yes. The seven letters can each be reused as often as a word needs them. The only rule is that every word must include the centre letter and no other letters.',
    },
    {
      q: 'Why was my word rejected?',
      a: 'The game tells you which rule stopped it: words need at least four letters, may only use hive letters, and must contain the centre letter. If a real word that fits all three is turned down, it is not in the cleaned ENABLE1 word-game dictionary used for every puzzle, or it is filtered as profanity or a slur.',
    },
    {
      q: 'Which words count for each puzzle?',
      a: 'Each of the 333 puzzles uses the public-domain ENABLE1 word-game dictionary: every four to ten letter word that uses only that hive’s letters and includes the centre letter counts, with profanity and slurs removed and at least one pangram per hive. The full list stays hidden while you play.',
    },
    {
      q: 'How does the daily puzzle work?',
      a: 'The daily hive is picked from a shuffled 333-hive cycle using the local date, so everyone opening the game on the same day gets the same puzzle and every hive appears once before any repeat. Practice mode picks a different random hive. Your progress in both modes, plus your stats, is saved in this browser.',
    },
  ],
  controls: [
    ['Add letters', ['A', '–', 'Z'], 'tap the honeycomb or type on a keyboard'],
    ['Submit the word', ['Enter'], 'or press the Enter button'],
    ['Delete the last letter', ['Backspace'], 'or press the delete button'],
    ['Clear the word', ['Esc'], 'or press Clear'],
    ['Shuffle outer letters', ['Shuffle'], 'rotates the six letters around the centre'],
  ],
  meta: { players: '1 player', time: '3–8 min', offline: true },
  stageMax: '620px',
  js: 'games/spelling-bee.js',
  css: 'games/spelling-bee.css',
};
