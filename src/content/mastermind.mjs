export default {
  slug: 'mastermind', status: 'live', category: 'puzzle', order: 14, name: 'Mastermind',
  tagline: 'Crack the four-peg code in ten guesses.',
  blurb: 'Guess the hidden four-colour code. Every guess tells you how many pegs are exact and how many are right but misplaced.',
  intro: 'Mastermind is the original code-breaking game. A secret code of four pegs is chosen from six colours, and repeats are allowed. Each guess you make is scored with exact pegs for every peg in the right place and misplaced pegs for every peg that is the right colour in the wrong place. Use the feedback to narrow down the code in ten guesses or fewer.',
  howTo: [
    'Tap a colour in the palette or press 1 to 6 to add a peg to your guess. Backspace removes the last peg.',
    'Press Guess or Enter to submit four pegs. Colours may repeat.',
    'Exact pegs ● mean a peg is the right colour in the right spot. Misplaced pegs ○ mean the right colour in the wrong spot.',
    'Crack the code within ten guesses to win. Fewer guesses is a better result.',
    'Example: if the code is Red, Red, Blue, Green and you guess Red, Blue, Red, Yellow, you get one exact peg (the first Red) and two misplaced pegs (Blue and the second Red).',
  ],
  tips: ['Start with several different colours to learn which ones are in the code before worrying about positions.', 'If a guess gets four misplaced pegs, every colour is right and only the order is wrong.', 'When one colour scores nothing, cross it off and focus your next guesses on the remaining colours.'],
  faq: [{ q: 'How is the score worked out?', a: 'Exact matches are counted first. Misplaced pegs are then counted for each remaining guess peg whose colour appears elsewhere in the code, up to the number of copies in the code.' }, { q: 'Can colours repeat in the code?', a: 'Yes. Any of the six colours can appear zero to four times in the secret code.' }, { q: 'Is my best result saved?', a: 'Yes. Your fewest-guesses best score and a game in progress are saved in this browser.' }],
  controls: [['Add a colour', ['1', '6'], 'or click / tap a palette colour'], ['Remove last peg', ['Backspace'], 'or press Delete'], ['Submit guess', ['Enter'], 'or the Guess button']],
  meta: { players: '1 player', time: '2–6 min', offline: true }, stageMax: '400px', js: 'games/mastermind.js', css: 'games/mastermind.css',
};
