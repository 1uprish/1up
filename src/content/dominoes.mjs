// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'dominoes',
  status: 'live',
  category: 'board',
  order: 25,
  name: 'Dominoes',
  tagline: 'Match the ends, empty your hand.',
  blurb: 'Double-six draw dominoes: match either end, draw when stuck and shed your last tile.',
  intro:
    'Dominoes is the tile-shedding classic, played here with the 28 tiles of a double-six set. Match an open end of the line, draw from the boneyard when nothing fits, and play every tile in your hand before your opponent does. Play a friend on the same screen or take on the computer, which sheds its heaviest tiles first.',
  howTo: [
    'Each player takes 7 tiles from the shuffled double-six set; the other 14 wait face down in the boneyard. The highest double opens with it, or the highest tile if nobody holds a double.',
    'Tap one of your tiles to add it to either open end of the line, matching one half to the number showing there. Doubles lie crosswise. If a tile fits both ends, choose Left or Right.',
    'If nothing in your hand fits, draw from the boneyard until a tile fits, then play it. When the boneyard is empty and nothing fits, you pass.',
    'Play your last tile to win the round and score the pips left in your opponent’s hand. If nobody can move with the boneyard empty, the lower pip total wins; level pips make it a draw.',
    'New round deals again and keeps the rounds-won tally. Undo takes back your last turn, including any tiles drawn and the computer reply, up to 3 times per round.',
    'Example: if the open end shows 4 and you hold 4-6, tap 4-6 to extend the line to 6. A 6-6 is played crosswise and keeps the open end at 6.',
  ],
  tips: [
    'Shed heavy tiles early. A 6-5 left in hand is 11 points waiting to be counted against you if the round blocks.',
    'Doubles are awkward to place later, so get rid of them while their number is still open at an end.',
    'Watch which numbers have already gone. If both open ends show a number you still hold, you set the pace of the round.',
  ],
  faq: [
    {
      q: 'What is the boneyard?',
      a: 'The 14 tiles left after each player takes 7. When you cannot play, you draw from it one tile at a time until a tile fits, then play that tile; if it runs out, you pass. There is no last-two-tiles rule here: every remaining tile can be drawn.',
    },
    {
      q: 'Who opens the round?',
      a: 'The player holding the highest double (6-6 down to 0-0) must open with it. If neither player was dealt a double, the highest tile by pips opens instead. That highest-tile fallback is a house choice for this table.',
    },
    {
      q: 'How are points scored?',
      a: 'Going out with your last tile wins the round and is worth the pips left in your opponent\'s hand. A blocked round goes to the player with fewer pips in hand, and level pips make it a draw. This table counts rounds won rather than racing to 100.',
    },
    {
      q: 'Which tile does the computer play?',
      a: 'It plays a legal tile with the most pips, preferring to hold back doubles unless one is clearly its heaviest play. When stuck it draws until a tile fits, and passes when the boneyard is empty.',
    },
  ],
  controls: [
    ['Play a tile', ['Click', 'Enter'], 'tap a lit tile in hand; choose Left or Right when it fits both ends'],
    ['Draw or pass', ['Draw tile', 'Pass'], 'buttons beside the status line when nothing fits'],
    ['Undo last turn', ['U'], 'takes back your turn, draws and the computer reply, 3 per round'],
    ['New round', ['New round'], 'button above the table; keeps the rounds-won tally'],
  ],
  meta: { players: '1–2 players', time: '5–10 min', offline: true },
  stageMax: '460px',
  js: 'games/dominoes.js',
  css: 'games/dominoes.css',
};
