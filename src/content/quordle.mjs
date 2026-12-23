// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'quordle',
  status: 'live',
  category: 'word',
  order: 11,
  name: 'Quordle',
  tagline: 'Four five-letter words, nine guesses, one shared keyboard.',
  blurb: 'Four five-letter words, nine guesses, and every guess scored on all four boards at once.',
  intro:
    'Quordle hides four five-letter words behind four boards and gives you nine guesses to crack them all. Every word you enter is scored against every board that is still open, so one guess can turn tiles green in several places at once. Clear a board and it locks; run out of guesses with a board still open and the run is over.',
  howTo: [
    'Type a five-letter word and press Enter. It is played on all four boards that are not solved yet.',
    'Each board scores the guess on its own: green is the right letter in the right spot, amber is in that word elsewhere, grey is not in that word.',
    'A solved board locks with its word on show and stops taking guesses. The other boards keep going.',
    'You have nine guesses in total. Solve all four boards within nine to win. If the ninth guess leaves a board open, you lose and all four words are revealed.',
    'Daily gives everyone the same four words for the local date; Practice starts a fresh random round.',
    'Example: guess CRANE and one board may show A as green while another shows A as amber, because each board has its own hidden word.',
  ],
  tips: [
    'Start with a word that has five different common letters, such as CRANE or SLATE. It works on all four boards at once.',
    'When a board is nearly solved, spend a guess on it: the same guess is still scored on every other open board.',
    'The keyboard keeps the best state a letter has earned on any board, so a green key does not mean that letter is green on every board.',
  ],
  faq: [
    {
      q: 'How does scoring work across the four boards?',
      a: 'Every valid guess is scored separately against each board that is still unsolved, using exact two-pass scoring: greens first, then ambers from the letters each answer has left. A solved board keeps its rows and takes no further guesses.',
    },
    {
      q: 'What do the colours on the shared keyboard mean?',
      a: 'Each key shows the best state that letter has reached on any board so far: green if it has been correct somewhere, amber if it has been present somewhere, grey if it has been absent everywhere it was tried. Shape marks on keys and tiles repeat the state without relying on colour.',
    },
    {
      q: 'Is the daily puzzle the same for everyone?',
      a: 'Yes. The daily draws four distinct words from the answer list with a seeded shuffle of the local date, counted from a fixed epoch, so every player sees the same boards and puzzle number that day. Practice picks random words and avoids repeats until fewer than four unused words remain.',
    },
    {
      q: 'What is saved in this browser?',
      a: 'Your boards in progress, the words used in the current practice pool, and separate Daily and Practice records for games played, wins, current streak and best guess count. The stats show only your own play.',
    },
  ],
  controls: [
    ['Type a letter', ['A', '–', 'Z'], 'or tap the on-screen keys; it appears on every open board'],
    ['Submit a guess', ['Enter'], 'or the Enter key on screen'],
    ['Delete a letter', ['Backspace'], 'or the backspace key on screen'],
    ['Switch mode or restart', ['Daily', 'Practice', 'New'], 'buttons above the boards; New starts a fresh practice round'],
  ],
  meta: { players: '1 player', time: '2–5 min', offline: true },
  stageMax: '480px',
  js: 'games/quordle.js',
  css: 'games/quordle.css',
};
