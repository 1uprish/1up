// Content fragment: Alphabet Drill (typing shelf, order 20).
export default {
  slug: 'alphabet-drill',
  status: 'live',
  category: 'typing',
  order: 20,
  name: 'Alphabet Drill',
  tagline: 'Race A to Z, then settle into the home row.',
  blurb: 'Two keyboard drills: race through A to Z for a best time, or practise home-row phrases at your own pace.',
  intro:
    'Two short keyboard drills. In the speed drill you type the alphabet from A to Z as fast as you can; the clock starts on your first key. In home-row practice you type short phrases built only from A S D F G H J K L and ;, with live WPM, accuracy and no time pressure. An on-screen keyboard shows which key comes next.',
  howTo: [
    'Pick a mode: Speed drill (A to Z against the clock) or Home row (phrases at your own pace).',
    'Speed drill: press the letter shown, or tap it on the on-screen keyboard. The timer starts on your first keypress.',
    'A wrong key shakes the letter and adds an error. The letter stays until you press the right one.',
    'Home row: type each phrase exactly. Use Backspace to fix a slip, or Next phrase to move on.',
    'When you finish the alphabet, read your time and errors and check whether you set a new clean or any best.',
    'Example: if the screen shows F and you press G, the F shakes and an error is added. Press F next to move on to G.',
  ],
  tips: [
    'Do not chase the big letter with your eyes. Keep your fingers resting on A S D F and J K L ; and let each finger find its own key.',
    'In the speed drill, a wrong key costs time and adds an error, so a calm, even rhythm usually beats a frantic start.',
    'In home-row practice, one clean phrase in a row is worth more than a fast messy one: accuracy keeps the streak alive.',
  ],
  faq: [
    {
      q: 'What counts as an error in the speed drill?',
      a: 'Any character key that is not the next letter in the alphabet: a wrong letter, a number, punctuation or the space bar. Shift, Ctrl, Alt, Tab, Enter, Backspace and the arrow keys are ignored, so an accidental Shift or Caps Lock press costs nothing.',
    },
    {
      q: 'What is the difference between best clean and best any time?',
      a: 'Best clean is the fastest run with zero errors. Best any is the fastest run whatever the error count. A run with mistakes can set your best any time, but only a run with zero errors can set the best clean time.',
    },
    {
      q: 'How do WPM, accuracy and streaks work in home-row practice?',
      a: 'WPM = correctly typed characters in the phrase ÷ 5 ÷ minutes since your first key, and accuracy = correct keystrokes ÷ all keystrokes in the phrase. A phrase finished with no wrong keystrokes extends your streak; finishing or skipping a phrase you have already mistyped resets it to zero.',
    },
    {
      q: 'Can I play on a phone or tablet?',
      a: 'Yes. Tap the on-screen QWERTY keys to play either mode, including Space and Backspace, or type on a physical keyboard. The best clean time, best any time, best accuracy and best streak are saved in this browser only.',
    },
  ],
  controls: [
    ['Speed drill: type the shown letter', ['A', 'Z'], 'or tap it on the on-screen keyboard'],
    ['Home row: type the phrase', ['A', 'S', 'D', 'F', 'J', 'K', 'L', ';'], 'plus G and H, and Space between words'],
    ['Fix a slip (home row)', ['Backspace']],
    ['Start a new phrase (home row)', ['Next phrase'], 'button in the practice area'],
  ],
  meta: { players: '1 player', time: '1–3 min', offline: true },
  stageMax: '560px',
  js: 'games/alphabet-drill.js',
  css: 'games/alphabet-drill.css',
};
