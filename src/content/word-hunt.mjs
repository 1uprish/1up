// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'word-hunt',
  status: 'live',
  category: 'word',
  order: 14,
  name: 'Word Hunt',
  tagline: 'Sixteen letter dice, ninety seconds, as many words as you can chain.',
  blurb: 'Ninety seconds and sixteen letter dice. Swipe or tap a chain of neighbouring letters to bank words.',
  intro:
    'Word Hunt rolls sixteen letter dice into a four-by-four grid and starts a ninety-second clock. Trace a chain of touching squares, sideways, up, down or diagonally, without using a square twice, to spell a word of three letters or more. Longer words pay far more, from one point for three or four letters up to eleven for eight or more. When the clock hits zero you see your score, your best and the words you missed.',
  howTo: [
    'Drag or swipe across neighbouring squares to trace a word, or tap them one at a time. Each square may be used only once in a word, and diagonals count as neighbours.',
    'Lift your finger to bank a swipe. In tap mode, tap the last letter again or press Submit or Enter.',
    'Words score 1 point for 3–4 letters, 2 for 5, 3 for 6, 5 for 7 and 11 for 8 or more. The same word cannot score twice.',
    'Backspace or Clear removes letters while the clock keeps running. When 90 seconds are up, the round closes and lists a few long words you missed.',
    'Play again deals a fresh board. Your best score is saved in this browser, and a round in progress survives a reload.',
    'Example: tracing C-A-T-S across four touching squares scores 1 point as a four-letter word.',
  ],
  tips: [
    'Hunt for common endings first: -S, -ED, -ER and -ING turn one root into several words that all pay.',
    'Do not stop at three letters when a chain can keep going. A seven-letter word pays five times what a three-letter word does, and an eight-letter word pays eleven.',
    'The Qu cube is one square holding two letters. It only pays off if you can reach a U next to it for words like QUIT, QUIZ or QUART.',
  ],
  faq: [
    {
      q: 'Which words are accepted?',
      a: 'Every word must be at least three letters, built from a chain of neighbouring squares with no square reused, and present in the built-in word list. The list holds about 80,000 lowercase English words of three to eight letters, built from the public-domain ENABLE1 lexicon plus a few everyday tech words, with profanity and slurs removed. Proper nouns are not included.',
    },
    {
      q: 'How is the score calculated?',
      a: 'Three and four letters score 1 point, five letters 2, six letters 3, seven letters 5, and eight or more letters 11. A Qu square counts as two letters for both the word and its score. Duplicate words score nothing.',
    },
    {
      q: 'Does the timer pause if I switch tabs?',
      a: 'No. The clock is set from the round start time, so it keeps running while the tab is hidden. You can come back mid-round within the ninety seconds and carry on.',
    },
    {
      q: 'How are the letters chosen?',
      a: 'Each round shuffles the sixteen standard letter dice and rolls one face per die, so the mix of letters is fair the way a physical letter-dice game is. That is why one round can be rich in vowels and the next heavy on consonants.',
    },
    {
      q: 'Why was a word I know rejected?',
      a: 'The built-in list is broad but finite: rare abbreviations, proper nouns, slang and most words longer than eight letters are not in it. Words over eight letters cannot be scored here because the round only accepts three to eight letters.',
    },
  ],
  controls: [
    ['Trace a word', ['Drag'], 'swipe across neighbouring squares; lift to bank it'],
    ['Tap to build', ['Tap'], 'tap squares in turn, then tap the last one again or Submit'],
    ['Bank the word', ['Enter'], 'or press Submit'],
    ['Remove a letter', ['Backspace'], 'or press Clear / Esc'],
    ['New board', ['New board'], 'starts a fresh 90-second round'],
  ],
  meta: { players: '1 player', time: '2 min', offline: true },
  stageMax: '640px',
  js: 'games/word-hunt.js',
  css: 'games/word-hunt.css',
};
