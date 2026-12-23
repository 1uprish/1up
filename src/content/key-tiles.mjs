export default {
  slug: 'key-tiles',
  status: 'live',
  category: 'music',
  order: 1,
  name: 'Key Tiles',
  tagline: 'Tap the falling keys as they cross the line.',
  blurb: 'Tap falling tiles in four lanes to play six original melodies. Chase combos, accuracy and high scores.',
  intro:
    'Key Tiles is a four-lane piano-style tapper with six short original melodies synthesised in your browser. Tiles drop down the lanes and you tap each one as it crosses the hit line: D F J K on a keyboard, or the lane on screen. Precise taps score more and build a combo. Miss a tile or tap an empty lane and you lose one of your three lives.',
  howTo: [
    'Pick one of the six melodies from the row above the board, then press Start or Space. A short count-in leads into the first tile.',
    'Tiles fall down four lanes. Tap a lane as its tile reaches the hit line: D F J K or 1 to 4 on a keyboard, the arrow keys, or the lane on screen.',
    'A tap near the line scores Perfect or Good and adds to your combo. Each tile you hit plays its note, so a clean run plays the whole melody.',
    'A missed tile or a tap on an empty lane breaks the combo and costs one of your three lives. Finish the melody or run out of lives to see your result and saved best score.',
    'Example: press D as the tile with the circle reaches the line. It scores Perfect, the combo goes to 1, and the first note of the melody plays.',
  ],
  tips: [
    'Watch the hit line, not the top of the lanes. Every tile takes about two seconds to fall from the top to the line.',
    'A steady run of Perfects builds the combo bonus on every tile, worth up to 50 extra points.',
    'Rest one finger on each of the middle two lanes on a phone. On a keyboard, D F J K keeps each finger on its own lane.',
  ],
  faq: [
    {
      q: 'How many melodies are there?',
      a: 'Six. Each has its own tempo, key and tile pattern, lasts between 10 and 15 seconds, and keeps its own best score in this browser.',
    },
    {
      q: 'Do I need to play with sound?',
      a: 'No. Use the sound toggle in the header and the tiles still fall, score and judge taps silently. With sound on, every tile you hit plays its note.',
    },
    {
      q: 'What counts as a miss?',
      a: 'A tile that passes the line without a tap, or a tap on a lane when no tile is within reach, costs one life and resets the combo. The run ends at zero lives.',
    },
    {
      q: 'Are there audio files?',
      a: 'No. The melodies, notes and beat ticks are generated with the WebAudio API in your browser, so the game adds no downloads and works offline.',
    },
  ],
  controls: [
    ['Hit lane 1 to 4', ['D', 'F', 'J', 'K'], 'or number keys 1 to 4, arrow keys, or tap the lane'],
    ['Start, pause or resume', ['Space'], 'or use the button above the board'],
    ['Restart melody', ['R'], 'starts the current melody again'],
  ],
  meta: { players: '1 player', time: '1–3 min', offline: true },
  stageMax: '340px',
  js: 'games/key-tiles.js',
  css: 'games/key-tiles.css',
};
