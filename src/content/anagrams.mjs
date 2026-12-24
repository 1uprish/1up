export default {
  slug: 'anagrams', status: 'live', category: 'word', order: 15, name: 'Anagrams',
  tagline: 'Seven letters, ninety seconds, every word you can find.',
  blurb: 'Make as many words as you can from seven letters before the clock runs out. Longer words score more.',
  intro: 'Anagrams is a ninety-second word sprint. You get seven letters and one job: build as many valid words as you can, using each letter only as many times as it appears on the rack. Four-letter words are worth a point, five letters two, six letters three and seven letters five. Find every word to clear the rack. A fresh daily rack is ready each day, with unlimited practice racks after that.',
  howTo: [
    'Type a word using the seven letters on the rack and press Enter. Each letter can be used once, no more often than it appears.',
    'Words must be at least four letters long and be in the built-in English word list.',
    'The clock starts on your first word and runs for 90 seconds. Four-letter words score 1 point, five letters 2, six letters 3 and seven letters 5.',
    'When time runs out, see your score and how many words slipped past, then try another rack.',
    'Example: with the rack A E R S T, STAR (four letters) scores 1 point, STARE (five letters) scores 2, and a word with two A’s is rejected because the rack has only one.',
  ],
  tips: ['Look for common endings first: -ED, -ER, -ING and -S often give you several words at once.', 'Seven-letter words are worth five points each, so hunt for one big word before working down to the short ones.', 'Plurals and past tenses count, so if you find one word try adding S, D or ED to it.'],
  faq: [{ q: 'Which words are accepted?', a: 'Any word of four to eight letters on the rack\'s common-word list that can be spelled from the rack. The dictionary is a hand-picked ENABLE-based English word list of about 80,000 words, narrowed to everyday words so clearing a rack is achievable in ninety seconds.' }, { q: 'How is the daily rack chosen?', a: 'Daily number 1 went live on 1 January 2026. Each day draws one of 1,000 seven-letter racks from a shuffled cycle using a date-seeded random engine, so everyone playing on the same day gets the same rack and racks do not follow list order.' }, { q: 'Is my best score saved?', a: 'Yes. Your best score and a round in progress are saved in this browser.' }],
  controls: [['Submit a word', ['Enter'], 'type a word and press Enter'], ['New practice rack', ['Practice'], 'or Play again after a round']],
  meta: { players: '1 player', time: '2 min', offline: true }, stageMax: '480px', js: 'games/anagrams.js', css: 'games/anagrams.css',
};
