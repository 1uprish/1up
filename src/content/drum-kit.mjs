export default {
  slug: 'drum-kit',
  status: 'live',
  category: 'music',
  order: 1,
  name: 'Drum Kit',
  tagline: 'Eight pads, one beat. Play free or follow the challenge.',
  blurb: 'Tap eight synthesized drum pads or take the 16-step beat challenge. No audio files, just WebAudio.',
  intro:
    'Drum Kit is a small playable kit built entirely from browser WebAudio. Tap or type eight drum sounds in free play, or start the beat challenge and hit the highlighted pad on each step. The sounds are synthesized in your browser, so the game loads instantly and works offline. Your best challenge score is saved locally.',
  howTo: [
    'Tap any pad or press its keyboard key to play that drum sound. Free play has no score and no fail state.',
    'Press Start challenge to begin a 16-step beat. One pad lights up on each step.',
    'Hit the lit pad before the next step arrives. A correct hit scores points and builds a combo; a miss or a wrong pad breaks the combo.',
    'After 16 steps the challenge ends and your score is saved as your best.',
    'Example: if the Kick pad lights up, tap Kick or press Q before the next step. The step counter moves from 1/16 to 2/16 and the score goes up by 10.',
  ],
  tips: [
    'Use the keyboard: Q W E R on the top row and A S D F below map to the same eight pads as the buttons.',
    'In the challenge, watch the pad rather than the step counter. The next pad lights up as soon as you hit or miss the current one.',
    'Start with free play to learn the sound of each pad before chasing a combo.',
  ],
  faq: [
    { q: 'Does the game use audio files?', a: 'No. Every drum sound is generated with the WebAudio API in your browser, so there is nothing to download.' },
    { q: 'Can I mute it?', a: 'Yes. Use the sound toggle in the header. The pads still light up when muted.' },
    { q: 'Is the challenge timed?', a: 'Each step lasts a little over half a second. Miss it and the next step moves on without you.' },
  ],
  controls: [
    ['Play a pad', ['Q', 'W', 'E', 'R', 'A', 'S', 'D', 'F'], 'or click / tap the pads'],
    ['Start challenge', ['Start challenge'], 'plays 16 steps against the clock'],
  ],
  meta: { players: '1 player', time: '1–3 min', offline: true },
  stageMax: '560px',
  js: 'games/drum-kit.js',
  css: 'games/drum-kit.css',
};
