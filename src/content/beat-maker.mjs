export default {
  slug: 'beat-maker',
  status: 'live',
  category: 'music',
  order: 3,
  name: 'Beat Maker',
  tagline: 'Four tracks, sixteen steps, a loop that never argues.',
  blurb: 'Program a 16-step loop across kick, snare, hat and bass, set the tempo and save three patterns.',
  intro:
    'Beat Maker is a 16-step loop sequencer with four synthesized tracks: kick, snare, hat and bass. Tap cells to switch steps on and off, drag the tempo between 60 and 180 BPM, and flip between three saved patterns while the loop runs. Every sound is built with WebAudio in your browser, so there are no samples and nothing to download.',
  howTo: [
    'Tap cells in the grid to switch steps on or off. Rows are tracks (kick, snare, hat, bass) and columns are the sixteen steps of the loop.',
    'Press Play or Space to start the loop. The playhead column is outlined in orange and the step counter runs from 1 to 16.',
    'Use the tempo buttons or slider to set the speed anywhere between 60 and 180 BPM. The loop picks up the new tempo on the next step.',
    'Switch between patterns A, B and C to try ideas while the loop plays. Each pattern keeps its own steps and tempo, and all three are saved in this browser.',
    'Example: switch to pattern B, tap the kick cells at steps 1, 7 and 9, then press Play. Kick, hat and bass play the starter groove from pattern A until you program the other tracks in B.',
  ],
  tips: [
    'Kick on beats 1 and 3 with snare on beats 2 and 4 is the classic backbeat. Steps 1, 5, 9 and 13 are the four beats of the bar.',
    'Change one cell at a time while the loop runs and listen to what each step adds.',
    'Program pattern A as a verse groove and pattern B as a busier fill, then switch between them live.',
  ],
  faq: [
    {
      q: 'Does Beat Maker use samples or audio files?',
      a: 'No. Kick, snare, hat and bass are synthesized with WebAudio oscillators and filtered noise, so the sequencer works offline with no downloads.',
    },
    {
      q: 'How many patterns can I save?',
      a: 'Three: A, B and C. Each stores its own 16 steps per track and its own tempo. Changes save automatically in this browser, so they are still there after a reload.',
    },
    {
      q: 'What does the bass track play?',
      a: 'Bass plays a fixed four-note riff in C that moves with the step position, so every cell you switch on lands on a note that fits the bar.',
    },
    {
      q: 'What happens if I switch tabs while a loop is playing?',
      a: 'Playback stops when the page is hidden so the loop never drifts or piles up notes. Press Play to start it again from step 1.',
    },
  ],
  controls: [
    ['Play or stop the loop', ['Space', 'P'], 'or the Play button'],
    ['Set the tempo', ['←', '→'], 'when the tempo slider is focused, or use the − and + buttons'],
    ['Toggle a step', ['Tab'], 'to a cell and press Space or Enter, or click / tap it'],
  ],
  meta: { players: '1 player', time: '2–10 min', offline: true },
  stageMax: '540px',
  js: 'games/beat-maker.js',
  css: 'games/beat-maker.css',
};
