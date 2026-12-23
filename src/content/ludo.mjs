// Content fragment for ludo. Loaded by src/site.config.mjs.
export default {
  slug: 'ludo',
  status: 'live',
  category: 'board',
  order: 29,
  name: 'Ludo',
  tagline: 'Roll, race and send rivals back home.',
  blurb: 'Race four tokens around the cross-shaped track against the computer. Roll sixes, dodge captures, get home.',
  intro:
    'Ludo is the classic cross-shaped race game. You play Red against up to three computer colours, rolling a die to bring tokens out of the yard and around the fifty-two-square track. Land on a rival and it goes back to its yard; stars and start squares are safe. Bring all four tokens up your home column with exact rolls to win.',
  howTo: [
    'Choose 2, 3 or 4 players. You always play Red; every other colour is run by the computer. Press Roll dice, and you need a 6 to move a token out of the yard onto your red start square.',
    'When a roll gives you a move, your movable tokens and their destination squares are highlighted. Click a token or a highlighted square to move it.',
    'A 6, a capture or bringing a token home each earns another roll. Three 6s in a row forfeit the turn.',
    'Landing on a square with a rival token sends it back to its yard, unless the square is safe. The eight safe squares are the four start squares and the four stars. After a full lap, a token turns into your coloured home column and needs the exact number to reach home.',
    'The first colour with all four tokens home wins. Games won and played are saved in this browser, and a reload resumes the current game.',
    'Example: rolling a 6 brings a token out of the yard, then you roll again. Rolling a 3 moves a token on the track 3 squares forward, and landing on a rival on an ordinary square sends it back to its yard.',
  ],
  tips: [
    'Stars and coloured start squares are safe: rivals can land there too, but nobody gets sent home. End your moves on them when you can.',
    'Watch which of the computer’s tokens are within six squares of one of yours on open ground. A single token is a target; two stacked tokens are too, so no stack is safe outside a safe square.',
    'Do not rush every token out at once. A token on the open track can be captured for the next six rolls, so bringing tokens out one at a time keeps more of them safe in the yard.',
  ],
  faq: [
    {
      q: 'How many players can play?',
      a: 'Two, three or four colours. You always play Red and every other colour is run by the computer: 2 players gives you Red against Yellow in the opposite corner, 3 adds Green, and 4 adds Blue.',
    },
    {
      q: 'What happens when I land on another colour?',
      a: 'On an ordinary square, every rival token there goes back to its yard. The eight safe squares (the four start squares and the four stars) are exempt: tokens of different colours simply share them. There are no blockades; stacked tokens can be captured on open ground.',
    },
    {
      q: 'Do I need an exact roll to get home?',
      a: 'Yes. A token that has entered its home column needs the exact number to land on the final home square, and a roll that overshoots cannot be used for that token.',
    },
    {
      q: 'Does the game end as soon as one colour finishes?',
      a: 'Yes. The first colour to bring all four tokens home wins the game outright; the other colours are not ranked. Games won and games played are saved in this browser, and a reload resumes the current game.',
    },
  ],
  controls: [
    ['Roll the die', ['R'], 'or press the Roll dice button'],
    ['Move a token', ['Tab', 'Enter'], 'highlighted tokens and squares are buttons'],
    ['New game', ['New game'], 'button above the board'],
  ],
  meta: { players: '1 vs computer (2–4 colours)', time: '5–15 min', offline: true },
  stageMax: '460px',
  js: 'games/ludo.js',
  css: 'games/ludo.css',
};
