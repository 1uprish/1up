import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
// HTML templates for every page. Pure functions: config in, static HTML out.
import {
  SITE,
  CATEGORIES,
  GAMES,
  LIVE_GAMES,
  PLANNED_GAMES,
  CATEGORY_BY_SLUG,
  GAME_BY_SLUG,
  UP_NEXT,
  gamesInCategory,
  liveInCategory,
  plannedInCategory,
} from './site.config.mjs';
import { artFor } from './art.mjs';
import { icon } from './icons.mjs';

// Auto-discover per-game view fragments in src/views/<slug>.mjs (each default-exports a function).
const viewsDir = join(dirname(fileURLToPath(import.meta.url)), 'views');
const VIEWS = {};
if (existsSync(viewsDir)) {
  for (const file of readdirSync(viewsDir).filter((f) => f.endsWith('.mjs')).sort()) {
    VIEWS[file.replace(/\.mjs$/, '')] = (await import(pathToFileURL(join(viewsDir, file)).href)).default;
  }
}

const DAILY_GAMES = new Set([
  'globe-guess', 'wordle', 'quordle', 'connections', 'crossword', 'mini-crossword',
  'spelling-bee', 'nerdle', 'waffle', 'strands', 'anagrams', 'word-ladder',
]);

const N_TOTAL = GAMES.length;
const N_LIVE = LIVE_GAMES.length;
const liveBadge = () => `<span class="live-badge" data-live-badge hidden title="Players with a game open right now"><i class="dot dot--accent" aria-hidden="true"></i><span data-live-text>1 playing now</span></span>`;
const ORG_LD = {
  '@type': 'Organization',
  name: SITE.name,
  url: SITE.url + '/',
  logo: SITE.url + '/assets/img/icon-512.png',
  sameAs: ['https://x.com/1uprish', 'https://x.com/annunjaya', 'https://github.com/1uprish/1up'],
};

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const pad2 = (n) => String(n).padStart(2, '0');
const NUM_WORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
// Trim a sentence to a word boundary so meta descriptions stay under ~158 characters.
function clip(text, max) {
  const s = String(text).replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, Math.max(0, max - 1));
  const i = cut.lastIndexOf(' ');
  return cut.slice(0, i > max * 0.5 ? i : cut.length).replace(/[,;:.\s]+$/, '') + '\u2026';
}

// ---------------------------------------------------------------------------
// Shared chrome
// ---------------------------------------------------------------------------

const brandMark = `<span class="brand__mark" aria-hidden="true">1UP</span>`;
const SHELF_ICON = { puzzle: 'shelfPuzzle', word: 'shelfWord', board: 'shelfBoard', arcade: 'shelfArcade', racing: 'shelfRacing', strategy: 'shelfStrategy' };

function header(active) {
  const cur = (key) => (active === key ? ' aria-current="page"' : '');
  const nav = [
    `<a href="/games/"${cur('games')}>All games</a>`,
    ...CATEGORIES.map((c) => `<a href="/${c.slug}/"${cur(c.slug)} title="${esc(c.name)}">${esc(c.nav || c.name)}</a>`),
    `<a href="/leaderboard/"${cur('leaderboard')}>Leaderboard</a>`,
  ].join('');
  const mnav = [
    `<a href="/games/"${cur('games')}><span class="mnav__l">${icon('grid', 16)}All games</span><span class="t-label">${N_TOTAL}</span></a>`,
    ...CATEGORIES.map(
      (c) =>
        `<a href="/${c.slug}/"${cur(c.slug)}><span class="mnav__l">${icon(SHELF_ICON[c.slug] || 'grid', 16)}${c.name}</span><span class="t-label">${gamesInCategory(c.slug).length}</span></a>`,
    ),
    `<a href="/leaderboard/"${cur('leaderboard')}><span class="mnav__l">${icon('trophy', 16)}Leaderboard</span><span class="t-label">Global</span></a>`,
    `<a href="/scores/"${cur('scores')}><span class="mnav__l">${icon('account', 16)}My scores</span><span class="t-label">Saved</span></a>`,
  ].join('');
  return `<a class="skip" href="#main">Skip to content</a>
<header class="hdr">
  <div class="container hdr__in">
    <a class="brand" href="/" aria-label="1UP home"><span class="brand__mark" aria-hidden="true">1UP</span></a>
    <nav class="nav" aria-label="Primary">${nav}</nav>
    <div class="hdr__act">
      <button class="srch" type="button" data-search-open aria-label="Search games">
        ${icon('search', 17)}<span class="srch__txt">Search games</span><kbd class="kbd" data-kbd-cmd>⌘K</kbd>
      </button>
      <a class="icon-btn hdr__rand" href="/random/" aria-label="Random game">${icon('shuffle', 18)}</a>
      <a class="icon-btn hdr__scores" href="/scores/" aria-label="My scores: saved games, stats and scores" title="My scores: saved games, stats and scores"${cur('scores')}>${icon('account', 18)}</a>
      <button class="icon-btn" type="button" data-sound-toggle aria-label="Mute sounds" aria-pressed="true">
        <span class="i-snd-on">${icon('volume', 18)}</span><span class="i-snd-off">${icon('mute', 18)}</span>
      </button>
      <button class="icon-btn" type="button" data-theme-toggle aria-label="Switch theme" aria-pressed="false">
        <span class="i-sun">${icon('sun', 18)}</span><span class="i-moon">${icon('moon', 18)}</span>
      </button>
      <button class="icon-btn menu-btn" type="button" data-menu-toggle aria-label="Open menu" aria-expanded="false" aria-controls="mnav"><span class="i-menu">${icon('menu', 18)}</span><span class="i-close">${icon('close', 18)}</span></button>
    </div>
  </div>
</header>
<nav class="mnav" id="mnav" data-mobile-nav aria-label="Mobile" hidden>${mnav}</nav>`;
}

function footer() {
  const shelves = CATEGORIES
    .map((c) => `<li><a href="/${c.slug}/">${esc(c.title.replace(/\s+games$/i, ''))}</a></li>`)
    .join('');
  const play = [
    ...['2048', 'wordle', 'wall-go', 'solitaire', 'typing-test']
      .map((slug) => GAME_BY_SLUG[slug])
      .filter((g) => g && g.live)
      .map((g) => `<li><a href="${g.url}">${g.name}</a></li>`),
    `<li><a href="/games/">All ${N_TOTAL} games ${icon('arrowRight', 13)}</a></li>`,
  ].join('');
  return `<footer class="ftr">
  <div class="container">
    <div class="ftr__grid">
      <div class="ftr__brand">
        <a class="brand ftr__logo" href="/" aria-label="1UP home"><span class="brand__mark" aria-hidden="true">1UP</span></a>
        <p class="t-small ftr__tag">Play all your favourite classic games for free.</p>
        <p class="ftr__pills"><span class="tag">No need to sign up</span><span class="tag">Works without internet</span><span class="tag">100% free</span><span class="tag">Runs locally on your device</span></p>
      </div>
      <nav aria-label="Shelves"><h2 class="t-label ftr__h">Shelves</h2><ul class="ftr__list">${shelves}</ul></nav>
      <nav aria-label="Play"><h2 class="t-label ftr__h">Play</h2><ul class="ftr__list">${play}</ul></nav>
      <nav aria-label="Site"><h2 class="t-label ftr__h">Site</h2><ul class="ftr__list">
        <li><a href="/scores/">My scores</a></li>
        <li><a href="/about/">About</a></li>
        <li><a href="/privacy/">Privacy</a></li>
        <li><a href="#shortcuts" data-shortcuts-open>Shortcuts</a></li>
        <li class="ftr__sep" aria-hidden="true"></li>
        <li class="ftr__social"><a href="https://x.com/1uprish" target="_blank" rel="noopener noreferrer" aria-label="1uprish on X">@1uprish</a></li>
        <li class="ftr__social"><a href="https://x.com/annunjaya" target="_blank" rel="noopener noreferrer" aria-label="annunjaya on X">@annunjaya</a></li>
      </ul></nav>
    </div>
    <div class="ftr__base">
      <span>© ${SITE.year} ${SITE.name} Games.</span>
      <span class="t-label">Built light · Runs local.</span>
      <span class="t-label ftr__ver">v${SITE.version}</span>
    </div>
  </div>
</footer>`;
}

