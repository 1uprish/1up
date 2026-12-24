// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'connections',
  status: 'live',
  category: 'word',
  order: 9,
  name: 'Connections',
  tagline: 'Sixteen words, four hidden groups, four lives.',
  blurb: 'Group sixteen words into four sets of four that share a theme. Four mistakes and the board is up.',
  intro:
    'Connections is a daily grouping puzzle: sixteen words sit in a four-by-four grid and four groups of four are hidden among them. Pick the words that belong together and submit. A correct set locks in with its category name and difficulty colour, from straightforward yellow to tricky purple. You have four lives; each wrong set costs one, and finding three of the four words in a group earns a "One away" warning before the lives run out.',
  howTo: [
    'Tap or click four words that share something in common, then press Submit. Tap a selected word again to take it back.',
    'A correct group locks in above the grid with its category name. Yellow is the most straightforward tier, then green, blue and purple for the trickiest wordplay.',
    'A wrong set costs one of your four lives. If exactly three of your four words belong together, the game says “One away”. Submitting the same four words again is free and shown as “Already guessed”.',
    'Solve all four groups to win. Run out of lives and the remaining groups are revealed. Shuffle rearranges the unsolved words at no cost.',
    'Daily is one puzzle picked from a shuffled date-keyed cycle, the same for everyone, and locks once finished. Archive lets you pick any puzzle from the 306-puzzle bank or start a random one you have not played yet.',
    'Example: if four words are all types of bread, select those four and press Submit. If only three of them belong, the game tells you “One away”.',
  ],
  tips: [
    'Look for the clearest four first, but check that no word in your set fits another group better. The trickiest tier usually runs on wordplay: silent letters, anagrams, rhymes or words that take a prefix or suffix.',
    'Treat "One away" as a nudge, not a verdict. It tells you three of your four words are right, not which three, so swap the word you trust least.',
    'Repeated words are cheap information until you use all four lives. If two groups feel tangled, try the four you are sure of and see what is left.',
    'Shuffle when the grid stops making sense. Changing where the words sit breaks the pattern your eye locked onto.',
  ],
  faq: [
    {
      q: 'How many mistakes do I get in Connections?',
      a: 'Four. Every wrong set costs one life and the fourth ends the game, revealing the groups you did not find. Submitting a set you already tried is recognised and costs nothing.',
    },
    {
      q: 'What does "One away" mean?',
      a: 'Exactly three of your four words belong to the same group and the fourth does not. It still counts as a mistake, but you keep your selection so you can swap one word and try again.',
    },
    {
      q: 'What do the four colours mean?',
      a: 'They label difficulty, not topic. Yellow (circle) is straightforward, green (diamond) is medium, blue (triangle) is difficult and purple (square) is tricky wordplay. Each tier also shows its name and symbol, so colour is never the only clue.',
    },
    {
      q: 'How do Daily and Archive differ?',
      a: 'Daily draws one puzzle from the 306-puzzle bank by local date, shuffled into a fresh random order for each 306-day cycle, keeps everyone on the same board, and locks once you win or run out of lives. Archive lets you practise any puzzle in the bank; Random unused picks one you have not finished yet and resets the pool only when all of them have been played. Each mode keeps its own stats in this browser.',
    },
  ],
  controls: [
    ['Select or deselect a word', ['Click', 'Space'], 'four words at a time'],
    ['Submit the selected four', ['Enter'], 'or the Submit button'],
    ['Shuffle the unsolved words', ['S'], 'or the Shuffle button'],
    ['Deselect all four words', ['D'], 'or the Deselect all button'],
  ],
  meta: { players: '1 player', time: '2–8 min', offline: true },
  stageMax: '440px',
  js: 'games/connections.js',
  css: 'games/connections.css',
};
