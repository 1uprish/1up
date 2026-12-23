// Single source of truth for 1UP (build-time). Published games live in src/content/<slug>.mjs
// and are picked up automatically; everything still on the bench is listed in PLANNED below.
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SITE = {
  name: '1UP',
  domain: '1uprish.space',
  url: 'https://1uprish.space',
  tagline: 'Play anything. Install nothing.',
  description:
    'Free browser games that open in a blink and work offline. 2048, Daily Word, Wall Go, Solitaire and more. No install, no sign-up, no tracking.',
  email: 'hello@1uprish.space',
  year: 2026,
  version: '1.2.0',
};

export const CATEGORIES = [
  {
    slug: 'number',
    prefix: 'N',
    name: 'Number',
    title: 'Number & logic puzzles',
    short: 'Tiles, digits and deduction. Games that make your brain earn its dopamine.',
    intro:
      'Number games are best when the rules take ten seconds and the solutions take a while. This shelf holds the modern classics: 2048, Sudoku, Minesweeper, Nonogram and friends. Every one saves your best score on your device and keeps working with no Wi-Fi.',
    faq: [
      {
        q: 'Which number game should I start with?',
        a: 'Start with 2048. It takes one key press to learn and five minutes to get hooked. Move on to Minesweeper or Nonogram when you want a proper think.',
      },
      {
        q: 'Do these games need Flash or a download?',
        a: 'No. Every game is plain HTML, CSS and JavaScript, so it runs in any modern browser on desktop or phone, and installs as an app if you want it on your home screen.',
      },
    ],
  },
  {
    slug: 'word',
    prefix: 'W',
    name: 'Word',
    title: 'Word games',
    short: 'Five-letter guesses, daily crosswords and hangman saves. Quick rounds for word people.',
    intro:
      'Word games fit into a coffee break better than anything else. Guess a five-letter word, group sixteen into four, or work through a themed hangman pack. Everything plays with a real keyboard or the on-screen keys, and your stats stay in your browser. No account, no leaderboard pressure.',
    faq: [
      {
        q: 'Is there a new word puzzle every day?',
        a: 'The daily games change at midnight in your local time. When you finish early, practice modes keep you going with unlimited rounds.',
      },
      {
        q: 'Are the words family friendly?',
        a: 'Yes. Every answer and clue comes from a hand-picked, family-friendly list.',
      },
    ],
  },
  {
    slug: 'board',
    prefix: 'B',
    name: 'Board',
    title: 'Board games',
    short: 'Chess, checkers, Wall Go and table classics, with a computer opponent when nobody is around.',
    intro:
      'Board games for one player or two on the same device. Pass the phone for a two-player match or take on the computer at three levels. The shelf starts with Wall Go, the wall-building territory game, then moves on to the classics everyone already knows.',
    faq: [
      {
        q: 'Can two people play on the same device?',
        a: 'Yes. Where a game supports it, pick the two-player mode and take turns on the same board.',
      },
      {
        q: 'Can I beat the computer?',
        a: 'On Easy and Medium, yes. On the hardest level the classic games play perfectly, so a draw is a good result.',
      },
    ],
  },
  {
    slug: 'card',
    prefix: 'C',
    name: 'Card',
    title: 'Card & solitaire games',
    short: 'Klondike, Spider, FreeCell, TriPeaks and trick-taking classics. Shuffle up and deal.',
    intro:
      'Solitaire is the original pick-up-and-put-down game. This shelf starts with Klondike and fills out with Spider, FreeCell, TriPeaks, Pyramid, Hearts, Spades, Blackjack and Video Poker, all with drag or tap controls and a saved win record.',
    faq: [
      {
        q: 'Which solitaire is the classic one?',
        a: 'Klondike, the game that shipped with Windows. It is first on this shelf, with draw-1 and draw-3 modes.',
      },
      {
        q: 'Are the deals random?',
        a: 'Solitaire deals are random and seeded on your device. FreeCell deals use the classic numbered deals so you can replay a favourite.',
      },
    ],
  },
  {
    slug: 'typing',
    prefix: 'T',
    name: 'Typing',
    title: 'Typing games',
    short: 'WPM tests, races and word-shooting arcade games. Fast fingers, zero installs.',
    intro:
      'Typing games are half game, half tool, which makes them a good fit here. Test your speed with live WPM and accuracy, race a bot across a sentence, or blast incoming words before they reach you. No sign-up, no ads between keystrokes, and your personal best is saved locally.',
    faq: [
      {
        q: 'How is words per minute calculated?',
        a: 'A word counts as five characters, including spaces. WPM is total correct characters divided by five, divided by minutes elapsed; accuracy is correct keystrokes over all keystrokes.',
      },
      {
        q: 'Can I practise without racing?',
        a: 'Yes. Every typing game has a solo mode, and the alphabet drill includes home-row practice with no timer pressure.',
      },
    ],
  },
  {
    slug: 'arcade',
    prefix: 'A',
    name: 'Arcade',
    title: 'Arcade & reflex games',
    short: 'Snake, brick breakers, bubble poppers and reflex runs. One more go, every time.',
    intro:
      'Arcade games are the oldest habit on the web: simple rules, instant feedback and a score worth beating. This shelf holds the action classics: Snake, Match-3, Bubble Shooter, Breakout, Flap Run, Simon Says, Memory Match and Jigsaw. Every one plays with keyboard or touch, saves your best score locally and keeps working with no Wi-Fi.',
    faq: [
      {
        q: 'Do arcade games work on a phone?',
        a: 'Yes. Every game on this shelf supports touch controls (swipe or on-screen buttons for Snake, drag to aim in Bubble Shooter, tap to flap in Flap Run), and the boards resize to fit the screen.',
      },
      {
        q: 'Are the high scores saved?',
        a: 'Best scores and progress are kept in this browser only, so they survive a reload and work offline. There are no accounts and nothing is sent anywhere.',
      },
    ],
  },
];

