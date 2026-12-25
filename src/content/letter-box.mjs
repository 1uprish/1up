export default {
  slug: 'letter-box',
  status: 'live',
  category: 'word',
  order: 1,
  name: 'Letter Box',
  tagline: 'Three linked words from the letters around the box.',
  blurb: 'Build a chain of three words from the letters around the box. Each word starts with the last letter before it.',
  intro:
    'Letter Box is a word-chain puzzle. Twelve letter tiles sit around a square box, and each box hides three linked words made from those letters only. Type the first word, then each next word must begin with the last letter of the word before it. Clear all three to finish the box. There are 48 boxes, up to 3 hints per box when you need a nudge, and 3 undos per box.',
  howTo: [
    'Tap the letters around the box, or type on your keyboard, to build a word. Delete removes the last letter and Enter word checks it.',
    'Every word must use only the letters around the box, never more copies of a letter than are shown.',
    'The first slot shows the opening letter of word one. Each later word must begin with the last letter of the word before it, and that first letter is filled in for you.',
    'Clear all three words to finish the box. Hint reveals one more letter of the current word, up to 3 hints per box. Undo takes back the last solved word, up to 3 times per box.',
    'Example: with the answers push, hung and gods, type PUSH first. HUNG starts with the H that PUSH ends with, and GODS starts with the G that HUNG ends with.',
  ],
  tips: [
    'Say the chain out loud as you go: the last letter of one word is the first letter of the next.',
    'If a word feels close, check the letter it ends on. A wrong ending leaves the next slot with no obvious start.',
    'Keep Hint for a stuck ending. One revealed letter often points to the whole word.',
  ],
  faq: [
    {
      q: 'How many boxes are there?',
      a: '48 boxes, each with three words. After box 48, Next box returns to box 1. Your current box, hints and undo count are saved in this browser.',
    },
    {
      q: 'Can I use any English word?',
      a: 'No. Each box has exactly three answers in a set order, so a real word that is not one of the three is not accepted. Hint reveals letters from the answer, up to 3 per box.',
    },
    {
      q: 'Can I undo, and how many hints do I get?',
      a: 'Undo takes back the last solved word, up to 3 times per box, and the count resets on a new box. Hints are limited to 3 per box; the button shows how many are left and disables at zero. Hints used are counted in the results.',
    },
    {
      q: 'What happens if I tap a letter by mistake?',
      a: 'Delete removes the last letter, and Escape clears the whole word. Backspace on a keyboard does the same as Delete.',
    },
  ],
  controls: [
    ['Type a letter', ['A', '–', 'Z'], 'or tap the letters around the box'],
    ['Delete or clear the word', ['Backspace', 'Esc'], 'or use the Delete button'],
    ['Check the word', ['Enter'], 'or use the Enter word button'],
    ['Undo, Hint, Next box', ['U', 'H', 'N'], 'buttons sit on the panel'],
  ],
  meta: { players: '1 player', time: '3–8 min', offline: true },
  stageMax: '420px',
  js: 'games/letter-box.js',
  css: 'games/letter-box.css',
};
