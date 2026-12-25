export default {
  slug: 'word-ladder', status: 'live', category: 'word', order: 19, name: 'Word Ladder',
  tagline: 'Change one letter at a time to reach the target.',
  blurb: 'Turn the starting word into the target word in single-letter steps. Every rung has to be a real four-letter word.',
  intro: 'Word Ladder is the classic step-by-step word puzzle. Start with one four-letter word and turn it into the target word by changing exactly one letter at a time. Every rung in between must be a real word. There is always a shortest route of four or five steps, and a hint will show you the next rung if you get stuck (up to 3 hints per ladder). A fresh daily ladder is ready each day, plus unlimited practice.',
  howTo: [
    'Type a four-letter word that differs from the last word in the ladder by exactly one letter, then press Enter.',
    'Each word you add becomes the next rung. You can only move to a word in the word list, and you cannot repeat a word.',
    'Keep going until you reach the target word. Aim for the fewest steps; a hint fills in the next rung for you, up to 3 hints per ladder.',
    'Undo removes the last rung (up to 3 times per ladder), Restart clears the ladder and resets the undo count, and New ladder in Practice gives you another pair.',
    'Example: to get from COLD to CORD, change the L to an R: CORD. Then CORD to CARD changes the O to an A.',
  ],
  tips: ['Work from both ends: think about what the target can become as well as what the current word can become.', 'Vowel changes are often the fastest way to move a word sideways before changing a consonant.', 'If you reach a dead end, Undo one step rather than restarting. A different middle letter usually opens a route.'],
  faq: [{ q: 'Which words are valid?', a: 'Any four-letter word in the built-in ENABLE-based English word list of about 80,000 words. Obscure inflections are accepted and very new slang may not be.' }, { q: 'How is the daily ladder chosen?', a: 'Daily number 1 went live on 1 January 2026. Each date seeds a random engine that picks a starting word and a target four or five steps away from more than 1,000 common four-letter words, so everyone gets the same ladder that day and the pairs keep changing.' }, { q: 'What does a hint cost?', a: 'Nothing except a note on your result. A hint fills the input box with the next word on a shortest route, up to 3 hints per ladder, and adds one to your hint count.' }],
  controls: [['Add a rung', ['Enter'], 'type a four-letter word and press Enter'], ['Undo / Restart', ['Z', 'Undo', 'Restart'], 'Z or Undo removes the last rung (max 3 per ladder); Restart clears the ladder and resets undos'], ['Hint', ['Hint'], 'fills in the next step on a shortest route (max 3 per ladder)']],
  meta: { players: '1 player', time: '2–6 min', offline: true }, stageMax: '480px', js: 'games/word-ladder.js', css: 'games/word-ladder.css',
};