// Everything still on the bench: [slug, name, blurb] per shelf.
const PLANNED = [
  ...rows('number', [
    ['sudoku', 'Sudoku', 'Fill the 9×9 grid so every row, column and box holds 1–9.'],
    ['minesweeper', 'Minesweeper', 'Clear the board using number clues. Your first click is always safe.'],
    ['nonogram', 'Nonogram', 'Fill cells by number clues and reveal the hidden pixel picture.'],
    ['block-fit', 'Block Fit', 'Drag blocks onto the grid and clear full rows before space runs out.'],
    ['falling-blocks', 'Falling Blocks', 'Rotate falling pieces, clear lines and chase a high score.'],
    ['merge-drop', 'Merge Drop', 'Drop pieces, merge matching ones and let the pile overflow.'],
    ['nerdle', 'Nerdle', 'Guess the hidden maths equation in six tries.'],
    ['slide-15', '15-Puzzle', 'Slide the numbered tiles back into order, one move at a time.'],
    ['killer-sudoku', 'Killer Sudoku', 'Sudoku with a twist: dashed cages must add up to their clue.'],
    ['lights-out', 'Lights Out', 'Tap lights to flip their neighbours. Switch them all off.'],
  ]),
  ...rows('word', [
    ['wordle', 'Daily Word', 'Guess the five-letter word in six tries. A new puzzle every day, plus unlimited practice.'],
    ['connections', 'Connections', 'Group 16 words into four hidden categories before you run out of lives.'],
    ['spelling-bee', 'Spelling Bee', 'Build every word you can from seven letters, including the pangram.'],
    ['mini-crossword', 'Mini Crossword', 'A quick 5×5 crossword to start the day.'],
    ['crossword', 'Crossword', 'The full-size classic, with clues across and down.'],
    ['strands', 'Strands', 'A themed word search with one special word that spans the board.'],
    ['quordle', 'Quordle', 'Four word puzzles at once, nine guesses to solve them all.'],
    ['waffle', 'Waffle', 'Swap letters to fix six interlocking words before your moves run out.'],
    ['hangman', 'Hangman', 'Guess the word one letter at a time with five lives and a clue.'],
    ['word-search', 'Word Search', 'Find the hidden words in a grid of letters.'],
    ['word-scramble', 'Word Scramble', 'Unjumble the letters to find every word.'],
    ['word-connect', 'Word Connect', 'Spin the wheel, build words and fill the crossword.'],
    ['word-hunt', 'Word Hunt', 'Find as many words as you can in a shaking grid of letters.'],
  ]),
  ...rows('board', [
    ['wall-go', 'Wall Go', 'The Devil\u2019s Plan territory game: move a piece, build a wall, claim the most ground.'],
    ['chess', 'Chess', 'The classic. Play the computer or pass the board.'],
    ['checkers', 'Checkers', 'Draughts against the computer or a friend on the same device.'],
    ['tic-tac-toe', 'Tic-Tac-Toe', 'Three in a row, against a computer or two players.'],
    ['connect-four', 'Connect Four', 'Drop discs, line up four. Play the computer or two players.'],
    ['ludo', 'Ludo', 'Race four tokens home against bots or friends.'],
    ['battleship', 'Battleship', 'Hunt down the hidden fleet before yours sinks.'],
    ['backgammon', 'Backgammon', 'Roll the dice and race your checkers home.'],
    ['othello', 'Othello', 'Flip discs to own the board. Also known as Reversi.'],
    ['mahjong', 'Mahjong Solitaire', 'Match free tiles to clear layered layouts.'],
    ['dominoes', 'Dominoes', 'Match the ends and play out your hand.'],
    ['dots-and-boxes', 'Dots & Boxes', 'Draw lines, close boxes and chain your way to a win.'],
  ]),
  ...rows('card', [
    ['solitaire', 'Solitaire', 'Klondike, the Windows classic. Draw 1 or draw 3.'],
    ['spider-solitaire', 'Spider Solitaire', 'The two-deck classic in 1, 2 or 4 suits.'],
    ['freecell', 'FreeCell', 'Numbered deals where every card is face up.'],
    ['tripeaks', 'TriPeaks Solitaire', 'Clear the three peaks with ±1 chains.'],
    ['pyramid', 'Pyramid Solitaire', 'Pair cards that add up to 13.'],
    ['hearts', 'Hearts', 'Trick-taking: dodge the queen and shoot the moon.'],
    ['spades', 'Spades', 'Bid your tricks and take them with a partner.'],
    ['blackjack', 'Blackjack', 'Beat the dealer to 21 without going bust.'],
    ['video-poker', 'Video Poker', 'Jacks or Better draw poker with a hold-and-draw twist.'],
  ]),
  ...rows('typing', [
    ['typing-test', 'Typing Speed Test', 'A timed typing test with live WPM, accuracy and a result card.'],
    ['typing-race', 'Typing Race', 'Type sentences and race a bot to the finish line.'],
    ['typing-shooter', 'Typing Shooter', 'Type incoming words to blast enemies before they reach you.'],
    ['falling-words', 'Falling Words', 'Type each word before it hits the ground. It only gets faster.'],
    ['alphabet-drill', 'Alphabet Drill', 'Type A to Z as fast as you can, plus home-row practice.'],
  ]),
];

