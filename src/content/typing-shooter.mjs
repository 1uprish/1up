// Content fragment: Typing Shooter (typing shelf, order 31).
export default {
  slug: 'typing-shooter',
  status: 'live',
  category: 'typing',
  order: 31,
  name: 'Typing Shooter',
  tagline: 'Type to shoot. Keep the words off the line.',
  blurb: 'An arcade typing shooter: blast descending words out of the sky before they reach your base line.',
  intro:
    'A steady stream of enemy ships drifts down from the top of the field, each carrying a word. Type a word\'s first letter to lock on, keep typing to fire, and the ship breaks apart on the last letter. Every eight words cleared speeds up the next wave and brings longer words. You have three lives; every word that reaches the base line costs one.',
  howTo: [
    'Type any letter to launch. A first letter locks onto the lowest enemy whose word starts with that letter.',
    'Keep typing the rest of the word. Each correct letter fires; the last letter destroys the ship.',
    'A wrong letter breaks your lock and resets your combo. Backspace drops the lock without a penalty.',
    'Each destroyed word scores its length × 10 × combo multiplier. Five clean words in a row raise the multiplier, up to ×5.',
    'Every word that reaches the base line costs one of your three lives. Every eight words cleared starts a faster wave.',
    'Example: typing CAT at a ship labelled CAT scores 3 × 10 = 30 points at ×1, or 60 at ×2.',
  ],
  tips: [
    'Read the lowest word first. It is closest to the line, and the game locks onto the most urgent match when two enemies share a first letter.',
    'Do not rush the last letter. A wrong key breaks the lock and wipes a combo that took five clean words to build.',
    'Use Backspace when you lock the wrong ship. Dropping a lock costs nothing, while a wrong letter costs your combo.',
    'Long words are worth the most, but shoot them early. A nine-letter word near the top is a gift; one near the line is a trap.',
  ],
  faq: [
    {
      q: 'How does lock-on work?',
      a: 'With no lock, the first letter you type picks the enemy nearest the base line whose word starts with that letter. While locked, each correct next letter advances the prefix; a wrong letter breaks the lock and resets your combo. Backspace also drops the lock, with no penalty.',
    },
    {
      q: 'How is scoring calculated?',
      a: 'Each destroyed word scores its length × 10, multiplied by your combo. The multiplier starts at ×1 and rises by one for every five words in a row cleared without a wrong letter or a lost life, up to ×5. A wrong letter or a word reaching the line resets the combo to zero.',
    },
    {
      q: 'How do waves work?',
      a: 'Every eight words you clear starts a new wave. Each wave makes enemies descend a little faster, spawn a little sooner and allows longer words, from three or four letters in wave 1 up to nine letters from wave 6. The run is endless until your three lives are gone, and your best score is kept in this browser only.',
    },
    {
      q: 'Is there a pause?',
      a: 'Yes. Press Esc or Shift+P to pause, and Esc, Shift+P or P to resume. Lowercase P is a letter you need for words, so on its own it does not pause a running game. Switching tabs pauses automatically.',
    },
  ],
  controls: [
    ['Lock and shoot', ['A', 'Z'], 'type a word\'s letters; the first letter locks the lowest matching enemy'],
    ['Drop a lock', ['Backspace'], 'no penalty, combo stays'],
    ['Pause / resume', ['Esc', 'Shift+P'], 'also pauses when the tab is hidden'],
    ['Restart', ['Restart'], 'button above the field; starts a fresh run'],
  ],
  meta: { players: '1 player', time: '2–5 min', offline: true },
  stageMax: '600px',
  js: 'games/typing-shooter.js',
  css: 'games/typing-shooter.css',
};
