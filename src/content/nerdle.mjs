// Content fragment: Nerdle (live, number shelf).
export default {
  slug: 'nerdle',
  status: 'live',
  category: 'puzzle',
  order: 7,
  name: 'Nerdle',
  tagline: 'The daily equation, six guesses deep.',
  blurb: 'Guess a hidden eight-character equation in six tries. Every guess has to be real maths.',
  intro:
    'Nerdle is a daily arithmetic puzzle: the hidden answer is a complete equation of exactly eight characters, made from digits, operators and one equals sign. You get six tries, and every guess must itself be a true equation, so the puzzle rewards reading a sum as carefully as reading a word. Tiles turn green, purple or grey after each try. A new daily equation arrives at local midnight, with unlimited practice alongside it.',
  howTo: [
    'Enter an equation of exactly eight characters using digits, + − × ÷ and one =, then press Enter. The right side must be a plain whole number with no leading zero.',
    'Every guess must be a true equation under normal order of operations: × and ÷ before + and −, left to right for ties.',
    'Green means the symbol is in the right spot, purple means it appears elsewhere in the equation, grey means the equation does not use it. Each tile also shows ✓, ↔ or ✕.',
    'Solve in six guesses or fewer. A guess that is not a valid equation shakes and does not cost a try.',
    'Return after local midnight for a new daily equation, or switch to Practice for unlimited equations.',
    'Example: if the answer is 12+35=47 and you guess 21+35=56, the +, 3, 5 and = turn green, the 2 and 1 turn purple, and the last 5 and 6 turn grey.',
  ],
  tips: [
    'Open with an equation that tests common digits and two different operators, such as 12+35=47 or 3+6*8=51.',
    'The right side is always one plain number, so the position of = and the length of the answer narrow the equation quickly.',
    'Repeated symbols are scored by count: a digit or operator only turns purple as many times as it appears in the hidden equation.',
  ],
  faq: [
    {
      q: 'What counts as a valid guess?',
      a: 'An equation of exactly eight characters with one equals sign, a whole number on the right and no leading zeros. The left side uses digits and +, −, × or ÷, and it must come out equal to the number on the right, with no division by zero. Working is done exactly, so 9/6×8=12 and 2-10+9=1 are both accepted guesses.',
    },
    {
      q: 'What does accepting commutative answers mean?',
      a: 'If your guess uses the same numbers, the same operators and the same answer as the hidden equation, and only reorders terms joined by +, −, × or ÷, it wins. For example, 20+10=30 solves an answer of 10+20=30, and the row is rewritten in the hidden order. A different arrangement such as 6-30/5=0 versus 5-30/6=0 does not count.',
    },
    {
      q: 'Do Practice games count towards my stats?',
      a: 'No. Played, win percentage, streak and the 1–6 guess distribution only count Daily games, so your streak reflects days you solved. Practice keeps its own count of equations solved and never repeats the previous one.',
    },
    {
      q: 'When does the daily puzzle change?',
      a: 'At local midnight on your device. The daily equation is drawn from a shuffled cycle of 8,500 equations keyed to the date, so everyone gets the same puzzle and no equation repeats until the whole list has been used. Reloading or returning later the same day brings back the same puzzle and your progress in it.',
    },
    {
      q: 'Which equations can be the hidden answer?',
      a: 'Answers come from a bundled list of 8,500 equations. They follow Nerdle’s answer rules (no leading zeros, no lone zero or negative numbers) and are a little stricter: a zero is never used as an operand on the left, and every step of the working stays a non-negative whole number, so an answer never relies on a fraction mid-way. Guesses are more forgiving, so 9/6×8=12 and 2-10+9=1 are both accepted.',
    },
  ],
  controls: [
    ['Type digits and operators', ['0–9', '+', '−', '×', '÷', '='], 'or click the keypad'],
    ['Submit the guess', ['Enter'], ''],
    ['Delete a symbol', ['Backspace'], ''],
    ['Switch mode', ['Daily', 'Practice'], 'buttons above the board'],
  ],
  meta: { players: '1 player', time: '2–5 min', offline: true },
  stageMax: '720px',
  js: 'games/nerdle.js',
  css: 'games/nerdle.css',
};
