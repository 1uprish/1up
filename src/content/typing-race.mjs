// Content fragment: Typing Race (typing shelf, order 30).
export default {
  slug: 'typing-race',
  status: 'live',
  category: 'typing',
  order: 30,
  name: 'Typing Race',
  tagline: 'Outrun the bot at 25, 40 or 65 WPM.',
  blurb: 'Race a paced bot across a passage of plain English. Pick 25, 40 or 65 WPM and reach the line first.',
  intro:
    'A straight sprint between you and a bot with a steady pace. Pick the bot: Rookie runs at 25 WPM, Commuter at 40 and Pro at 65. The passage, the clock and the bot all wait for your first keystroke, then it is a race to the end of the line. Wrong keys block you and cost accuracy, so clean typing wins.',
  howTo: [
    'Pick a bot pace: Rookie (25 WPM), Commuter (40) or Pro (65).',
    'Click the passage or just start typing. The clock and the bot start on your first keystroke.',
    'Type each character exactly, capitals and punctuation included. A wrong key is blocked, marked with a red × and counted as a miss.',
    'Press Backspace to clear a marked miss, or simply type the right character to move on.',
    'Reach the end of the passage before the bot does. If the bot reaches the line first, the race is lost.',
    'Example: if the next character is a capital T and you type a lowercase t, the key is blocked and marked as a miss. Type T to continue.',
  ],
  tips: [
    'Accuracy beats bursts. Every wrong key costs a keystroke and leaves your car standing still, so ease off until the letters land cleanly.',
    'Look at the words ahead of the caret, not the one you are typing. Reading a few characters early keeps spaces and capitals automatic.',
    'Move up to Pro only when Commuter feels slow. A clean 55 WPM beats a scrappy 70 that keeps stalling on the same letter.',
  ],
  faq: [
    {
      q: 'How is my WPM calculated?',
      a: 'Your WPM is correct characters ÷ 5 ÷ minutes elapsed since your first keystroke. Progress only comes from characters typed correctly, so your WPM and your position on the track always agree.',
    },
    {
      q: 'What happens when I press the wrong key?',
      a: 'The character you need is marked with a red underline and an ×, your car stays where it is, and the keystroke counts as a miss in your accuracy. Type the right character or press Backspace to clear the mark. You cannot skip a character.',
    },
    {
      q: 'How fast is the bot, exactly?',
      a: 'Rookie averages 25 WPM, Commuter 40 and Pro 65, where 1 WPM is 5 characters per minute. The bot adds a small seeded wobble of about ±20% in bursts of roughly a second, so its average stays on pace while the gap breathes. Hiding the tab pauses both the bot and the clock.',
    },
    {
      q: 'What is saved between visits?',
      a: 'Your best WPM for each bot pace, your wins and races played, and your last chosen pace are stored in this browser only. Nothing is sent anywhere.',
    },
  ],
  controls: [
    ['Type the passage', ['A', 'Z'], 'capitals, spaces and punctuation must match exactly'],
    ['Clear a marked miss', ['Backspace'], 'the next correct character also clears it'],
    ['New race', ['New race'], 'button above the track; the current race is abandoned'],
    ['Change bot pace', ['Rookie', 'Commuter', 'Pro'], 'buttons above the track'],
  ],
  meta: { players: '1 player vs bot', time: '10–40 sec', offline: true },
  stageMax: '680px',
  js: 'games/typing-race.js',
  css: 'games/typing-race.css',
};
