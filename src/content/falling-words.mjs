// Content fragment: Falling Words (typing shelf, order 32).
export default {
  slug: 'falling-words',
  status: 'live',
  category: 'typing',
  order: 32,
  name: 'Falling Words',
  tagline: 'Type fast. Keep the sky clear.',
  blurb: 'Words drop from the top of the field. Type each one before it hits the ground.',
  intro:
    'Words drop from the top of the field and you have one job: clear them before they touch the ground. Start typing a word to lock onto it, finish it to burst it for points, and keep your combo alive. Every six words cleared makes the next level faster and busier. Three words reach the ground and the run is over.',
  howTo: [
    'Press Start or just start typing. The first word drops straight away.',
    'Type the first letter of a falling word to lock on. If two words start alike, the lower one wins.',
    'Finish the word to burst it. Each word scores its length × 10 × combo multiplier; five clean words in a row raise the multiplier, up to ×5.',
    'A wrong letter breaks your lock and your combo. Backspace drops the lock with no penalty.',
    'Every word that touches the danger line costs one of your three lives. Every six words cleared starts a faster level.',
    'Example: typing CAT at a falling CAT scores 3 × 10 = 30 points at ×1, or 60 at ×2.',
  ],
  tips: [
    'Clear the lowest word first. It is the one about to land, and locking the lower word keeps the top of the field from piling up.',
    'Short words are quick points, but long words pay the most. Start a long word early while it is still high up.',
    'Do not panic-type. A wrong letter costs your whole combo, while a calm second to read the field costs nothing.',
  ],
  faq: [
    {
      q: 'How does locking onto a word work?',
      a: 'With nothing locked, the first letter you type picks the falling word nearest the danger line that starts with that letter. Every correct next letter advances the lock; a wrong letter breaks it and resets your combo. Backspace drops the lock without a penalty.',
    },
    {
      q: 'How does scoring work?',
      a: 'Each cleared word scores its length × 10, multiplied by your combo. The multiplier starts at ×1 and rises by one for every five words cleared in a row without a wrong letter or a lost life, up to ×5. A wrong letter or a word hitting the ground resets the combo.',
    },
    {
      q: 'How do levels work?',
      a: 'Every six words cleared starts the next level. Words fall faster, new words arrive sooner and longer words join the list, from three or four letters at level 1 up to ten letters from level 7. The run is endless until your three lives are gone.',
    },
    {
      q: 'Can I pause, and how are WPM and accuracy counted?',
      a: 'Press Esc or Shift+P to pause, and Esc, Shift+P or P to resume; hiding the tab pauses too. Lowercase P is a word letter, so on its own it does not pause a running game. WPM is correct letters ÷ 5 ÷ minutes played, and accuracy is correct letters ÷ all letters typed.',
    },
  ],
  controls: [
    ['Lock and clear a word', ['A', 'Z'], 'the first letter locks the lowest matching word'],
    ['Drop a lock', ['Backspace'], 'no penalty'],
    ['Pause / resume', ['Esc', 'Shift+P'], 'also pauses when the tab is hidden'],
    ['Restart', ['Restart'], 'button above the field'],
  ],
  meta: { players: '1 player', time: '2–5 min', offline: true },
  stageMax: '600px',
  js: 'games/falling-words.js',
  css: 'games/falling-words.css',
};