function overlays() {
  return `<dialog class="palette" data-palette aria-label="Search games">
  <div class="palette__box">
    <div class="palette__field">
      ${icon('search', 18)}
      <input type="text" inputmode="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Search ${N_TOTAL} games…" aria-label="Search games" role="combobox" aria-expanded="false" aria-controls="palette-list" aria-autocomplete="list" data-palette-input>
      <kbd class="kbd">Esc</kbd>
    </div>
    <ul class="palette__list" id="palette-list" role="listbox" aria-label="Games" data-palette-list></ul>
    <div class="palette__foot"><span><kbd class="kbd">↑</kbd> <kbd class="kbd">↓</kbd> move</span><span><kbd class="kbd">↵</kbd> play</span><span class="palette__note">${PLANNED_GAMES.length ? 'Games marked Soon are on the bench.' : `${N_TOTAL} games.`}</span></div>
  </div>
</dialog>
<dialog class="sheet" data-shortcuts aria-label="Keyboard shortcuts">
  <div class="sheet__box">
    <div class="sheet__head"><span class="t-label">Keyboard shortcuts</span><button class="icon-btn" type="button" data-shortcuts-close aria-label="Close shortcuts">${icon('close', 16)}</button></div>
    <ul class="sheet__list">
      <li><span><kbd class="kbd" data-kbd-cmd>⌘K</kbd></span><span>Search games</span></li>
      <li><span><kbd class="kbd">↑</kbd> <kbd class="kbd">↓</kbd></span><span>Move through results</span></li>
      <li><span><kbd class="kbd">↵</kbd></span><span>Open the selected game</span></li>
      <li><span><kbd class="kbd">Esc</kbd></span><span>Close search, shortcuts or a dialog</span></li>
      <li><span><kbd class="kbd">?</kbd></span><span>Show this list</span></li>
    </ul>
    <p class="t-small sheet__note">Each game lists its own keys in the Controls panel on its page.</p>
  </div>
</dialog>
<div class="toasts" data-toasts role="status" aria-live="polite"></div>`;
}

function crumbs(items) {
  const rows = items.map((it, i) => {
    const last = i === items.length - 1;
    const sep = i > 0 ? '<li class="crumbs__sep" aria-hidden="true">/</li>' : '';
    const node = last
      ? `<span aria-current="page">${esc(it.name)}</span>`
      : `<a href="${it.href}">${esc(it.name)}</a>`;
    return `${sep}<li>${node}</li>`;
  });
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${rows.join('')}</ol></nav>`;
}

function faqBlock(items) {
  return `<div class="faq">${items
    .map(
      (it, i) =>
        `<details class="faq__item"><summary><span class="faq__n t-label">${pad2(i + 1)}</span><span class="faq__q">${esc(it.q)}</span><span class="faq__ico" aria-hidden="true"></span></summary><div class="faq__a"><p>${esc(it.a)}</p></div></details>`,
    )
    .join('')}</div>`;
}

function secHead(num, label, title, link) {
  return `<div class="sec__head">
    <div class="sec__titles"><p class="kicker">${num} / ${label}</p><h2 class="t-h2">${title}</h2></div>
    ${link ? `<a class="sec__link" href="${link.href}">${link.label} ${icon('arrowRight', 16)}</a>` : ''}
  </div>`;
}

function playerBucket(g) {
  const p = String((g.meta && g.meta.players) || '');
  if (/vs computer|vs bot|vs ai/i.test(p)) return 'one';
  const nums = p.match(/\d+/g) || [];
  const max = nums.length ? Math.max.apply(null, nums.map(Number)) : 1;
  return max <= 1 ? 'one' : max === 2 ? 'two' : 'plus';
}

const playerFilter = `<div class="filters__pills" role="group" aria-label="Filter by players"><button class="chip chip--btn" type="button" data-players-filter="one" aria-pressed="false">Solo</button><button class="chip chip--btn" type="button" data-players-filter="two" aria-pressed="false">Duo</button><button class="chip chip--btn" type="button" data-players-filter="plus" aria-pressed="false">Party</button></div>`;

function gcard(g, { wide = false } = {}) {
  const cat = CATEGORY_BY_SLUG[g.category];
  const timeTxt = String(g.meta.time || '');
  const tm = timeTxt.match(/(\d+)\D+(\d+)/) || timeTxt.match(/(\d+)/);
  const toMin = (v) => /sec/i.test(timeTxt) ? Math.round(Number(v) / 60 * 100) / 100 : Number(v);
  const tmin = tm ? toMin(tm[1]) : 0, tmax = tm ? toMin(tm[2] !== undefined ? tm[2] : tm[1]) : tmin;
  if (g.live) {
    return `<article class="gcard gcard--live pig-${cat.slug}${wide ? ' gcard--wide' : ''}" data-game-card data-category="${cat.slug}" data-state="live" data-name="${esc(g.name.toLowerCase())}" data-players="${playerBucket(g)}" data-tmin="${tmin}" data-tmax="${tmax}">
      <a class="gcard__link" href="${g.url}" aria-label="Play ${esc(g.name)}"></a>
      <div class="gcard__art">${artFor(g)}</div>
      <div class="gcard__body">
        <div class="gcard__meta"><span class="tag tag--pig"><i class="dot dot--pig"></i>${cat.name}</span><span class="gcard__facts"><span class="t-label gcard__spec gcard__players">${g.meta.players}</span><span class="t-label gcard__spec gcard__time">${g.meta.time}</span></span></div>
        <h3 class="gcard__title ${wide ? 't-display gcard__title--xl' : 't-title'}">${esc(g.name)}</h3>
        <p class="gcard__desc ${wide ? 't-body' : 't-small'}">${esc(g.blurb)}</p>
        <div class="gcard__foot"><span class="gcard__play">Play ${icon('arrowRight', 16)}</span><span class="t-label gcard__code">${g.code}</span></div>
      </div>
      <button class="fav" type="button" data-fav="${g.slug}" aria-pressed="false" aria-label="Save ${esc(g.name)} to favorites">${icon('star', 16)}</button>
    </article>`;
  }
  return `<article class="gcard gcard--soon pig-${cat.slug}" data-game-card data-category="${cat.slug}" data-state="soon" data-name="${esc(g.name.toLowerCase())}" data-players="${playerBucket(g)}">
    <div class="gcard__art">${artFor(g)}</div>
    <div class="gcard__body">
      <div class="gcard__meta"><span class="tag tag--pig"><i class="dot dot--pig"></i>${cat.name}</span><span class="t-label gcard__spec">Queued</span></div>
      <h3 class="gcard__title t-title">${esc(g.name)}</h3>
      <p class="gcard__desc t-small">${esc(g.blurb)}</p>
      <div class="gcard__foot"><span class="tag tag--soon">Soon</span><span class="t-label gcard__code">${g.code}</span></div>
    </div>
  </article>`;
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

function ldScripts(list) {
  return list
    .filter(Boolean)
    .map((obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`)
    .join('\n');
}

const faqLd = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: items.map((i) => ({
    '@type': 'Question',
    name: i.q,
    acceptedAnswer: { '@type': 'Answer', text: i.a },
  })),
});

const crumbsLd = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: it.name,
    item: SITE.url + it.href,
  })),
});

