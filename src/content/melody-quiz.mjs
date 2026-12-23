export default {
  slug: 'melody-quiz',
  status: 'live',
  category: 'music',
  order: 5,
  name: 'Melody Quiz',
  tagline: 'Hear the tune, name the tune, keep the streak alive.',
  blurb: 'Name fifteen original 8-bit melodies from four choices. Build a streak and save your best round.',
  intro:
    'Melody Quiz plays fifteen short 8-bit tunes, one at a time, and asks you to name each one from four choices. Every melody is an original piece synthesized in your browser with square and triangle waves. A round covers all fifteen tunes: a correct answer builds your streak and a miss resets it. Your best streak and best round are saved locally.',
  howTo: [
    'Press Start quiz. A short 8-bit melody plays, and the next question loads once you answer and move on.',
    'Pick the tune name from the four choices. Click or tap a choice, or press 1 to 4 on the keyboard.',
    'A correct answer adds one to your streak. A wrong answer resets the streak to zero and shows you the right name.',
    'Press Replay or R to hear the melody again before answering. A round ends after all fifteen tunes and shows your best streak and best round.',
    'Example: the first melody plays and you press R to hear it again. You recognise it as Sunrise Arcade and choose that name. The streak goes to 1, the button reads Next melody, and Enter moves on.',
  ],
  tips: [
    'The first two or three notes usually give the shape away. Listen once all the way through before you reach for Replay.',
    'Replay is free and unlimited, so use it on any tune that sounds close and protect your streak.',
    'All fifteen melodies are original, so there are no famous songs to fall back on. Learn each name from its opening notes.',
  ],
  faq: [
    {
      q: 'Are these famous songs?',
      a: 'No. All fifteen melodies are original pieces written for this game and synthesized live with WebAudio. You learn their names as you play.',
    },
    {
      q: 'Do I need sound on?',
      a: 'Yes, the quiz is about listening. If the header sound toggle is off, the status line reminds you and Replay still runs the timed round so you can turn sound back on and replay it.',
    },
    {
      q: 'How is the best score saved?',
      a: 'Your longest streak and most correct answers in a single round are saved in this browser, along with how many rounds you have finished. A round in progress starts again from question 1 after a reload.',
    },
    {
      q: 'What happens if I switch tabs while a melody plays?',
      a: 'Playback stops when the page is hidden. Press Replay or R when you return to hear the tune again, then answer as normal.',
    },
  ],
  controls: [
    ['Answer', ['1', '2', '3', '4'], 'or click / tap a choice'],
    ['Replay the melody', ['R'], 'or use the Replay button'],
    ['Move on', ['Enter'], 'when the Next melody button has focus'],
    ['Start the quiz', ['Space'], 'when no button is focused'],
  ],
  meta: { players: '1 player', time: '2–4 min', offline: true },
  stageMax: '480px',
  js: 'games/melody-quiz.js',
  css: 'games/melody-quiz.css',
};
