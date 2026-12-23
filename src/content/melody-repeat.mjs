export default {
  slug: 'melody-repeat',
  status: 'live',
  category: 'music',
  order: 4,
  name: 'Melody Repeat',
  tagline: 'Listen once, play it back, then one note longer.',
  blurb: 'Listen to a growing melody and replay it on an eight-key keyboard. Three levels, best streak saved.',
  intro:
    'Melody Repeat is a listen-and-repeat game played on an eight-key keyboard running from C up to the C above it. The game plays a short melody on the keys and you play it back. Every round adds one more note to the same tune, so the melody keeps growing until a wrong key ends the run. Three difficulty levels set the starting length and playback speed.',
  howTo: [
    'Pick a level: Easy starts with 3 notes and slower playback, Normal with 4, and Hard with 5 at a faster pace.',
    'Press Start. Watch and listen as the keys light up one by one. The pips above the keys fill as each note plays.',
    'When the status says it is your turn, play the melody back in the same order with the on-screen keys or the keyboard keys A S D F G H J K.',
    'Complete the melody and the next round adds one more note to the end. A wrong key ends the run. Your longest completed melody is saved for each level.',
    'Example: on Easy the first melody is C, E, G. When the keys stop lighting, press A, D, G. The round is complete and the next melody adds a fourth note, which you then replay with the other three.',
  ],
  tips: [
    'Say the note names to yourself as they light up, or hum the shape of the tune as it climbs and falls.',
    'The melody only grows at the end, so the first notes stay the same from round to round. Focus on remembering the newest one.',
    'The pips show how many notes you have replayed. In free play the keys still make their notes, so you can warm up before pressing Start.',
  ],
  faq: [
    {
      q: 'How do the difficulty levels differ?',
      a: 'Easy melodies start at 3 notes and play at a slower pace, Normal starts at 4 notes, and Hard starts at 5 notes with faster playback and repeated notes allowed.',
    },
    {
      q: 'Can I play without sound?',
      a: 'Yes. The melody still lights up the keys one at a time, so you can follow it by sight. Sound makes the tune easier to hold in your head, though.',
    },
    {
      q: 'Is my streak saved if I reload the page?',
      a: 'Your longest completed melody is saved for each level and overall. A melody in progress starts again from round 1 after a reload. If you switch tabs during playback, the round restarts its melody when you come back.',
    },
    {
      q: 'Does the game use audio files?',
      a: 'No. Every key is a synthesized tone built with WebAudio, so there is nothing to download and the game works offline.',
    },
  ],
  controls: [
    ['Play a note or repeat the melody', ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K'], 'or tap / click the keys on screen'],
    ['Start or restart', ['Space'], 'or use the Start button'],
  ],
  meta: { players: '1 player', time: '1–5 min', offline: true },
  stageMax: '500px',
  js: 'games/melody-repeat.js',
  css: 'games/melody-repeat.css',
};
