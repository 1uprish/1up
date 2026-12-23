// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'word-connect',
  status: 'live',
  category: 'word',
  order: 13,
  name: 'Word Connect',
  tagline: 'Link letters on the wheel and fill the crossword.',
  blurb: 'Tap the wheel to spell words and fill every slot in the grid. 24 levels, bonus words and hints.',
  intro:
    'Word Connect gives you a ring of letters around a centre letter and an empty crossword of blanks. Every word you spell has to use the centre letter and letters from the wheel, with no letter used more than it appears. Find them all to fill the board and move on. Any other valid word from the wheel counts as a bonus word, and three hints per level reveal letters you have missed.',
  howTo: [
    'Tap letters on the wheel, or type them on a keyboard, to build a word above it. Every word must include the centre letter and use each wheel letter no more than it appears.',
    'Press Enter or the submit button. If the word belongs on the board it slides into the crossword and scores 10 points per letter.',
    'Any other valid word from the wheel counts as a bonus word. Each bonus word scores 2 points per letter. Words outside the word list are rejected and nothing is lost.',
    'Stuck? Hint reveals one letter of a word you have not found yet. There are three hints per level, and they cost nothing.',
    'Fill every slot to complete the level, then choose Next level or Replay. Your level, score and best are kept in this browser.',
    'Example: TRAIN uses five letters and scores 50 points. A five-letter bonus word scores 10.',
  ],
  tips: [
    'Start with the longest word you can see. In every level one answer uses all the letters on the wheel.',
    'The centre letter is in every answer, so look for short words around it first. They open up the grid and cross longer ones.',
    'Short words like ANT, ARE and ONE pay little on their own, but they cost nothing to try and they hand you letters in longer slots.',
  ],
  faq: [
    {
      q: 'How is the score calculated?',
      a: 'Each word on the board scores 10 points per letter, so TRAIN pays 50. A valid bonus word scores 2 points per letter. Hints are free, limited to three per level, and cost nothing. Score carries over from level to level, and the best total is saved.',
    },
    {
      q: 'Can I use a letter twice in one word?',
      a: 'Only if the letter appears more than once on the wheel. Every wheel in this game has distinct letters, so each letter can be used once per word.',
    },
    {
      q: 'Why was my word rejected when it is a real word?',
      a: 'Each level’s crossword answers are fixed. Any other word from the cleaned ENABLE1 word-game dictionary that uses only the wheel letters, within their counts, and includes the centre letter counts as a bonus word. Words that use other letters or are outside the dictionary are turned down.',
    },
    {
      q: 'Does the game remember where I am?',
      a: 'Yes. Your current level, found words, bonus words, revealed hints and score are saved in this browser after every move, so a reload picks up where you left off. Clearing site data or switching browsers starts fresh.',
    },
    {
      q: 'Is there a timer or a way to lose?',
      a: 'No. There is no clock and wrong guesses cost nothing, so take as long as you like. You move on when every slot on the board is filled.',
    },
  ],
  controls: [
    ['Add a letter', ['A', '–', 'Z'], 'tap the wheel or type the letter'],
    ['Submit the word', ['Enter'], 'or press Enter above the wheel'],
    ['Delete a letter', ['Backspace'], 'or use the delete button'],
    ['Clear the guess', ['Esc'], 'starts the word again'],
    ['Reveal a letter', ['Hint'], 'three hints per level, reveals a letter in the grid'],
  ],
  meta: { players: '1 player', time: '2–5 min', offline: true },
  stageMax: '640px',
  js: 'games/word-connect.js',
  css: 'games/word-connect.css',
};
