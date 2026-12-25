export default {
  slug: 'word-tiles',
  status: 'live',
  category: 'word',
  order: 2,
  name: 'Word Tiles',
  tagline: '300 racks of tiles, 30-round runs, one word list.',
  blurb: 'Use the letter tiles to build the words a clue describes. An extra valid word from the rack counts as a bonus.',
  intro:
    'Word Tiles gives you a rack of five to seven letters and a clue. Tap the tiles, or type on your keyboard, to build each word the clue describes. Every word must come from the 1UP word list and use only the tiles on the rack. Clear all the words for a round to move on. The pool has 300 rounds; each run deals 30 different ones, and any other valid word you spot counts as a bonus.',
  howTo: [
    'Tap the tiles, or type letters, to build a word. Tap a used tile or press Backspace to take a letter back, and Enter word or Enter to check it.',
    'A word is accepted when it is in the built-in 1UP Games word list and uses only the tiles on the rack, each no more often than it appears.',
    'Find every word the clue describes to clear the round. An extra valid word that is not one of the clue answers is kept as a bonus and does not clear the round on its own. New run deals 30 fresh rounds from the pool, skipping the previous run.',
    'Shuffle reorders the rack. Hint reveals one more letter of the next answer, up to 3 hints per round. Undo takes back your last accepted word, up to 3 times per run.',
    'Example: with the tiles A E L S T and the clue about taking what is not yours or a flat rock for writing, build and check STEAL, then build SLATE for the second answer.',
  ],
  tips: [
    'Look for common endings first: -ER, -ED, -ING and -S often turn the same tiles into several words.',
    'Compare the clue with the length of each answer. A five-letter slot means a five-letter word from the rack.',
    'Before spending a Hint, try reading the tiles backwards. Reversed pairs like LIVE and EVIL, or PARTS and STRAP, are easy to miss.',
  ],
  faq: [
    {
      q: 'How many rounds are there?',
      a: 'The pool has 300 rounds, and each run deals 30 different ones. New run picks 30 rounds that were not in the previous run, so you keep seeing fresh clues. Clear all 30 in a run to finish it. Your current run order, found words and undo count are saved in this browser.',
    },
    {
      q: 'Which words count as valid?',
      a: 'Any word of three to seven letters in the built-in 1UP Games word list that can be built from the rack. That list has about 80,000 English words, so very obscure words and proper nouns are not accepted. A valid word that is not one of the clue answers is kept as a bonus word.',
    },
    {
      q: 'How do hints and undo work?',
      a: 'Hint reveals the next hidden letter of the first answer you have not found yet. You get up to 3 hints per round; the button shows how many are left and disables at zero. Hints used are counted in the results. Undo takes back your last accepted word, up to 3 times per run, and the undo count resets on a new run.',
    },
    {
      q: 'Does Shuffle change my letters?',
      a: 'No. Shuffle only reorders the tiles on the rack, so it is safe to press at any time. Your current word stays as it is.',
    },
  ],
  controls: [
    ['Add a letter', ['A', '–', 'Z'], 'or tap a tile on the rack'],
    ['Take back a letter or clear', ['Backspace', 'Esc'], 'or tap a used tile'],
    ['Check the word', ['Enter'], 'or use the Enter word button'],
    ['Undo, Shuffle, Hint, New run', ['Tab', 'Enter'], 'buttons on the panel are keyboard reachable'],
  ],
  meta: { players: '1 player', time: '4–8 min', offline: true },
  stageMax: '420px',
  js: 'games/word-tiles.js',
  css: 'games/word-tiles.css',
};