function layout({
  title,
  desc,
  path,
  active = '',
  pageId = '',
  ogType = 'website',
  ogTitle = title,
  ogImage = '',
  ogImageAlt = '',
  robots = '',
  jsonLd = [],
  extraHead = '',
  extraScripts = '',
  bodyClass = '',
  content,
}) {
  const canonical = SITE.url + path;
  const BRAND = '1UP Games';
  const fullTitle = title.includes(BRAND) ? title : `${title} · ${BRAND}`;
  const ogImg = ogImage || `${SITE.url}/assets/img/og.png`;
  const ogAlt = ogImageAlt || `1UP Games: ${SITE.tagline}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canonical}">
${robots ? `<meta name="robots" content="${robots}">` : ''}
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f2f1ec">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0f0f0e">
<meta name="color-scheme" content="light dark">
<script>(function(){try{if(document.fullscreenEnabled&&document.documentElement.requestFullscreen)document.documentElement.classList.add('has-fs');}catch(e){}})();</script>
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="1UP Games">
<meta property="og:title" content="${esc(ogTitle)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${ogImg}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(ogAlt)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/assets/img/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="preload" href="/assets/fonts/geist.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/geist-mono.woff2" as="font" type="font/woff2" crossorigin>
<script>(function(){try{var t=JSON.parse(localStorage.getItem('1up:theme')||'null');if(t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}})();</script>
<link rel="stylesheet" href="/assets/css/site.css?v=${SITE.version}">
${extraHead}
${ldScripts(jsonLd)}
<script defer src="/assets/js/games-data.js?v=${SITE.version}"></script>
<script defer src="/assets/js/counts.js?v=${SITE.version}"></script>
<script defer src="/assets/js/presence.js?v=${SITE.version}"></script>
<script defer src="/assets/js/site.js?v=${SITE.version}"></script>
<script defer src="/assets/js/footer.js?v=${SITE.version}"></script>
${extraScripts}
</head>
<body class="${bodyClass}" data-page="${pageId}">
${header(active)}
<main id="main">
${content}
</main>
${footer()}
${overlays()}
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------

const HOME_FAQ = [
  {
    q: 'What is 1UP Games?',
    a: `1UP Games is a shelf of free browser games on ${SITE.domain}: 2048, a daily word game, Wall Go, Solitaire, Sudoku and more. Every game opens in your browser with no install and no sign-up, and keeps working offline once loaded.`,
  },
  {
    q: 'Are the games really free?',
    a: PLANNED_GAMES.length ? `Yes. No accounts, no paywall, no ads between moves. ${N_LIVE} of the ${N_TOTAL} games are ready now, and the rest are being built to the same spec one at a time.` : `Yes. No accounts, no paywall, no ads between moves. All ${N_TOTAL} games are free, each built to the same spec.`,
  },
  {
    q: 'Do I need an account?',
    a: 'No. Scores, stats, favorites and theme are saved in this browser. If you choose Add to leaderboard, your typed X or Instagram username and best scores are sent to our global leaderboard; nothing else leaves your browser.',
  },
  {
    q: 'Do the games work offline?',
    a: 'Yes. Every game you open is saved on your device, so it keeps working with no connection. Games are cached as you open them, and you can install 1UP Games as an app from your browser menu.',
  },
  {
    q: 'Which games are coming next?',
    a: PLANNED_GAMES.length ? 'The games still on the bench are listed in the catalog. Each one goes live as soon as it passes the same rules, accessibility and weight tests as 2048.' : `Nothing for now. All ${N_TOTAL} games are on the shelf, and every one passes the same rules, accessibility and weight checks as 2048.`,
  },
  {
    q: 'Why is the site so plain?',
    a: 'On purpose. The interface is monochrome and light: two font files, no images, no frameworks, hairlines instead of heavy shadows. Smaller pages start faster.',
  },
];

function shelfTile(cat) {
  const live = liveInCategory(cat.slug).length;
  const queued = plannedInCategory(cat.slug).length;
  return `<a class="shelf pig-${cat.slug}" href="/${cat.slug}/">
    <div class="shelf__top"><span class="tag tag--pig"><i class="dot dot--pig"></i>${cat.name}</span><span class="t-label">${queued ? `${live} live · ${queued} queued` : `${live} games`}</span></div>
    <h3 class="t-h3 shelf__name">${cat.title}</h3>
    <p class="t-small shelf__short">${esc(cat.short)}</p>
    <span class="shelf__go">Open shelf ${icon('arrowRight', 16)}</span>
  </a>`;
}

export function pageHome() {
  const live = GAME_BY_SLUG['2048'];
  const next = UP_NEXT.slice(0, 4);
  const START_SLUGS = ['2048', 'wordle', 'chess', 'solitaire', 'typing-test', 'snake', 'minesweeper', 'crossword', 'connect-four', 'blackjack', 'alphabet-drill', 'breakout'];
  const start = START_SLUGS.map((slug) => GAME_BY_SLUG[slug]).filter((g) => g && g.live);
  const tickets = [GAME_BY_SLUG.wordle, GAME_BY_SLUG['wall-go'], GAME_BY_SLUG.solitaire].filter((g) => g && !g.live);
  const benchPanel = next.length
    ? `<aside class="panel bench" aria-label="On the bench">
        <div class="panel__bar"><span class="t-label">On the bench</span><span class="t-label">Next up</span></div>
        <ol class="bench__list">${next.map((g) => `<li class="pig-${g.category}"><span class="t-num bench__n">${g.code}</span><div class="bench__txt"><div class="t-title">${esc(g.name)}</div><p class="t-small">${esc(g.blurb)}</p></div><span class="tag tag--soon">Soon</span></li>`).join('')}</ol>
        <p class="t-small bench__note">One at a time, to the same spec. <a class="link" href="#bench">See the full bench</a></p>
      </aside>`
    : '';
  const liveSection = `<div class="catalog-grid">${start.map((g) => gcard(g)).join('')}</div>`;
  const benchCols = CATEGORIES.map((cat) => {
    const list = plannedInCategory(cat.slug);
    return `<div class="bench-col pig-${cat.slug}">
      <div class="bench-col__head"><span class="tag tag--pig"><i class="dot dot--pig"></i>${cat.name}</span><span class="t-label">${list.length} queued</span></div>
      <ul class="bench-rows">${list.map((g) => `<li><span>${esc(g.name)}</span><span class="t-label">${g.code}</span></li>`).join('')}</ul>
    </div>`;
  }).join('');

  const liveMeta = `${live.categoryName} · ${live.meta.players} · ${live.meta.time}`;
  const fallbackPills = start.slice(0, 6).map((g) => `<a class="game-pill pig-${g.category}" href="${g.url}"><i class="dot dot--pig"></i>${esc(g.name)}</a>`).join('');
  const content = `<section class="hero">
  <div class="container hero__grid">
    <div class="hero__copy">
      <h1 class="t-display hero__title">Play games<br>for <span class="hero__accent">free</span>.<span class="hero__title-alt">Even without the internet<span class="hero__dot">.</span></span></h1>
      <p class="hero__sub">All your classics, rebuilt to open in a blink and run<br>right in your browser. No install, no accounts.</p>
      <div class="hero__live">${liveBadge()}</div>
      <div class="recent" data-continue hidden></div>
    </div>
    <div class="hero__stage">
      <div class="console pig-${live.category}">
        <div class="console__bar"><span class="tag tag--pig console__shelf"><i class="dot dot--pig"></i><span data-console-cat>${esc(live.categoryName)}</span></span></div>
        <div class="console__art">${artFor(live)}</div>
        <div class="console__foot">
          <div class="console__meta">${esc(liveMeta)}</div>
          <a class="btn btn--primary console__play" href="${live.url}">Play ${esc(live.name)} ${icon('arrowRight', 16)}</a>
        </div>
      </div>
    </div>
  </div>
</section>

<div class="gticker gticker--strip" data-game-ticker>
  <div class="gticker__track" data-ticker-track><div class="gticker__group">${fallbackPills}</div></div>
</div>
<section class="specs" aria-label="1UP Games at a glance">
  <div class="container specs__grid">
    <div class="spec"><span class="t-label">Sign-ups</span><span class="spec__v t-num">0</span><span class="t-small">Open a game, start playing.</span></div>
    <div class="spec"><span class="t-label">Classic games</span><span class="spec__v t-num">${N_TOTAL}</span><span class="t-small">All the classics, ready to play.</span></div>
    <div class="spec"><span class="t-label">Works offline</span><span class="spec__v t-num">100<span class="spec__u">%</span></span><span class="t-small">Open once, play offline.</span></div>
    <div class="spec"><span class="t-label">Price</span><span class="spec__v t-num">$0</span><span class="t-small">Free forever, no paywall.</span></div>
    <div class="spec spec--time"><span class="t-label">Total time on 1UP Games</span><span class="spec__v t-num spec__time" data-time-here>0:00</span><span class="t-small" data-time-total>All time 0m</span></div>
  </div>
</section>

<section class="sec" id="live">
  <div class="container">
    ${secHead('01', 'Games', 'Start here', { href: '/games/', label: `All ${N_TOTAL} games` })}
    ${liveSection}
  </div>
</section>

<section class="sec sec--rule" id="shelves">
  <div class="container">
    ${secHead('02', 'Shelves', 'Browse by shelf')}
    <div class="shelves">${CATEGORIES.map(shelfTile).join('')}</div>
  </div>
</section>

${PLANNED_GAMES.length ? `<section class="sec sec--rule" id="bench">
  <div class="container">
    ${secHead('03', 'The bench', PLANNED_GAMES.length === 1 ? 'One still on the bench' : `The other ${PLANNED_GAMES.length}`, { href: '/games/', label: 'Open the catalog' })}
    <p class="sec__lede t-body">Queued, in rough order of attack. Each one gets the same build: keyboard and touch, dark mode, best scores saved locally, offline ready, and a page light enough to open on anything.</p>
    <div class="bench-grid">${benchCols}</div>
  </div>
</section>` : ''}

<section class="sec sec--rule" id="why">
  <div class="container">
    ${secHead(PLANNED_GAMES.length ? '04' : '03', 'Spec', 'What every game gets.')}
    <div class="why-grid">
      <div class="why"><span class="t-label">A / Private</span><h3 class="t-h3">No accounts. No tracking.</h3><p class="t-body">Scores, stats and settings live in this browser. Sharing a best score on the optional global leaderboard sends only your typed X or Instagram username and score. No accounts; we also keep cookie-free aggregate counts of visits, page views, daily unique visitors and game starts.</p></div>
      <div class="why"><span class="t-label">B / Offline</span><h3 class="t-h3">Works with no Wi-Fi.</h3><p class="t-body">Games you open stay cached on your device. Play on the plane, on the bus, in the basement.</p></div>
      <div class="why"><span class="t-label">C / Light</span><h3 class="t-h3">Small on purpose.</h3><p class="t-body">Two font files, no frameworks and lightweight thumbnails. Every page is static HTML and loads fast, even on a slow connection.</p></div>
      <div class="why"><span class="t-label">D / Consistent</span><h3 class="t-h3">One spec for every game.</h3><p class="t-body">Keyboard and touch parity, dark mode, undo where it makes sense, saved best scores and a board that fits your screen.</p></div>
    </div>
  </div>
</section>

<section class="sec sec--rule" id="faq">
  <div class="container faq-wrap">
    <div class="sec__head"><div class="sec__titles"><h2 class="t-h2">Answers to some questions</h2></div></div>
    ${faqBlock(HOME_FAQ)}
  </div>
</section>`;

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE.name,
      url: SITE.url + '/',
      description: SITE.description,
      inLanguage: 'en',
      publisher: Object.assign({ '@type': 'Organization' }, ORG_LD),
    },
    faqLd(HOME_FAQ),
  ];

  return layout({
    title: `1UP Games: ${SITE.tagline} Free browser games, offline`,
    desc: SITE.description,
    path: '/',
    active: 'home',
    pageId: 'home',
    ogTitle: `${SITE.name}: ${SITE.tagline}`,
    extraScripts: `<script defer src="/assets/js/home.js?v=${SITE.version}"></script>`,
    jsonLd,
    content,
  });
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export function pageCatalog() {
  const ordered = [...LIVE_GAMES, ...PLANNED_GAMES];
  const shelfWord = NUM_WORD[CATEGORIES.length] || String(CATEGORIES.length);
  const shelfCount = shelfWord.charAt(0).toUpperCase() + shelfWord.slice(1);
  const chips = [
    `<button class="chip chip--btn is-on" type="button" data-filter="all" aria-pressed="true">All<span class="chip__n">${N_TOTAL}</span></button>`,
    ...CATEGORIES.map(
      (c) =>
        `<button class="chip chip--btn pig-${c.slug}" type="button" data-filter="${c.slug}" aria-pressed="false"><i class="dot dot--pig"></i>${c.name}<span class="chip__n">${gamesInCategory(c.slug).length}</span></button>`,
    ),
    `<button class="chip chip--btn" type="button" data-filter="saved" aria-pressed="false">${icon('star', 13)} Saved<span class="chip__n" data-fav-count>0</span></button>`,
  ].join('');

  const content = `<section class="page-head">
  <div class="container">
    <h1 class="t-display page-head__title">Every game<br>on the shelf<span class="hero__dot">.</span></h1>
    <p class="page-head__lede t-body">All ${N_TOTAL} games in one place, from 2048 and Daily Word to Chess, Solitaire and Snake. Sort the list or just browse below.</p>
  </div>
</section>
<section class="sec sec--flush">
  <div class="container">
    <div class="filters">
      ${playerFilter}
      <div class="filters__tools">
        <label class="filter-sort"><span class="t-label">Sort</span><select data-catalog-sort aria-label="Sort games"><option value="default">Shelf order</option><option value="az">A to Z</option><option value="short">Shortest</option><option value="long">Longest</option></select></label>
      </div>
    </div>
    <h2 class="sr-only">All ${N_TOTAL} games</h2>
    <div class="catalog-grid" data-catalog>${ordered.map((g) => gcard(g)).join('')}</div>
    <div class="empty" data-catalog-empty hidden>
      <p class="t-h3">Nothing matches that.</p>
      <p class="t-small">Try a shelf name like “word” or “board”, or clear the filter.</p>
    </div>
  </div>
</section>`;

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `All ${N_TOTAL} games`,
      url: SITE.url + '/games/',
      description: `The full 1UP Games catalog: ${N_TOTAL} free browser games across ${CATEGORIES.map((c) => c.name.toLowerCase()).join(', ')} shelves.`,
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: N_TOTAL,
        itemListElement: ordered.map((g, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: g.name,
          url: SITE.url + (g.live ? g.url : `/${g.category}/`),
        })),
      },
    },
    crumbsLd([{ name: 'Home', href: '/' }, { name: 'All games', href: '/games/' }]),
  ];

  return layout({
    title: `All ${N_TOTAL} games: ${CATEGORIES.map((c) => c.name).join(', ')}`,
    desc: clip(`Browse all ${N_TOTAL} free browser games on 1UP Games: 2048, Daily Word, Wall Go, Solitaire, Sudoku, Chess and more. No install, works offline.`, 158),
    path: '/games/',
    active: 'games',
    pageId: 'catalog',
    extraScripts: `<script defer src="/assets/js/catalog.js?v=${SITE.version}"></script>`,
    jsonLd,
    content,
  });
}

// ---------------------------------------------------------------------------
// Category (shelf) pages
// ---------------------------------------------------------------------------

export function pageCategory(cat) {
  const live = liveInCategory(cat.slug);
  const planned = plannedInCategory(cat.slug);
  const others = CATEGORIES.filter((c) => c.slug !== cat.slug);
  const path = `/${cat.slug}/`;

  const liveBlock = live.length
    ? `<div class="catalog-grid catalog-grid--live" data-catalog>${live.map((g) => gcard(g)).join('')}</div>`
    : `<div class="notice"><p class="t-title">Nothing live on this shelf yet.</p><p class="t-small">It is next in the build queue. In the meantime, 2048 is on the Puzzle shelf, or browse the full catalog.</p><p class="notice__act"><a class="btn btn--primary btn--sm" href="/games/2048/">Play 2048 ${icon('arrowRight', 15)}</a><a class="btn btn--ghost btn--sm" href="/games/">All games</a></p></div>`;

  const content = `<section class="page-head pig-${cat.slug}">
  <div class="container">
    <h1 class="t-display page-head__title">${esc(cat.title).replace(' &amp; ', ' &amp;<br>')}<span class="hero__dot">.</span></h1>
    <p class="page-head__lede t-body">${esc(cat.lede || `${live.length} classic ${cat.name.toLowerCase()} games to choose from.`)}</p>
  </div>
</section>
<section class="sec sec--flush">
  <div class="container">
    ${live.length ? `<div class="filters">${playerFilter}<div class="filters__tools"><label class="filter-sort"><span class="t-label">Sort</span><select data-catalog-sort aria-label="Sort games"><option value="default">Shelf order</option><option value="az">A to Z</option><option value="short">Shortest</option><option value="long">Longest</option></select></label></div></div>` : ''}
    ${liveBlock}
  </div>
</section>
${planned.length ? `<section class="sec sec--rule">
  <div class="container">
    ${secHead('02', 'The bench', 'Queued on this shelf')}
    <ul class="queue">${planned.map((g) => `<li class="pig-${cat.slug}"><span class="t-num queue__n">${g.code}</span><div class="queue__txt"><span class="t-title">${esc(g.name)}</span><span class="t-small">${esc(g.blurb)}</span></div><span class="tag tag--soon">Soon</span></li>`).join('')}</ul>
  </div>
</section>` : ''}
<section class="sec sec--rule" id="faq">
  <div class="container faq-wrap">
    <div class="sec__head"><div class="sec__titles"><h2 class="t-h2">Answers to some questions</h2></div></div>
    ${faqBlock(cat.faq)}
  </div>
</section>`;

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: cat.title,
      url: SITE.url + path,
      description: cat.short,
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: live.length + planned.length,
        itemListElement: gamesInCategory(cat.slug).map((g, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: g.name,
          url: SITE.url + (g.live ? g.url : path),
        })),
      },
    },
    crumbsLd([{ name: 'Home', href: '/' }, { name: cat.name, href: path }]),
    faqLd(cat.faq),
  ];

  return layout({
    title: `${cat.title} · free online, no install`,
    desc: clip(`${cat.short} ${live.length} ${live.length === 1 ? 'game' : 'games'} on 1UP Games. Free, no sign-up, works offline.`, 158),
    path,
    active: cat.slug,
    pageId: 'shelf',
    extraScripts: `<script defer src="/assets/js/catalog.js?v=${SITE.version}"></script>`,
    jsonLd,
    content,
  });
}

// ---------------------------------------------------------------------------
// Game view: 2048
// ---------------------------------------------------------------------------



function headerScoreFields(view) {
  const re = /<div class="stat[^"]*">\s*<span class="t-label"[^>]*>([\s\S]*?)<\/span>\s*<(?:output|span)[^>]*class="stat__v[^"]*"[^>]*>([\s\S]*?)<\/(?:output|span)>/g;
  const strip = (x) => String(x).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const stats = [];
  let m;
  while ((m = re.exec(view))) stats.push({ label: strip(m[1]), value: strip(m[2]) });
  let scoreIdx = stats.findIndex((s) => /^score\b/i.test(s.label));
  let bestIdx = stats.findIndex((s, i) => i !== scoreIdx && /^best\b/i.test(s.label));
  if (scoreIdx === -1 && stats.length) scoreIdx = 0;
  if (bestIdx === -1) bestIdx = stats.findIndex((s, i) => i !== scoreIdx);
  return [
    scoreIdx >= 0 ? { label: stats[scoreIdx].label || 'Score', value: stats[scoreIdx].value, hide: /^score\b/i.test(stats[scoreIdx].label) } : { label: 'Score', value: '–', hide: false },
    bestIdx >= 0 ? { label: stats[bestIdx].label || 'Best', value: stats[bestIdx].value, hide: /^best\b/i.test(stats[bestIdx].label) } : { label: 'Best', value: '–', hide: false },
  ];
}

export function pageGame(g) {
  const cat = CATEGORY_BY_SLUG[g.category];
  const path = g.url;
  const viewFn = VIEWS[g.slug];
  const otherShelf = LIVE_GAMES.filter((x) => x.category !== g.category);
  const nextGame = otherShelf.length ? otherShelf[(LIVE_GAMES.indexOf(g) * 7 + 3) % otherShelf.length] : null;
  const view = typeof viewFn === 'function' ? viewFn(g) : '';
  const scoreFields = headerScoreFields(view);
  const related = gamesInCategory(g.category)
    .filter((x) => x.slug !== g.slug)
    .sort((a, b) => Number(b.live) - Number(a.live))
    .slice(0, 4);
  const crumbItems = [
    { name: 'Home', href: '/' },
    { name: cat.name, href: `/${cat.slug}/` },
    { name: g.name, href: path },
  ];

  const ctrlList = `<ul class="ctrl-list">${(g.controls || []).map(([what, keys]) => `<li class="ctrl"><span class="ctrl__what">${esc(what)}</span><span class="ctrl__keys">${keys.map((k) => k === '–' ? '<span class="keys-sep" aria-hidden="true">–</span>' : `<kbd class="kbd">${esc(k)}</kbd>`).join('')}</span></li>`).join('')}</ul>`;
  const scoreHtml = scoreFields.map((f, i) => `<div class="ph-stat" data-ph-stat="${i}"><span class="t-label" data-ph-label>${esc(f.label)}</span><span class="ph-stat__v t-num" data-ph-val>${esc(f.value)}</span></div>`).join('');

  const content = `<section class="play-head pig-${cat.slug}">
  <div class="container">
    <div class="play-head__row">
      <div class="play-head__titles">
        <p class="t-label play-head__shelf"><i class="dot dot--pig"></i>${esc(cat.name)}</p>
        <h1 class="t-display play-head__title">${esc(g.name)}</h1>
        <ul class="play-meta">
          <li>${icon('user', 15)}<span>${esc(g.meta.players)}</span></li>
          <li>${icon('bolt', 15)}<span>${esc(g.meta.time)}</span></li>
        </ul>
        <div class="play-live">${liveBadge()}</div>
      </div>
      <div class="play-head__controls" aria-label="Controls">
        ${ctrlList}
      </div>
      <div class="play-head__act">
        <button class="btn btn--secondary btn--sm" type="button" data-fav="${g.slug}" aria-pressed="false" aria-label="Save ${esc(g.name)} to favorites">${icon('star', 15)}<span data-fav-label>Save</span></button>
        <button class="btn btn--secondary btn--sm" type="button" data-fullscreen aria-label="Fullscreen">${icon('expand', 15)}<span data-fs-label>Fullscreen</span></button>
        <button class="btn btn--secondary btn--sm" type="button" data-game-new aria-label="New game">${icon('restart', 15)}<span>New game</span></button>
      </div>
    </div>
  </div>
</section>

<section class="play" aria-label="Play ${esc(g.name)}">
  <div class="container">
    <div class="play-grid">
      <div class="game__panel" data-game-panel>${view}
        <div class="fs-ui" aria-hidden="true">
          <div class="fs-ui__head">
            <p class="t-label fs-ui__shelf"><i class="dot dot--pig"></i>${esc(cat.name)}</p>
            <p class="fs-ui__title">${esc(g.name)}</p>
            <div class="fs-ui__controls" aria-label="Controls"><span class="t-label">Controls</span>${ctrlList}</div>
          </div>
          <div class="fs-ui__score" aria-label="Score">${scoreHtml}</div>
          <button class="btn btn--secondary btn--sm fs-ui__min" type="button" data-fs-exit>${icon('close', 15)}<span>Minimize</span></button>
        </div>
      </div>
    </div>
  </div>
</section>

<section class="sec" id="about-game">
  <div class="container game-intro-grid">
    <div class="about-game__copy">
      <p class="kicker">About ${esc(g.name)}</p>
      <h2 class="t-h2">${esc(g.tagline)}</h2>
      <p class="t-body">${esc(g.intro)}</p>
      ${nextGame ? `<p class="t-small">Play next: <a class="link" href="${nextGame.url}">${esc(nextGame.name)} ${icon('arrowRight', 14)}</a></p>` : ''}
    </div>
    <section class="panel howto-panel" aria-label="How to play ${esc(g.name)}">
      <h2 class="t-label panel__h">How to play</h2>
      <ol class="steps">${g.howTo.map((s, i) => `<li><span class="t-num steps__n">${pad2(i + 1)}</span><p>${esc(s)}</p></li>`).join('')}</ol>
    </section>
  </div>
</section>

<section class="sec" id="tips-questions">
  <div class="container tips-faq-grid">
    <section class="panel">
      <h2 class="t-label panel__h">Tips</h2>
      <ul class="ticks">${g.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    </section>
    <section class="panel">
      <h2 class="t-label panel__h">Questions</h2>
      <div class="side__faq">${faqBlock(g.faq)}</div>
    </section>
  </div>
</section>`;

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'VideoGame',
      name: g.name,
      url: SITE.url + path,
      description: g.blurb,
      gamePlatform: 'Web browser',
      applicationCategory: 'Game',
      genre: Array.from(new Set(['Puzzle', cat.name])),
      playMode: 'SinglePlayer',
      operatingSystem: 'Any modern browser',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      isAccessibleForFree: true,
      publisher: Object.assign({ '@type': 'Organization' }, ORG_LD),
    },
    crumbsLd(crumbItems),
    faqLd(g.faq),
  ];

  const extraHead = `<link rel="stylesheet" href="/assets/css/result.css?v=${SITE.version}"><link rel="stylesheet" href="/assets/css/leaderboard.css?v=${SITE.version}"><link rel="stylesheet" href="/assets/css/timed-run.css?v=${SITE.version}"><link rel="stylesheet" href="/assets/css/${g.css}?v=${SITE.version}">`;
  const extraScripts = `<script defer src="/assets/js/result.js?v=${SITE.version}"></script><script defer src="/assets/js/leaderboard.js?v=${SITE.version}"></script><script defer src="/assets/js/timed-run.js?v=${SITE.version}"></script>${DAILY_GAMES.has(g.slug) ? `<script defer src="/assets/js/daily.js?v=${SITE.version}"></script>` : ''}<script defer src="/assets/js/challenge.js?v=${SITE.version}"></script><script defer src="/assets/js/${g.js}?v=${SITE.version}"></script>`;

  return layout({
    title: `${g.name} · play free online, no download`,
    desc: (() => { const tail = ` Play ${g.name} free in your browser. No install, no sign-up, works offline.`; return clip(g.blurb, Math.max(40, 158 - tail.length)) + tail; })(),
    path,
    active: cat.slug,
    pageId: 'game',
    ogType: 'article',
    ogImage: `${SITE.url}/assets/img/og/${g.slug}.png`,
    ogImageAlt: `${g.name}: ${g.tagline}`,
    jsonLd,
    extraHead,
    extraScripts,
    bodyClass: 'page-game',
    content,
  });
}

// ---------------------------------------------------------------------------
// About, privacy, random, 404
// ---------------------------------------------------------------------------

function scoreCard(g) {
  const cat = CATEGORY_BY_SLUG[g.category];
  return `<article class="sc-card" data-sc-card="${g.slug}" data-cat="${cat.slug}" hidden>
    <div class="sc-card__art">${artFor(g)}</div>
    <div class="sc-card__body">
      <div class="sc-card__head">
        <h3 class="sc-card__name t-title">${esc(g.name)}</h3>
        <div class="sc-card__meta">
          <span class="tag tag--pig pig-${cat.slug}"><i class="dot dot--pig"></i>${cat.name}</span>
          <span class="t-label">${esc(g.meta.players)} · ${esc(g.meta.time)}</span>
        </div>
      </div>
      <div class="sc-card__stats">
        <div class="sc-card__stat"><span class="sc-card__v t-num" data-sc-best>–</span><span class="t-label" data-sc-bestlabel>Best score</span></div>
        <div class="sc-card__stat"><span class="sc-card__v t-num" data-sc-time>–</span><span class="t-label">Time played</span></div>
      </div>
      <a class="btn btn--primary btn--sm sc-card__play" href="${g.url}" aria-label="Play ${esc(g.name)} again">Play again ${icon('arrowRight', 14)}</a>
    </div>
  </article>`;
}

export function pageScores() {
  const content = `<section class="page-head">
  <div class="container">
    <h1 class="t-display page-head__title">Your scores<span class="hero__dot">.</span></h1>
    <p class="page-head__lede t-body">Time spent and best records on 1UP Games, kept in this browser only.</p>
  </div>
</section>
<section class="sec sec--flush">
  <div class="container">
    <div class="sc-stats" aria-label="Your time on 1UP Games">
      <div class="sc-stat"><span class="t-label">Today</span><span class="sc-stat__v t-num" data-sc-today>0:00</span></div>
      <div class="sc-stat"><span class="t-label">Total time</span><span class="sc-stat__v t-num" data-sc-total>0:00</span></div>
      <div class="sc-stat"><span class="t-label">Most played game</span><span class="sc-stat__v sc-stat__name" data-sc-topgame>–</span></div>
      <div class="sc-stat"><span class="t-label">Most played shelf</span><span class="sc-stat__v sc-stat__name" data-sc-topshelf>–</span></div>
    </div>
    <div class="sc-heat-wrap">
      <div class="sc-heat" data-sc-heat role="group" tabindex="0" aria-label="Time on 1UP Games over the last year. Hover, tap or use the arrow keys to read a day." aria-describedby="sc-heat-tip"></div>
      <div class="sc-heat-legend" aria-hidden="true">
        <span class="sc-heat-legend__hint t-label">Hover or tap a day for exact time</span>
        <span class="sc-heat-legend__scale"><span class="t-label">Less</span><span class="sc-heat-legend__sw"><i data-l="0"></i><i data-l="1"></i><i data-l="2"></i><i data-l="3"></i><i data-l="4"></i></span><span class="t-label">More</span></span>
      </div>
    </div>
    <div class="sc-stats sc-stats--records" aria-label="Your records">
      <div class="sc-stat"><span class="t-label">Games with a record</span><span class="sc-stat__v t-num" data-sc-played>0</span></div>
      <div class="sc-stat"><span class="t-label">Wins &amp; solves</span><span class="sc-stat__v t-num" data-sc-wins>0</span></div>
      <div class="sc-stat"><span class="t-label">Visit streak</span><span class="sc-stat__v t-num" data-sc-vstreak>0 days</span></div>
      <div class="sc-stat sc-stat--info">
        <span class="t-label sc-stat__lbl">Win streak<button class="sc-info" type="button" data-sc-winstreak-info aria-label="Which games count toward your win streak?" aria-expanded="false" aria-controls="sc-winstreak-pop">i</button></span>
        <span class="sc-stat__v t-num" data-sc-winstreak>0</span>
        <div class="sc-pop" id="sc-winstreak-pop" data-sc-winstreak-pop hidden></div>
      </div>
    </div>
    <div class="catalog-grid sc-catalog" data-sc-grid>${LIVE_GAMES.map((g) => scoreCard(g)).join('')}</div>
    <div class="sc-empty" data-sc-empty hidden>
      <p class="t-h3">No games played yet.</p>
      <p class="t-small">Play any game and your time and best records will show up here. <a class="link" href="/games/">Browse all games</a></p>
    </div>
  </div>
</section>`;
  return layout({
    title: 'Your scores',
    desc: 'Your time and personal bests on 1UP Games, saved in this browser. No account, no upload, works offline.',
    path: '/scores/',
    active: 'scores',
    pageId: 'scores',
    extraHead: `<link rel="stylesheet" href="/assets/css/scores.css?v=${SITE.version}">`,
    extraScripts: `<script defer src="/assets/js/scores.js?v=${SITE.version}"></script>`,
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Your scores · 1UP Games', url: SITE.url + '/scores/' },
      crumbsLd([{ name: 'Home', href: '/' }, { name: 'My scores', href: '/scores/' }]),
    ],
    content,
  });
}

export function pageAbout() {
  const content = `<section class="page-head">
  <div class="container">
    <h1 class="t-display page-head__title">A shelf of games,<br>built light<span class="hero__dot">.</span></h1>
    <p class="page-head__lede t-body">${N_TOTAL} free classic games, built to open in a blink and keep working with no Wi-Fi.</p>
  </div>
</section>
<section class="sec sec--flush">
  <div class="container prose-grid">
    <div class="prose">
      <h2 class="t-h3">Why another games site?</h2>
      <p class="t-body">Most free game portals are heavier than the games. They open with pop-ups, bury the board under banners and ask you to install an app before the first move. We wanted the opposite: static pages, hairline borders, one signal colour, and a game that is on screen before you finish blinking.</p>
      <h2 class="t-h3">Built to a spec, not a template</h2>
      <p class="t-body">Every game on 1UP Games follows the same contract: keyboard and touch controls, dark mode, clear best scores saved on your device, a board that fits your screen, and no colour-only feedback. If a game needs a framework to run, it does not go on the shelf.</p>
      <h2 class="t-h3">The numbers</h2>
      <p class="t-body">Two font files, about 52 KB. No third-party analytics, no advertising networks and no third-party scripts. Scores and settings stay in your browser’s local storage; visits and game starts are counted in aggregate without cookies. Games you open keep working offline.</p>
      <h2 class="t-h3">Built one at a time</h2>
      <p class="t-body">${PLANNED_GAMES.length ? `2048 is live. The other ${N_TOTAL - 1} games are queued on the bench and arrive in the open, each built to the same standard. If you want to see the road map, the <a class="link" href="/games/">catalog</a> shows every game and which shelf it belongs to.` : `All ${N_TOTAL} games are on the shelf, built one at a time to the same standard. The <a class="link" href="/games/">catalog</a> shows every game and which shelf it belongs to.`}</p>
      <h2 class="t-h3">Who builds 1UP</h2>
      <p class="t-body">1UP Games is built and maintained by <a class="link" href="https://x.com/annunjaya" target="_blank" rel="noopener noreferrer">@annunjaya</a> and <a class="link" href="https://x.com/1uprish" target="_blank" rel="noopener noreferrer">@1uprish</a>. The site, game code and tests are open on <a class="link" href="https://github.com/1uprish/1up" target="_blank" rel="noopener noreferrer">GitHub</a>, and progress notes go on X.</p>
      <h2 class="t-h3">Contact</h2>
      <p class="t-body">Found a bug, want a game added, or have a question? Email <a class="link" href="mailto:${SITE.email}">${SITE.email}</a>.</p>
    </div>
    <aside class="panel spec-card">
      <div class="panel__bar"><span class="t-label">Spec sheet</span><span class="t-label">v${SITE.version}</span></div>
      <dl class="spec-rows">
        <div><dt>Games on the shelf</dt><dd class="t-num">${N_TOTAL}</dd></div>
        <div><dt>Frameworks</dt><dd class="t-num">0</dd></div>
        <div><dt>Third-party scripts</dt><dd class="t-num">0</dd></div>
        <div><dt>Fonts</dt><dd class="t-num">2 · 52 KB</dd></div>
        <div><dt>Accounts</dt><dd class="t-num">0</dd></div>
        <div><dt>Works offline</dt><dd class="t-num">Yes</dd></div>
        <div><dt>Price</dt><dd class="t-num">$0</dd></div>
      </dl>
      <p class="spec-card__act"><a class="btn btn--primary btn--sm" href="/games/2048/">Play 2048 ${icon('arrowRight', 15)}</a><a class="btn btn--ghost btn--sm" href="/random/">Random game</a></p>
    </aside>
  </div>
</section>`;

  return layout({
    title: 'About',
    desc: `What 1UP Games is and how it is built: ${N_TOTAL} lightweight browser games, no accounts, no trackers, works offline.`,
    path: '/about/',
    pageId: 'about',
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'AboutPage', name: 'About 1UP Games', url: SITE.url + '/about/', mainEntity: Object.assign({ '@type': 'Organization' }, ORG_LD) },
      Object.assign({ '@context': 'https://schema.org' }, ORG_LD),
      crumbsLd([{ name: 'Home', href: '/' }, { name: 'About', href: '/about/' }]),
    ],
    content,
  });
}

export function pagePrivacy() {
  const content = `<section class="page-head">
  <div class="container">
    <h1 class="t-display page-head__title">We keep it<br>minimal<span class="hero__dot">.</span></h1>
    <p class="page-head__lede t-body">No accounts, no ads, no third-party trackers. Here is exactly what is stored, and where.</p>
  </div>
</section>
<section class="sec sec--flush">
  <div class="container prose-grid">
    <div class="prose">
      <h2 class="t-h3">Stored in your browser</h2>
      <p class="t-body">1UP Games uses <code>localStorage</code> for a small set of preferences and game saves. None of it leaves your device, and clearing site data removes all of it.</p>
      <ul class="ticks ticks--mono">
        <li><code>1up:theme</code>: light or dark preference.</li>
        <li><code>1up:sound</code>: whether game sounds are on.</li>
        <li><code>1up:favs</code>: games you saved with the star button.</li>
        <li><code>1up:recent</code>: the last games you opened, for the “Jump back in” row.</li>
        <li><code>1up:time</code>, <code>1up:time:days</code>, <code>1up:time:shelf</code>, <code>1up:time:games</code>, <code>1up:streak</code>: total time on 1UP Games, daily totals for the last year, time per shelf and per game, and your consecutive-day visit streak.</li>
        <li><code>1up:visits</code>: number of times you have opened 1UP Games, used to show the install hint once.</li>
        <li><code>1up:v1:&lt;game&gt;:*</code>: each game’s best scores, stats and, where useful, your game in progress.</li>
        <li><code>1up:v1:leaderboard:profile</code>, <code>1up:v1:leaderboard:platform</code>: your anonymous leaderboard token, chosen platform and typed username, set only when you add a score to the leaderboard.</li>
      </ul>
      <h2 class="t-h3">Optional global leaderboard</h2>
      <p class="t-body">If you tap <b>Add to leaderboard</b>, we store the X or Instagram username you type, your best score for that game and variant, and an anonymous player token in our own Cloudflare D1 leaderboard database. Your typed username is public on the leaderboard and links to that profile; it is not verified, and we never receive your password or account data. After you add once, finished games from this browser post their best score automatically until you clear site data. To remove a leaderboard entry, email <a class="link" href="mailto:${SITE.email}">${SITE.email}</a>.</p>
      <h2 class="t-h3">Offline cache</h2>
      <p class="t-body">A service worker stores the pages, styles, scripts and fonts you open so games load with no connection. The cache lives in your browser and is updated when you return to the site.</p>
      <h2 class="t-h3">Aggregate counts</h2>
      <p class="t-body">We count four things on our own server, without cookies: visits, page views, daily unique visitors and games played. Visits count once per browser tab session. Page views count each page load by path. Daily unique visitors are estimated by hashing the UTC day, a random daily salt, your connection IP and browser string with SHA-256; only that day’s count is kept, and the hash and salt are deleted after 48 hours. Games played counts once per game per tab session when you first interact with it. For layout planning we also keep anonymous heatmap buckets: clicks outside games and dialogs are counted in a 20 × 20 viewport grid, and the furthest scroll depth reached is counted once per page load, grouped by page type and desktop or mobile. These are aggregate counts only, with no session replay, mouse paths or identifiers. Only aggregate totals are stored. We do not store raw IP addresses, locations, game results or personal data with these counts, and there is no third-party analytics service. Each page view also adds aggregate totals for country code (from Cloudflare’s edge), device class, browser family, operating system family, primary language and referring host. We never store raw IP addresses, precise locations, full browser strings or full referrer URLs. The “playing now” badge uses a random temporary tab ID kept in memory for that page load; while a game page is open and visible it sends a heartbeat every 4 seconds with the game slug, and that row is deleted when the tab leaves or hidden for more than 10 seconds. No cookie, browser storage, IP address or personal data is stored with it. You can see the live totals on the <a class="link" href="/stats/">site stats page</a> and inspect the raw numbers at <a class="link" href="/api/stats">/api/stats</a>.</p>
      <h2 class="t-h3">Server logs</h2>
      <p class="t-body">Like any website, the host that serves these files keeps standard request logs (IP address, time, page, browser). We do not combine those logs with anything else or use them to build profiles.</p>
      <h2 class="t-h3">No tracking, no ads</h2>
      <p class="t-body">There are no cookies for tracking, no pixels, no third-party embeds and no ad networks on 1UP Games. The aggregate counts above are the only analytics. If that changes, this page will say so before anything is added.</p>
      <h2 class="t-h3">Contact</h2>
      <p class="t-body">Questions about privacy? Write to <a class="link" href="mailto:${SITE.email}">${SITE.email}</a>.</p>
      <p class="t-small">Last updated: December ${SITE.year}.</p>
    </div>
    <aside class="panel spec-card">
      <div class="panel__bar"><span class="t-label">At a glance</span><span class="t-label">Cookie-free</span></div>
      <dl class="spec-rows">
        <div><dt>Accounts</dt><dd class="t-num">None</dd></div>
        <div><dt>Leaderboard</dt><dd class="t-num">Optional</dd></div>
        <div><dt>Analytics</dt><dd class="t-num">Aggregate only</dd></div>
        <div><dt>Third-party scripts</dt><dd class="t-num">0</dd></div>
        <div><dt>Advertising</dt><dd class="t-num">None</dd></div>
        <div><dt>Local storage</dt><dd class="t-num">Prefs + scores</dd></div>
        <div><dt>Offline cache</dt><dd class="t-num">Pages + assets</dd></div>
      </dl>
      <p class="spec-card__act"><a class="btn btn--secondary btn--sm" href="/about/">About 1UP Games</a></p>
    </aside>
  </div>
</section>`;

  return layout({
    title: 'Privacy',
    desc: '1UP Games privacy: no accounts, no third-party analytics or tracking. Scores stay in your browser unless you optionally add a handle and score to the global leaderboard.',
    path: '/privacy/',
    pageId: 'privacy',
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Privacy', url: SITE.url + '/privacy/' },
      crumbsLd([{ name: 'Home', href: '/' }, { name: 'Privacy', href: '/privacy/' }]),
    ],
    content,
  });
}

export function pageRandom(urls) {
  const content = `<section class="page-head">
  <div class="container">
    <h1 class="t-display page-head__title">Finding a game<span class="hero__dot">.</span></h1>
    <p class="page-head__lede t-body">Picking a game at random. If nothing happens, <a class="link" href="/games/">browse all ${N_TOTAL} games</a>.</p>
  </div>
</section>`;
  const list = JSON.stringify(Array.isArray(urls) ? urls : []);
  const extraHead = `<script>(function(){var u=${list};if(!u.length)return;function go(a){location.replace(a[Math.floor(Math.random()*a.length)]);}if(navigator.onLine===false&&window.caches&&caches.match){Promise.all(u.map(function(x){return caches.match(x).then(function(r){return r?x:null;}).catch(function(){return null;});})).then(function(h){h=h.filter(Boolean);go(h.length?h:['/games/2048/']);}).catch(function(){go(['/games/2048/']);});}else{go(u);}})();</script>\n<noscript><meta http-equiv="refresh" content="0;url=/games/"></noscript>`;
  return layout({
    title: 'Random game',
    desc: `A random pick from all ${N_TOTAL} free browser games on 1UP Games. No install, no sign-up, works offline.`,
    path: '/random/',
    pageId: 'random',
    robots: 'noindex, follow',
    extraHead,
    content,
  });
}

export function page404() {
  const content = `<section class="page-head err">
  <div class="container">
    <p class="kicker"><i class="dot dot--accent"></i> Error 404 / Page not found</p>
    <p class="err__code t-num" aria-hidden="true">404</p>
    <h1 class="t-display page-head__title">This page is not<br>on the shelf<span class="hero__dot">.</span></h1>
    <p class="page-head__lede t-body">${PLANNED_GAMES.length ? `The link may be old, or the game may still be on the bench. Either way, there are ${N_TOTAL} games waiting in the catalog.` : `The link may be old or mistyped. Either way, all ${N_TOTAL} games are waiting in the catalog.`}</p>
    <p class="err__act"><a class="btn btn--primary" href="/games/">Browse ${N_TOTAL} games ${icon('arrowRight', 16)}</a><a class="btn btn--secondary" href="/">Back home</a><a class="btn btn--ghost" href="/random/">Random game</a></p>
  </div>
</section>`;
  return layout({
    title: 'Page not found',
    desc: `That page is not on the shelf. Browse all ${N_TOTAL} games on 1UP Games instead.`,
    path: '/404.html',
    pageId: 'notfound',
    robots: 'noindex',
    content,
  });
}

export function pageLeaderboard() {
  const options = LIVE_GAMES.slice().sort((a, b) => a.name.localeCompare(b.name))
    .map((g) => `<option value="${g.slug}" data-cat="${g.category}">${esc(g.name)}</option>`).join('');
  const shelfOptions = [
    `<option value="all">All shelves</option>`,
    ...CATEGORIES.map((c) => `<option value="${c.slug}">${esc(c.name)}</option>`),
  ].join('');
  const content = `<section class="page-head">
  <div class="container">
    <h1 class="t-display page-head__title">Global<br>leaderboards<span class="hero__dot">.</span></h1>
    <p class="page-head__lede t-body">Best scores for every game. Finish a game, add your X or Instagram handle, and your best lands here.</p>
  </div>
</section>
<section class="sec sec--flush">
  <div class="container lb-page" data-lb-page>
    <div class="filters lb-bar">
      <label class="filter-sort lb-fieldsel"><span class="t-label">Shelf</span><select class="lb-select" data-lb-shelf aria-label="Choose a shelf">${shelfOptions}</select></label>
      <label class="filter-sort lb-fieldsel"><span class="t-label">Game</span><select class="lb-select" data-lb-game aria-label="Choose a game">${options}</select></label>
      <div class="lb-variants" data-lb-variants role="group" aria-label="Board variant" hidden></div>
    </div>
    <div class="lb-me" data-lb-me hidden></div>
    <section class="lb-board" aria-labelledby="lb-board-title">
      <div class="lb-board__head">
        <h2 class="t-title" id="lb-board-title">Top players</h2>
        <span class="t-label lb-board__meta" data-lb-count></span>
      </div>
      <p class="lb-note" data-lb-note hidden></p>
      <div class="lb-loading" data-lb-loading>Loading leaderboard…</div>
      <ol class="lb-list" data-lb-list aria-live="polite"></ol>
      <div class="lb-empty" data-lb-empty hidden></div>
    </section>
    <p class="t-small lb-foot">Handles are self-entered and not verified. One best score per player, per game and variant. <a class="link" href="/privacy/">Privacy</a></p>
  </div>
</section>`;
  return layout({
    title: 'Global leaderboards',
    desc: 'Global best scores for every 1UP game. Add your X or Instagram handle after a game to join the board. No login, free to play.',
    path: '/leaderboard/',
    active: 'leaderboard',
    pageId: 'leaderboard',
    extraHead: `<link rel="stylesheet" href="/assets/css/leaderboard.css?v=${SITE.version}">`,
    extraScripts: `<script defer src="/assets/js/leaderboard.js?v=${SITE.version}"></script><script defer src="/assets/js/leaderboard-page.js?v=${SITE.version}"></script>`,
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Global leaderboards · 1UP Games', url: SITE.url + '/leaderboard/' },
      crumbsLd([{ name: 'Home', href: '/' }, { name: 'Leaderboard', href: '/leaderboard/' }]),
    ],
    content,
  });
}

export function pageStats() {
  const GH = 'https://github.com/1uprish/1up/blob/main/';
  const content = `<section class="page-head stats-head">
  <div class="container">
    <p class="t-label kicker">Live site stats</p>
    <h1 class="t-display page-head__title">The shelf,<br>by the numbers<span class="hero__dot">.</span></h1>
    <p class="page-head__lede t-body">Cookie-free counts from this site. No accounts, no stored IP addresses, no third-party trackers. Counts are public, including the raw JSON and the code that records them.</p>
  </div>
</section>
<section class="sec sec--flush">
  <div class="container stats-page" data-stats-root>
    <div class="stats-cards" aria-live="polite">
      <div class="stat-card"><span class="t-label">Total visits</span><strong class="t-num" data-stat="visits">–</strong><span class="t-small">Tab sessions, not unique people</span></div>
      <div class="stat-card"><span class="t-label">Visits today</span><strong class="t-num" data-stat="today">–</strong><span class="t-small" data-stat="day">UTC day</span></div>
      <div class="stat-card"><span class="t-label">Unique today</span><strong class="t-num" data-stat="unique">–</strong><span class="t-small">Daily salted hash, no IP stored</span></div>
      <div class="stat-card"><span class="t-label">Games played</span><strong class="t-num" data-stat="plays">–</strong><span class="t-small">First interaction per game per session</span></div>
      <div class="stat-card"><span class="t-label">Plays today</span><strong class="t-num" data-stat="playsToday">–</strong><span class="t-small">Live games only</span></div>
      <div class="stat-card"><span class="t-label">Page views</span><strong class="t-num" data-stat="pageviews">–</strong><span class="t-small">All pages, one per load</span></div>
    </div>
    <p class="t-small stats-note" data-stats-note>Loading live counts…</p>
    <div class="stats-grid">
      <section class="panel stats-panel" aria-labelledby="stats-games-h">
        <div class="panel__bar"><h2 class="t-label" id="stats-games-h">Most played games</h2><span class="t-label" data-stats-games-count>Plays</span></div>
        <ol class="stats-list" data-stats-games></ol>
        <p class="t-small stats-empty" data-stats-games-empty hidden>No games played yet. Be the first.</p>
      </section>
      <section class="panel stats-panel" aria-labelledby="stats-days-h">
        <div class="panel__bar"><h2 class="t-label" id="stats-days-h">Visits and uniques, last 30 days</h2><span class="stats-legend"><i class="stats-legend__v"></i>Visits <i class="stats-legend__u"></i>Unique</span></div>
        <div class="stats-bars" data-stats-days role="img" aria-label="Daily visits and unique visitors chart"></div>
        <div class="stats-bars__axis" data-stats-axis aria-hidden="true"></div>
        <p class="t-small stats-empty" data-stats-days-empty hidden>No visits recorded yet.</p>
      </section>
    </div>
    <section class="panel stats-panel" aria-labelledby="stats-pages-h">
      <div class="panel__bar"><h2 class="t-label" id="stats-pages-h">Most viewed pages</h2><span class="t-label">Page views</span></div>
      <ol class="stats-list stats-list--pages" data-stats-pages></ol>
      <p class="t-small stats-empty" data-stats-pages-empty hidden>No page views recorded yet.</p>
    </section>
    <div class="stats-grid">
      <section class="panel stats-panel" aria-labelledby="stats-geo-h">
        <div class="panel__bar"><h2 class="t-label" id="stats-geo-h">Top countries</h2><span class="t-label">Page views</span></div>
        <ol class="stats-list stats-list--compact" data-stats-countries></ol>
        <p class="t-small stats-empty" data-stats-geo-empty hidden>No country data yet.</p>
      </section>
      <section class="panel stats-panel" aria-labelledby="stats-tech-h">
        <div class="panel__bar"><h2 class="t-label" id="stats-tech-h">Devices, browsers and systems</h2><span class="t-label">Page views</span></div>
        <div class="stats-tech" data-stats-tech></div>
        <p class="t-small stats-empty" data-stats-tech-empty hidden>No device data yet.</p>
      </section>
    </div>
    <div class="stats-grid">
      <section class="panel stats-panel" aria-labelledby="stats-ref-h">
        <div class="panel__bar"><h2 class="t-label" id="stats-ref-h">Referrer hosts</h2><span class="t-label">Landing page views</span></div>
        <ol class="stats-list stats-list--compact" data-stats-referrers></ol>
        <p class="t-small stats-empty" data-stats-ref-empty hidden>No referrer data yet.</p>
      </section>
      <section class="panel stats-panel" aria-labelledby="stats-lang-h">
        <div class="panel__bar"><h2 class="t-label" id="stats-lang-h">Languages</h2><span class="t-label">Page views</span></div>
        <ol class="stats-list stats-list--compact" data-stats-languages></ol>
        <p class="t-small stats-empty" data-stats-lang-empty hidden>No language data yet.</p>
      </section>
    </div>
    <section class="panel stats-panel stats-heat" aria-labelledby="stats-heat-h">
      <div class="panel__bar stats-heat__bar">
        <h2 class="t-label" id="stats-heat-h">Click and scroll heatmap</h2>
        <div class="stats-heat__controls">
          <label class="stats-heat__sel"><span class="t-label">Page</span><select data-heat-page aria-label="Heatmap page"><option value="home">Home</option><option value="catalog">All games</option><option value="game">Game pages</option><option value="scores">My scores</option><option value="about">About</option><option value="privacy">Privacy</option></select></label>
          <label class="stats-heat__sel"><span class="t-label">Device</span><select data-heat-device aria-label="Heatmap device"><option value="desktop">Desktop</option><option value="mobile">Mobile</option></select></label>
        </div>
      </div>
      <div class="stats-heat__body">
        <div class="stats-heat__map">
          <div class="heat-frame" data-heat-frame><iframe class="heat-bg" data-heat-iframe tabindex="-1" aria-hidden="true" loading="lazy" sandbox="allow-same-origin" title="Reference page behind the heatmap"></iframe><div class="heat-grid" data-heat-grid role="img" aria-label="Click heatmap, 20 by 20 grid"></div></div>
          <p class="t-small stats-heat__note" data-heat-summary>Loading heatmap…</p>
        </div>
        <div class="stats-heat__side">
          <h3 class="t-label">Scroll depth reached</h3>
          <div class="heat-scroll" data-heat-scroll></div>
          <p class="t-small stats-empty" data-heat-empty hidden>No heatmap data yet for this page and device.</p>
          <p class="t-small stats-heat__method">The grid sits over the live page at the standard 1280×800 desktop or 390×844 mobile viewport. Clicks are bucketed where they land in the visible viewport, so use scroll depth for how far people read. Aggregate counts only: no session replay, no mouse paths, no identifiers.</p>
        </div>
      </div>
    </section>
    <section class="panel stats-about" aria-labelledby="stats-about-h">
      <h2 class="t-label panel__h" id="stats-about-h">How these numbers are counted</h2>
      <ul class="ticks">
        <li><strong>Visits:</strong> one per browser tab session, recorded as a daily UTC total. This is not a count of people.</li>
        <li><strong>Unique visitors:</strong> once per UTC day, using a SHA-256 hash of the day, a random daily salt, the connection IP and browser string. Only the day's count is kept; the hashes and salts are deleted after 48 hours. No raw IP or browser string is stored.</li>
        <li><strong>Games played:</strong> one per game per tab session, on the first click, tap or key press inside that game. Stored as a total and a daily count per game.</li>
        <li><strong>Page views:</strong> one for each page load, grouped by path and daily UTC total. The stats page itself is not counted. Obvious bots and command-line clients are skipped.</li>
        <li><strong>Visitor details:</strong> each page view also adds aggregate totals for country code (from Cloudflare’s edge), device class, browser family, operating system family, primary language and referring host. We never store raw IP addresses, precise locations, full browser strings or full referrer URLs.</li>
        <li>No cookies, names, emails, locations, game results or cross-site data are collected. Counts live in Cloudflare D1 and are served only from the Cloudflare site; the GitHub Pages mirror and offline play are not counted.</li>
      </ul>
      <p class="t-small">Inspect the live totals as JSON at <a class="link" href="/api/stats">/api/stats</a>, read the <a class="link" href="/privacy/">privacy page</a>, or check the open-source counter code:
        <a class="link" href="${GH}functions/api/visit.js">visit.js</a>,
        <a class="link" href="${GH}functions/api/play.js">play.js</a>,
        <a class="link" href="${GH}functions/api/pageview.js">pageview.js</a>,
        <a class="link" href="${GH}functions/api/heat.js">heat.js</a>,
        <a class="link" href="${GH}functions/api/stats.js">stats.js</a> and
        <a class="link" href="${GH}scripts/analytics.sql">analytics.sql</a>.</p>
    </section>
  </div>
</section>`;
  return layout({
    title: 'Site stats',
    desc: 'Live, cookie-free counts for 1UP Games: visits, daily unique visitors, games played, page views and the most played games. No accounts, no stored IP addresses, no third-party trackers.',
    path: '/stats/',
    active: 'stats',
    pageId: 'stats',
    extraHead: '<link rel="stylesheet" href="/assets/css/stats.css?v=' + SITE.version + '">',
    extraScripts: '<script defer src="/assets/js/stats.js?v=' + SITE.version + '"></script>',
    content,
  });
}
