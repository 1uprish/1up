// Content fragment for battleship. Loaded by src/site.config.mjs.
export default {
  slug: 'battleship',
  status: 'live',
  category: 'board',
  order: 27,
  name: 'Battleship',
  tagline: 'Hunt, hit and sink the enemy fleet.',
  blurb: 'Hide your fleet, call out coordinates and sink five ships before the computer finds yours.',
  intro:
    'Battleship is the classic two-player hunt on a 10×10 sea grid. You and the computer each hide a fleet of five ships (Carrier, Battleship, Cruiser, Submarine and Destroyer), then take turns firing at single squares. A hit is reported straight away, and a ship goes down when every one of its squares has been hit. Sink all five enemy ships first to win.',
  howTo: [
    'Check your randomly placed fleet, press Randomize if you want a fresh layout, then press Start battle.',
    'Click or tap a square on Enemy waters (or move with the arrow keys and press Enter) to fire one shot.',
    'Misses leave a dot, hits leave a solid cross, and a sunk ship fills in with a ring and is named in the status line.',
    'The computer fires back after every shot. Sink all five enemy ships before it sinks all five of yours.',
    'Example: a shot at B4 that hits nothing leaves a dot. A hit stays as a cross, and when every square of a ship is hit, that ship is named and sunk.',
  ],
  tips: [
    'After a hit, work along the same row or column instead of scattering shots. Two hits in a line show you which way the ship runs.',
    'A ship is only named when it sinks, so count the hits in a run of squares to guess whether you are chasing the Carrier or the Destroyer.',
    'The computer knows the rules, not your fleet. Watch where it fires next to its hits and use your own fleet screen to see which of your ships is under attack.',
  ],
  faq: [
    {
      q: 'What ships are in each fleet?',
      a: 'Carrier (5 squares), Battleship (4), Cruiser (3), Submarine (3) and Destroyer (2), 17 squares in total, placed horizontally or vertically with no overlap.',
    },
    {
      q: 'How does the computer aim?',
      a: 'Easy fires mostly at random with the occasional guess beside a hit. Medium hunts next to its hits until a ship is sunk. Hard searches alternate squares and follows the line of a ship once it has two hits in a row.',
    },
    {
      q: 'Can I move my ships after the battle starts?',
      a: 'No. Press Randomize during setup for a different layout. New game rolls both fleets fresh and returns you to setup.',
    },
    {
      q: 'Does the game remember where I was?',
      a: 'Yes. Fleets, shots and whose turn it is are saved in this browser, so a reload picks the battle up where you left it.',
    },
  ],
  controls: [
    ['Aim on enemy waters', ['←', '↑', '→', '↓'], 'arrow keys move between squares'],
    ['Fire', ['Enter'], 'or Space on the focused square'],
    ['Switch grid on mobile', ['Tab'], 'use the Enemy waters / Your fleet tabs'],
  ],
  meta: { players: '1 player vs computer', time: '5–10 min', offline: true },
  stageMax: '740px',
  js: 'games/battleship.js',
  css: 'games/battleship.css',
};
