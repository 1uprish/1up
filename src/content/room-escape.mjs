// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'room-escape',
  status: 'live',
  category: 'escape',
  order: 10,
  name: 'Room Escape',
  tagline: 'Three locked rooms. One way out.',
  blurb: 'Search three locked rooms, pocket the keys and crack the codes that open the vault.',
  intro:
    'Room Escape is a quiet point-and-click puzzle across three locked rooms: a study, a kitchen and a cellar. Look closely at the furniture, pick up what you find and work out which key or code belongs where. Each door leads to the next room, and the final vault needs clues gathered from all three. Progress and your best time are saved in this browser.',
  howTo: [
    'Click or tap anything with a label in the scene to examine it. Some things hand over an item, others share a clue.',
    'Open items by clicking them in the bag row under the scene, then click the hotspot you want to use the item on. Click the item again to put it away.',
    'Doors and the vault have keypads. Type the code and press Unlock. Room tabs let you walk back to an earlier room, and every clue you uncover is written in the notes strip.',
    'Open the vault in the cellar to escape. Hint nudges you towards the next step, and Restart begins a fresh run.',
    'Example: lift the rug in the study to find a small key, click the key in your bag, then click the locked desk drawer to open it.',
  ],
  tips: [
    'Read every clue into the notes strip before entering a code. The vault code is split across two rooms.',
    'A stopped clock still tells the truth. Check the time on the kitchen wall before trying the trapdoor.',
    'If a door will not open yet, try another room. Nothing is lost by walking back, and items stay in your bag.',
  ],
  faq: [
    {
      q: 'Is there a time limit in Room Escape?',
      a: 'No. The clock counts up so you can compare runs, and your best escape time is saved, but nothing locks you out if you take your time.',
    },
    {
      q: 'Can I get stuck in a room?',
      a: 'No. Rooms stay unlocked once opened, so you can walk back with the room tabs. The Hint button also tells you the next useful step.',
    },
    {
      q: 'Does my progress save if I close the page?',
      a: 'Yes. The current room, items, clues, opened doors and elapsed time are stored in this browser, so a reload picks up where you left off.',
    },
    {
      q: 'How many rooms are there?',
      a: 'Three: the study, the kitchen and the cellar. Each one has its own lock, and the cellar holds the final vault.',
    },
  ],
  controls: [
    ['Examine and collect', ['Click', 'Tap'], 'use the scene hotspots or the room tabs'],
    ['Use an item', ['Click', 'Tap'], 'select it in the bag row, then click a hotspot'],
    ['Enter a code', ['0–9', 'Enter'], 'type into the keypad and press Unlock; Esc closes it'],
    ['Hint or restart', ['Hint', 'Restart'], 'buttons above the scene'],
  ],
  meta: { players: '1 player', time: '5–15 min', offline: true },
  stageMax: '520px',
  js: 'games/room-escape.js',
  css: 'games/room-escape.css',
};
