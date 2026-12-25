export default {
  slug: 'word-tiles',
  status: 'live',
  category: 'word',
  order: 2,
  name: 'Word Tiles',
  tagline: '300 racks, 30 timed rounds, 3 hints for the whole run.',
  blurb: 'Beat the round clock to build the words each clue describes. Easy, Medium or Hard, with 3 hints for the entire run.',
  intro:
    'Word Tiles is a timed word game. Each round gives you a rack of five to seven letter tiles and a clue. Tap the tiles, or type on your keyboard, to build every word the clue describes before the clock reaches zero. Choose Easy (90 seconds per round), Medium (60 seconds) or Hard (30 seconds). The pool has 300 rounds; each run deals 30 different ones, and any other valid word you spot counts as a bonus.',
  howTo: [
    'Tap the tiles, or type letters, to build a word. Tap a used tile or press Backspace to take a letter back, and Enter word or Enter to check it.',
    'A word is accepted when it is in the built-in 1UP Games word list and uses only the tiles on the rack, each no more often than it appears.',
    'Each round is worth 1 point. A one-answer round is worth 1 point; a two-answer round is worth 0.5 per answer, so finding both earns the full point.',
    'Pick Easy (90s), Medium (60s) or Hard (30s) before or during a run; changing difficulty starts a fresh run on that board. When a round clock hits zero the round becomes nil, any points already found are kept, and the next round is dealt.',
    'You get 3 hints for the entire 30-round run, not per round. Hint reveals the next hidden letter of the first unfound answer. Shuffle reorders the rack. Undo takes back your last accepted word, up to 3 times per run.',
    'Example: with the tiles A E L S T and the clue about taking what is not yours or a flat rock for writing, build and check STEAL for 0.5 points, then build SLATE for the other 0.5.',
  ],
  tips: [
    'Clear the shorter answer first when a round has two answers; the half point is banked even if the clock runs out.',
    'Spend your 3 hints on later rounds, when you are more likely to be stuck. They do not reset between rounds.',
    'Look for common endings first: -ER, -ED, -ING and -S often turn the same tiles into the answer.',
    'Try reading the tiles backwards. Reversed pairs like LIVE and EVIL, or PARTS and STRAP, are easy to miss.',
  ],
  faq: [
    {
      q: 'How many rounds are there?',
      a: 'The pool has 300 rounds, and each run deals 30 different ones. New run picks 30 rounds that were not in the previous run, so you keep seeing fresh clues. Finish or time out all 30 rounds to complete the run. Your deck, current round, score, remaining time and hint budget are saved in this browser.',
    },
    {
      q: 'How do the difficulties and timer work?',
      a: 'Easy gives you 90 seconds per round, Medium 60 seconds and Hard 30 seconds. The clock pauses while the tab is hidden and resumes when you come back. If it reaches zero, the round is scored as nil: you keep any points already earned, the round counts in your nil total, and the next round starts with a fresh clock. Each difficulty has its own best score and global leaderboard.',
    },
    {
      q: 'How is my score calculated?',
      a: 'Every round is worth 1 point. If the clue has one answer, finding it earns 1 point. If it has two answers, each answer earns 0.5, so both earn the full point. Bonus words are valid words from the rack that are not one of the clue answers; they do not add points or clear the round. A run is scored out of 30.',
    },
    {
      q: 'How do hints and undo work?',
      a: 'Hint reveals the next hidden letter of the first answer you have not found yet. You get 3 hints for the whole run, not one per round: the button shows how many remain and disables at zero, and a new round does not refill it. Hints used are counted in the results. Undo takes back your last accepted word, up to 3 times per run. Undo does not refund hints.',
    },
    {
      q: 'Which words count as valid?',
      a: 'Any word of three to seven letters in the built-in 1UP Games word list that can be built from the rack. That list has about 80,000 English words, so very obscure words and proper nouns are not accepted. A valid word that is not one of the clue answers is kept as a bonus word.',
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
    ['Undo, Shuffle, Hint, New run, difficulty', ['Tab', 'Enter'], 'buttons on the panel are keyboard reachable'],
  ],
  meta: { players: '1 player', time: '4–8 min', offline: true },
  stageMax: '420px',
  js: 'games/word-tiles.js',
  css: 'games/word-tiles.css',
};
