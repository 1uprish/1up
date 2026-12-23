export default {
  slug: 'rhythm-tap',
  status: 'live',
  category: 'music',
  order: 2,
  name: 'Rhythm Tap',
  tagline: 'Four lanes, six beats, one clean run.',
  blurb: 'Catch falling notes in four lanes across six original WebAudio beats. Chase combos and accuracy.',
  intro:
    'Rhythm Tap is a four-lane rhythm game with six short original beats, all synthesized in your browser. Notes fall towards the hit line; tap the matching lane as each one lands to score points, build a combo and raise your accuracy. Every beat keeps its own best score, so there is always a next run to chase.',
  howTo: [
    'Pick one of the six beats from the beat row, then press Start or Space. A three-beat count leads into the first note.',
    'Notes drop down four lanes. Hit a lane as its note crosses the line: D F J K on the keyboard, the arrow keys, or tap the lane under the note.',
    'A hit lands as Perfect or Good and adds to your score and combo. A note that slips past the line is a miss and breaks the combo.',
    'Each beat ends after its last note and shows your score, accuracy and highest combo. Your best score for every beat is saved in this browser.',
    'Example: press D as a note reaches the line in the first lane. It lands as Perfect, the combo goes to 1, and accuracy stays at 100 per cent.',
  ],
  tips: [
    'Watch the hit line rather than the top of the lanes. Notes near the top are still about a second away.',
    'Combo adds bonus points on every hit, so a steady run with no misses beats risky saves.',
    'Good hits count 60 per cent towards accuracy. Wait for the note to reach the line instead of tapping early.',
  ],
  faq: [
    {
      q: 'How is accuracy worked out?',
      a: 'Perfect hits count 100 per cent and Good hits count 60 per cent, averaged over every note in the beat. Misses count as zero.',
    },
    {
      q: 'Does the game use audio files?',
      a: 'No. The beats, backing drums and hit sounds are generated live with WebAudio, so the game stays small and works offline.',
    },
    {
      q: 'Can I play without sound?',
      a: 'Yes. Use the sound toggle in the header. Notes still fall and score when muted, so you can play silently.',
    },
    {
      q: 'What happens if I reload during a beat?',
      a: 'A beat in progress starts over, but your best scores and selected beat are kept. The game pauses itself if you switch tabs.',
    },
  ],
  controls: [
    ['Hit lane 1 to 4', ['D', 'F', 'J', 'K'], 'or arrow keys, or tap the lane'],
    ['Start, pause or resume', ['Space'], 'or use the button above the lanes'],
    ['Restart the beat', ['R'], 'starts the current beat again'],
  ],
  meta: { players: '1 player', time: '1–3 min', offline: true },
  stageMax: '400px',
  js: 'games/rhythm-tap.js',
  css: 'games/rhythm-tap.css',
};
