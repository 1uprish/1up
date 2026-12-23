// Content fragment for backgammon. Loaded by src/site.config.mjs.
export default {
  slug: 'backgammon',
  status: 'live',
  category: 'board',
  order: 10,
  name: 'Backgammon',
  tagline: 'Race, block and bear off all fifteen checkers.',
  blurb: 'Roll two dice, hit blots and bear off first in the classic race game against the computer.',
  intro:
    'Backgammon is a race between two sets of fifteen checkers around twenty-four points. Roll two dice and move your checkers toward your home board, hitting lone enemy checkers so they go back to the bar. Once all fifteen are home, bear them off. Here you always move first, play a single game against the computer and can undo moves before your turn ends.',
  howTo: [
    'Press Roll dice. You move your checkers from the highest-numbered point toward point 1, in the bottom-right home board.',
    'Tap a highlighted point (or the bar) to pick up a checker, then tap a highlighted destination to move it. The badge shows which die the move uses.',
    'Use both dice if you can. Doubles give four moves, and leaving a single checker on a point lets the computer hit it to the bar.',
    'Once all fifteen of your checkers are in points 1–6, bear them off to the tray on the right. First to bear off all fifteen wins.',
    'Example: rolling a 6 and a 3 lets you move one checker 6 points and another 3 points, or the same checker 6 and then 3. If only one die can be played, play that one.',
  ],
  tips: [
    'Avoid leaving blots (lone checkers) within six pips of a computer checker. Every blot is a chance for the computer to send you back to the bar.',
    'Making a point with two or more checkers builds a wall the computer cannot land on. Two or more points in a row are much harder to pass.',
    'During the race home, count pips rather than checkers. A checker on the bar costs twenty-five pips, so enter it as soon as a die lets you.',
  ],
  faq: [
    {
      q: 'Is this the full backgammon game?',
      a: 'It is the complete movement and bearing-off game for a single player against the computer: bar entry, hits, blocks, doubles, the must-use-both-dice rule and bearing off. The doubling cube and gammon or backgammon multipliers are left out, so every win counts as one game.',
    },
    {
      q: 'Who rolls first?',
      a: 'You always move first. Roll-to-start and the opening roll are left out to keep each game quick to begin.',
    },
    {
      q: 'What happens if I cannot use both dice?',
      a: 'You must play both numbers when a legal way exists. If only one number can be played you must play that one, and if either can be played alone but not both, you must play the larger one. If nothing can move, the turn passes.',
    },
    {
      q: 'How strong are the computer levels?',
      a: 'Easy picks any legal move. Medium judges each legal move by hits, blocks, blots, progress and checkers off. Hard does the same but also checks how the computer’s best reply would look over all thirty-six rolls, so it can take a little longer to answer.',
    },
  ],
  controls: [
    ['Pick a checker / move', ['←', '→', '↑', '↓'], 'arrows move around the board, Enter picks and moves'],
    ['Roll dice', ['R'], 'or press the Roll dice button'],
    ['Undo this turn', ['U'], 'restores the board to the start of your turn, 3 per game'],
  ],
  meta: { players: '1 player vs computer', time: '5–15 min', offline: true },
  stageMax: '700px',
  js: 'games/backgammon.js',
  css: 'games/backgammon.css',
};
