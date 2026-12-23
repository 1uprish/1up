// Single source of truth for 1UP (build-time). Published games live in src/content/<slug>.mjs
// and are picked up automatically; everything still on the bench is listed in PLANNED below.
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SITE = {
  name: '1UP',
  domain: '1upgames.xyz',
  url: 'https://1upgames.xyz',
  tagline: 'Play anything. Install nothing.',
  description:
    'Free browser games that open in a blink and work offline. 2048, Daily Word, Wall Go, Solitaire and more. No install, no sign-up, no tracking.',
  email: 'hello@1upgames.xyz',
  year: 2026,
  version: '1.2.0',
};

export const CATEGORIES = [
  {
    slug: 'puzzle',
    prefix: 'P',
    name: 'Puzzle',
    nav: 'Puzzle',
    title: 'Puzzle & logic games',
    lede: 'Number tiles, deduction grids and spatial puzzles. 20 brain-teasers to choose from, including 2048, Sudoku and Water Sort.',
    short: 'Number tiles, deduction grids and spatial puzzles. Rules in ten seconds, solutions in twenty minutes.',
    intro:
      'Puzzle games are best when the rules take ten seconds and the solutions take a while. This shelf holds the modern classics and brain teasers: 2048, Sudoku, Minesweeper, Nonogram, Flow Free, Water Sort, Tangram and friends, 20 games in all. Every one saves your best score on your device and keeps working with no Wi-Fi.',
    faq: [
      {
        q: 'Which puzzle should I start with?',
        a: 'Start with 2048 for a one-key warm-up, or Minesweeper and Nonogram when you want a proper think. Water Sort is the quickest coffee-break puzzle.',
      },
      {
        q: 'Do these games need Flash or a download?',
        a: 'No. Every game is plain HTML, CSS and JavaScript, so it runs in any modern browser on desktop or phone, and installs as an app if you want it on your home screen.',
      },
      {
        q: 'Are there spatial puzzles as well as number games?',
        a: 'Yes. Alongside 2048, Sudoku and Kakuro you will find Tangram, Traffic Jam, Flow Free and other hands-on puzzles.',
      },
    ],
  },
  {
    slug: 'word',
    prefix: 'W',
    name: 'Word & Typing',
    nav: 'Word',
    title: 'Word & typing games',
    lede: 'Daily word puzzles, crosswords and typing tests. 24 word and typing games to choose from, including Daily Word and Typing Shooter.',
    short: 'Daily word puzzles, crosswords and typing speed tests. Quick rounds for word people and fast fingers.',
    intro:
      'Word and typing games fit into a coffee break better than anything else. Guess a five-letter word, group sixteen into four, work through a themed crossword, then test your speed with live WPM. This shelf brings together 24 games, from Daily Word and Connections to Typing Speed Test and Typing Shooter, all with a real keyboard or on-screen keys and stats kept in your browser. No account, no leaderboard pressure.',
    faq: [
      {
        q: 'Is there a new word puzzle every day?',
        a: 'The daily games change at midnight in your local time. When you finish early, practice modes keep you going with unlimited rounds.',
      },
      {
        q: 'How is typing speed calculated?',
        a: 'A word counts as five characters, including spaces. WPM is total correct characters divided by five, divided by minutes elapsed; accuracy is correct keystrokes over all keystrokes.',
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
    name: 'Board & Card',
    nav: 'Board',
    title: 'Board, card & solitaire games',
    lede: 'Board and card classics for one or two players. 28 games to choose from, including Chess, Wall Go, Solitaire and Hearts.',
    short: 'Chess, checkers, Wall Go, Klondike, Spider, FreeCell and trick-taking classics.',
    intro:
      'Board and card games for one player or a group on the same device. Pass the phone for a two-player match, take on the computer at three levels, or settle in with Klondike, Spider, FreeCell, TriPeaks and friends. This shelf gathers 28 games, from Wall Go and Chess to Solitaire, Hearts, Spades, Blackjack and Video Poker, all with drag or tap controls and a saved win record.',
    faq: [
      {
        q: 'Can two people play on the same device?',
        a: 'Yes. Where a game supports it, pick the two-player mode and take turns on the same board or pass the device between friends.',
      },
      {
        q: 'Can I beat the computer?',
        a: 'On Easy and Medium, yes. On the hardest level the classic board games play perfectly, so a draw is a good result.',
      },
      {
        q: 'Are the deals random?',
        a: 'Solitaire deals are random and seeded on your device. FreeCell deals use the classic numbered deals so you can replay a favourite.',
      },
    ],
  },
  {
    slug: 'arcade',
    prefix: 'A',
    name: 'Arcade & Action',
    nav: 'Arcade',
    title: 'Arcade & action games',
    lede: 'Snake, brick breakers, bubble poppers and reflex runs. 16 arcade and action games to choose from, including Snake, Match-3 and Breakout.',
    short: 'Snake, brick breakers, bubble poppers, reflex runs and platformers. One more go, every time.',
    intro:
      'Arcade and action games are the oldest habit on the web: simple rules, instant feedback and a score worth beating. This shelf holds 16 games, from Snake, Match-3, Bubble Shooter and Breakout to Dash Runner, Cave Flyer, Jump Quest and Blade Duel. Every one plays with keyboard or touch, saves your best score locally and keeps working with no Wi-Fi.',
    faq: [
      {
        q: 'Do arcade games work on a phone?',
        a: 'Yes. Every game on this shelf supports touch controls (swipe or on-screen buttons for Snake, drag to aim in Bubble Shooter, tap to jump in Dash Runner), and the boards resize to fit the screen.',
      },
      {
        q: 'Are the high scores saved?',
        a: 'Best scores and progress are kept in this browser only, so they survive a reload and work offline. There are no accounts and nothing is sent anywhere.',
      },
    ],
  },
  {
    slug: 'racing',
    prefix: 'R',
    name: 'Racing & Sports',
    nav: 'Racing',
    title: 'Racing & sports games',
    lede: 'Endless traffic, drag strips, hill climbs, pool, darts and mini golf. 11 racing and sports games to choose from and beat.',
    short: 'Endless traffic, drag strips, hill climbs, pool, darts, mini golf and table classics.',
    intro:
      'Racing and sports games on 1UP Games are arcade first: simple controls, short runs and a score worth beating. Swerve through traffic, launch cleanly off the line, climb a hill without flipping, then line up a pool shot, putt nine holes or return a fast ball. This shelf has 11 games with keyboard and touch controls, local best scores and no installs.',
    faq: [
      { q: 'Can I play on a phone?', a: 'Yes. Swipe or tap the on-screen controls, and every game fits the screen without scrolling.' },
      { q: 'Are the races against other people?', a: 'No online play. You race the computer or your own best distance and time.' },
      { q: 'Are the sports controls hard to learn?', a: 'Each game has a short aim-then-release or timing mechanic explained in the How to play panel.' },
    ],
  },
  {
    slug: 'strategy',
    prefix: 'S',
    name: 'Strategy & Trivia',
    nav: 'Strategy',
    title: 'Strategy & trivia games',
    lede: 'Tower defense, territory games, classic board races and quick quizzes. 8 strategy and trivia games to outsmart.',
    short: 'Tower defense, territory games, classic board races and quick quizzes. Plan ahead or test what you know.',
    intro:
      'Strategy and trivia games on 1UP Games are turn-based or pause-friendly, with a quick quiz break when you want one. Defend a lane, claim territory, race tokens home, then test yourself on flags and capitals. This shelf brings together 8 games to play against a local computer opponent, pass between friends, or replay for a better score, with no timer pushing you.',
    faq: [
      { q: 'Can I play against a friend on the same device?', a: 'Yes. Pass-and-play modes swap turns on one screen, and solo modes face a local computer opponent.' },
      { q: 'Does the computer cheat?', a: 'No. The computer uses the same moves and resources you do.' },
      { q: 'Are the quiz facts checked?', a: 'Quizzes use a small fixed list of countries and capitals maintained with the game, and the answer review shows what you missed.' },
    ],
  },
];

const PLANNED = [];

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
