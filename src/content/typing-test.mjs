// Content fragment: Typing Speed Test (typing shelf, order 10).
export default {
  slug: 'typing-test',
  status: 'live',
  category: 'typing',
  order: 10,
  name: 'Typing Speed Test',
  tagline: 'Fifteen, thirty or sixty seconds. Find your real WPM.',
  blurb: 'A clean timed typing test: common English words for 15, 30 or 60 seconds, with WPM, accuracy and errors.',
  intro:
    'A timed typing test with no clutter and no gimmicks. Pick 15, 30 or 60 seconds, rest your fingers on the keys and type the stream of common English words as quickly and cleanly as you can. The clock starts on your first letter. When time runs out you get your net WPM, accuracy, character count and a saved best for each length.',
  howTo: [
    'Pick a length: 15, 30 or 60 seconds. The default is 30.',
    'Click the words or just start typing. The countdown begins with your first letter.',
    'Type each word in lowercase and press Space to move to the next one. Wrong letters get a red wavy underline and an × mark.',
    'Use Backspace to fix a mistake. It steps back through earlier words too.',
    'When the timer hits zero, read your WPM, accuracy and character count, then go again or change the length.',
    'Example: typing 25 correct characters in 15 seconds gives 20 WPM, because 25 ÷ 5 = 5 words and 5 × 4 = 20.',
  ],
  tips: [
    'Accuracy comes first. A wrong letter costs you a keystroke and gains nothing, so slow down until clean words feel automatic.',
    'Aim for a steady rhythm instead of bursts. The clock rewards characters typed correctly, not how hard you hit the keys.',
    'Fix a mangled word with Backspace instead of pushing on. A space only counts when the word before it was typed exactly right.',
  ],
  faq: [
    {
      q: 'How is WPM calculated?',
      a: 'Net WPM = correct characters ÷ 5 ÷ minutes elapsed. Every correctly typed letter counts, and so does a space after a word you finished exactly right. A wrong letter, an extra letter or a space after an incomplete word counts as an incorrect character and adds nothing. In 15-second mode the same formula uses 0.25 minutes, which scales the score up fourfold.',
    },
    {
      q: 'How is accuracy calculated?',
      a: 'Accuracy = correct keystrokes ÷ total keystrokes. Every letter and space key you press is counted, so a mistake you later backspace and fix still costs one wrong keystroke. Backspace itself is not counted as a keystroke.',
    },
    {
      q: 'What happens if I make a mistake?',
      a: 'The wrong letter is marked with a red wavy underline and a small × underneath, and the space after that word only counts once the word is exactly right. Correct letters still count; a wrong or extra letter never does. Press Space to skip on and leave it wrong, or use Backspace to go back and fix it, even after you have moved to the next word.',
    },
    {
      q: 'Are my best scores saved?',
      a: 'Yes. The best WPM for each length (15, 30 and 60 seconds) is stored in this browser only, with no account needed. Your last chosen length is remembered too.',
    },
  ],
  controls: [
    ['Type the words', ['A', 'Z'], 'lowercase letters; mistakes and extra letters are marked'],
    ['Next word', ['Space'], 'also leaves the current word as it stands'],
    ['Fix a mistake', ['Backspace'], 'steps back through earlier words as well'],
    ['Restart while typing', ['Tab'], 'or use the Restart button; Shift+Tab leaves the words'],
  ],
  meta: { players: '1 player', time: '15–60 sec', offline: true },
  stageMax: '640px',
  js: 'games/typing-test.js',
  css: 'games/typing-test.css',
};