function rows(category, list) {
  return list.map(([slug, name, blurb]) => ({ slug, name, blurb, category, status: 'soon' }));
}

// ---- Auto-discover published games in src/content/<slug>.mjs -------------------
const here = dirname(fileURLToPath(import.meta.url));
const contentDir = join(here, 'content');
const PUBLISHED = [];
if (existsSync(contentDir)) {
  for (const file of readdirSync(contentDir).filter((f) => f.endsWith('.mjs')).sort()) {
    const mod = await import(pathToFileURL(join(contentDir, file)).href);
    if (mod.default && mod.default.status === 'live') PUBLISHED.push(mod.default);
  }
}

// GAMES order: shelf by shelf, live games first (by `order`, then name), then queued rows.
export const GAMES = [];
for (const cat of CATEGORIES) {
  const live = PUBLISHED.filter((g) => g.category === cat.slug).sort(
    (a, b) => (a.order ?? 99) - (b.order ?? 99) || a.name.localeCompare(b.name),
  );
  const liveSlugs = new Set(live.map((g) => g.slug));
  const queued = PLANNED.filter((g) => g.category === cat.slug && !liveSlugs.has(g.slug));
  for (const g of [...live, ...queued]) GAMES.push(g);
}

export const CATEGORY_BY_SLUG = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c]));
export const GAME_BY_SLUG = Object.fromEntries(GAMES.map((g) => [g.slug, g]));

for (const g of GAMES) {
  const cat = CATEGORY_BY_SLUG[g.category];
  g.live = g.status === 'live';
  g.url = `/games/${g.slug}/`;
  g.categoryName = cat.name;
}
for (const cat of CATEGORIES) {
  GAMES.filter((g) => g.category === cat.slug).forEach((g, i) => {
    g.code = `${cat.prefix}-${String(i + 1).padStart(2, '0')}`;
  });
}

export const LIVE_GAMES = GAMES.filter((g) => g.live);
export const PLANNED_GAMES = GAMES.filter((g) => !g.live);
export const gamesInCategory = (slug) => GAMES.filter((g) => g.category === slug);
export const liveInCategory = (slug) => LIVE_GAMES.filter((g) => g.category === slug);
export const plannedInCategory = (slug) => PLANNED_GAMES.filter((g) => g.category === slug);
export const UP_NEXT = ['wordle', 'wall-go', 'solitaire', 'typing-test', 'chess', 'sudoku', 'minesweeper', 'connections']
  .map((s) => GAME_BY_SLUG[s])
  .filter((g) => g && !g.live);
