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

const N_TOTAL = GAMES.length;
const N_LIVE = LIVE_GAMES.length;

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

function header(active) {
  const cur = (key) => (active === key ? ' aria-current="page"' : '');
  const primary = ['number', 'word', 'board', 'card', 'arcade'];
  const mainCats = CATEGORIES.filter((c) => primary.includes(c.slug));
  const moreCats = CATEGORIES.filter((c) => !primary.includes(c.slug));
  const nav = [
    `<a href="/games/"${cur('games')}>All games</a>`,
    ...mainCats.map((c) => `<a href="/${c.slug}/"${cur(c.slug)}>${c.name}</a>`),
    moreCats.length
      ? `<details class="navmore"><summary>More</summary><div class="navmore__menu">${moreCats.map((c) => `<a href="/${c.slug}/"${cur(c.slug)}>${c.name}</a>`).join('')}</div></details>`
      : '',
  ].join('');
  const mnav = [
    `<a href="/games/"${cur('games')}><span class="mnav__l">${icon('grid', 16)}All games</span><span class="t-label">${N_TOTAL}</span></a>`,
    ...CATEGORIES.map(
      (c) =>
        `<a href="/${c.slug}/"${cur(c.slug)}>${c.name}<span class="t-label">${gamesInCategory(c.slug).length}</span></a>`,
    ),
    `<a href="/random/"><span class="mnav__l">${icon('shuffle', 16)}Random game</span></a>`,
    `<a href="/scores/"${cur('scores')}><span class="mnav__l">${icon('star', 16)}My scores</span><span class="t-label">Local</span></a>`,
  ].join('');
  return `<a class="skip" href="#main">Skip to content</a>
<header class="hdr">
  <div class="container hdr__in">
    <a class="brand" href="/" aria-label="1UP home"><span class="brand__mark" aria-hidden="true">1UP</span><span class="brand__domain">${SITE.domain}</span></a>
    <nav class="nav" aria-label="Primary">${nav}</nav>
    <div class="hdr__act">
      <button class="srch" type="button" data-search-open aria-label="Search games">
        ${icon('search', 17)}<span class="srch__txt">Search games</span><kbd class="kbd" data-kbd-cmd>⌘K</kbd>
      </button>
      <button class="icon-btn" type="button" data-theme-toggle aria-label="Switch theme" aria-pressed="false">
        <span class="i-sun">${icon('sun', 18)}</span><span class="i-moon">${icon('moon', 18)}</span>
      </button>
      <button class="icon-btn" type="button" data-sound-toggle aria-label="Mute sounds" aria-pressed="true">
        <span class="i-snd-on">${icon('volume', 18)}</span><span class="i-snd-off">${icon('mute', 18)}</span>
      </button>
      <a class="icon-btn hdr__scores" href="/scores/" aria-label="Your local scores"${cur('scores')}>${icon('star', 18)}</a>
      <a class="btn btn--secondary btn--sm hdr__rand" href="/random/" aria-label="Play a random game">${icon('shuffle', 15)}<span>Random</span></a>
      <button class="icon-btn menu-btn" type="button" data-menu-toggle aria-label="Open menu" aria-expanded="false" aria-controls="mnav"><span class="i-menu">${icon('menu', 18)}</span><span class="i-close">${icon('close', 18)}</span></button>
    </div>
  </div>
  <nav class="mnav" id="mnav" data-mobile-nav aria-label="Mobile" hidden>${mnav}</nav>
</header>`;
}

function footer() {
  const shelves = CATEGORIES.map(
    (c) => `<li><a href="/${c.slug}/">${c.title}</a></li>`,
  ).join('');
  const play = [
    ...['2048', 'wordle', 'wall-go', 'solitaire', 'typing-test', 'snake']
      .map((slug) => GAME_BY_SLUG[slug])
      .filter((g) => g && g.live)
      .map((g) => `<li><a href="${g.url}">${g.name}</a></li>`),
    `<li class="ftr__more"><a href="/games/">All ${N_TOTAL} games ${icon('arrowRight', 13)}</a></li>`,
    `<li><a href="/random/">Random game</a></li>`,
  ].join('');
  return `<footer class="ftr">
  <div class="container">
    <div class="ftr__grid">
      <div class="ftr__brand">
        <a class="brand" href="/" aria-label="1UP home"><span class="brand__mark" aria-hidden="true">1UP</span><span class="brand__domain">${SITE.domain}</span></a>
        <p class="t-small ftr__tag">${SITE.tagline} A shelf of small, fast browser games that stay out of your way.</p>
        <p class="ftr__pills"><span class="tag">${icon('off', 12)} Offline <span data-offline hidden>ready</span><span data-offline-wait>caching…</span></span><span class="tag">No accounts</span><button class="tag ftr__save" type="button" data-save-all hidden>Save all games for offline</button></p>
        <p class="ftr__time"><span class="t-label">Time on 1UP</span><span class="t-num" data-time-here>0:00</span><span class="ftr__time-total" data-time-total></span></p>
      </div>
      <nav aria-label="Shelves"><h2 class="t-label ftr__h">Shelves</h2><ul class="ftr__list">${shelves}</ul></nav>
      <nav aria-label="Play"><h2 class="t-label ftr__h">Play</h2><ul class="ftr__list">${play}</ul></nav>
      <nav aria-label="Site"><h2 class="t-label ftr__h">Site</h2><ul class="ftr__list"><li><a href="/scores/">My scores</a></li><li><a href="/about/">About</a></li><li><a href="/privacy/">Privacy</a></li><li><a href="mailto:${SITE.email}">Contact</a></li><li><a href="/sitemap.xml">Sitemap</a></li><li><a href="#shortcuts" data-shortcuts-open>Shortcuts</a></li></ul></nav>
    </div>
    <div class="ftr__base">
      <span>© ${SITE.year} ${SITE.domain}</span>
      <span class="t-label">Built light · Runs local</span>
      <span class="t-label">v${SITE.version}</span>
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

function gcard(g, { wide = false } = {}) {
  const cat = CATEGORY_BY_SLUG[g.category];
  const timeTxt = String(g.meta.time || '');
  const tm = timeTxt.match(/(\d+)\D+(\d+)/) || timeTxt.match(/(\d+)/);
  const toMin = (v) => /sec/i.test(timeTxt) ? Math.round(Number(v) / 60 * 100) / 100 : Number(v);
  const tmin = tm ? toMin(tm[1]) : 0, tmax = tm ? toMin(tm[2] !== undefined ? tm[2] : tm[1]) : tmin;
  if (g.live) {
    return `<article class="gcard gcard--live pig-${cat.slug}${wide ? ' gcard--wide' : ''}" data-game-card data-category="${cat.slug}" data-state="live" data-name="${esc(g.name.toLowerCase())}" data-tmin="${tmin}" data-tmax="${tmax}">
      <a class="gcard__link" href="${g.url}" aria-label="Play ${esc(g.name)}"></a>
      <div class="gcard__art">${artFor(g)}</div>
      <div class="gcard__body">
        <div class="gcard__meta"><span class="tag tag--pig"><i class="dot dot--pig"></i>${cat.name}</span><span class="t-label gcard__spec">${g.meta.players} · ${g.meta.time}</span></div>
        <h3 class="gcard__title ${wide ? 't-display gcard__title--xl' : 't-title'}">${esc(g.name)}</h3>
        <p class="gcard__desc ${wide ? 't-body' : 't-small'}">${esc(g.blurb)}</p>
        <div class="gcard__foot"><span class="gcard__play">Play ${icon('arrowRight', 16)}</span><span class="t-label gcard__code">${g.code}</span></div>
      </div>
      <button class="fav" type="button" data-fav="${g.slug}" aria-pressed="false" aria-label="Save ${esc(g.name)} to favorites">${icon('star', 16)}</button>
    </article>`;
  }
  return `<article class="gcard gcard--soon pig-${cat.slug}" data-game-card data-category="${cat.slug}" data-state="soon" data-name="${esc(g.name.toLowerCase())}">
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
  const fullTitle = title.includes(SITE.name) ? title : `${title} · ${SITE.name}`;
  const ogImg = ogImage || `${SITE.url}/assets/img/og.png`;
  const ogAlt = ogImageAlt || `1UP: ${SITE.tagline}`;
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
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${SITE.name}">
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
<link rel="stylesheet" href="/assets/css/site.css">
${extraHead}
${ldScripts(jsonLd)}
<script defer src="/assets/js/games-data.js"></script>
<script defer src="/assets/js/site.js"></script>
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
    q: 'What is 1UP?',
    a: `1UP is a shelf of free browser games on ${SITE.domain}: 2048, a daily word game, Wall Go, Solitaire, Sudoku and more. Every game opens in your browser with no install and no sign-up, and keeps working offline once loaded.`,
  },
  {
    q: 'Are the games really free?',
    a: PLANNED_GAMES.length ? `Yes. No accounts, no paywall, no ads between moves. ${N_LIVE} of the ${N_TOTAL} games are ready now, and the rest are being built to the same spec one at a time.` : `Yes. No accounts, no paywall, no ads between moves. All ${N_TOTAL} games are free, each built to the same spec.`,
  },
  {
    q: 'Do I need an account?',
    a: 'No. Scores, stats, favorites and theme are saved in this browser only. There is nothing to sign in to and nothing is sent to a server.',
  },
  {
    q: 'Do the games work offline?',
    a: 'Yes. Every game you open is saved on your device, so it keeps working with no connection. To take the whole shelf offline, press Save all games for offline in the footer. You can also install 1UP as an app from your browser menu.',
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
  const tickets = [GAME_BY_SLUG.wordle, GAME_BY_SLUG['wall-go'], GAME_BY_SLUG.solitaire].filter((g) => g && !g.live);
  const benchPanel = next.length
    ? `<aside class="panel bench" aria-label="On the bench">
        <div class="panel__bar"><span class="t-label">On the bench</span><span class="t-label">Next up</span></div>
        <ol class="bench__list">${next.map((g) => `<li class="pig-${g.category}"><span class="t-num bench__n">${g.code}</span><div class="bench__txt"><div class="t-title">${esc(g.name)}</div><p class="t-small">${esc(g.blurb)}</p></div><span class="tag tag--soon">Soon</span></li>`).join('')}</ol>
        <p class="t-small bench__note">One at a time, to the same spec. <a class="link" href="#bench">See the full bench</a></p>
      </aside>`
    : '';
  const liveSection =
    LIVE_GAMES.length >= 4
      ? `<div class="catalog-grid">${LIVE_GAMES.slice(0, 8).map((g) => gcard(g)).join('')}</div>`
      : `<div class="live-grid">${gcard(LIVE_GAMES[0], { wide: true })}${benchPanel}</div>`;
  const benchCols = CATEGORIES.map((cat) => {
    const list = plannedInCategory(cat.slug);
    return `<div class="bench-col pig-${cat.slug}">
      <div class="bench-col__head"><span class="tag tag--pig"><i class="dot dot--pig"></i>${cat.name}</span><span class="t-label">${list.length} queued</span></div>
      <ul class="bench-rows">${list.map((g) => `<li><span>${esc(g.name)}</span><span class="t-label">${g.code}</span></li>`).join('')}</ul>
    </div>`;
  }).join('');

  const content = `<section class="hero">
  <div class="container hero__grid">
    <div class="hero__copy">
      <p class="kicker"><i class="dot dot--accent"></i> Free browser games · No install · Works offline</p>
      <h1 class="t-display hero__title">Play anything.<br>Install nothing<span class="hero__dot">.</span></h1>
      <p class="hero__sub">2048, Daily Word, Wall Go, Solitaire and the rest of the classics, rebuilt to open in a blink, run in your browser and keep working with no Wi-Fi. No accounts. No trackers. No “download our app”.</p>
      <button class="searchbar" type="button" data-search-open>
        ${icon('search', 19)}<span class="searchbar__ph">Search ${N_TOTAL} games, try “Wall Go”</span><kbd class="kbd" data-kbd-cmd>⌘K</kbd>
      </button>
      <div class="hero__chips"><span class="t-label hero__chips-h">Browse</span>${CATEGORIES.map((c) => `<a class="chip pig-${c.slug}" href="/${c.slug}/"><i class="dot dot--pig"></i>${c.name}</a>`).join('')}</div>
      <div class="recent" data-continue hidden></div>
      <div class="recent" data-recent hidden></div>
    </div>
    <div class="hero__stage">
      <div class="console pig-${CATEGORY_BY_SLUG[live.category].slug}">
        <div class="console__bar"><span class="t-label">1UP // Shelf ${live.code}</span></div>
        <div class="console__art">${artFor(live)}</div>
        <div class="console__foot">
          <div><div class="t-label">${live.categoryName} · ${live.meta.players} · ${live.meta.time}</div><div class="console__name">${esc(live.name)}</div></div>
          <a class="btn btn--primary" href="${live.url}">Play ${esc(live.name)} ${icon('arrowRight', 16)}</a>
        </div>
      </div>
      ${tickets.length ? `<div class="tickets">
        <span class="t-label tickets__h">Next on the bench</span>
        ${tickets.map((g) => `<div class="ticket pig-${g.category}"><i class="dot dot--pig"></i><span class="ticket__name">${esc(g.name)}</span><span class="t-label ticket__code">${g.code}</span></div>`).join('')}
      </div>` : ''}
    </div>
  </div>
</section>

<section class="specs" aria-label="1UP at a glance">
  <div class="container specs__grid">
    <div class="spec"><span class="t-label">Sign-ups</span><span class="spec__v t-num">0</span><span class="t-small">Open a game, start playing.</span></div>
    <div class="spec"><span class="t-label">Fonts loaded</span><span class="spec__v t-num">52<span class="spec__u">KB</span></span><span class="t-small">No framework, no bloat.</span></div>
    <div class="spec"><span class="t-label">Works offline</span><span class="spec__v t-num">100<span class="spec__u">%</span></span><span class="t-small">Open once, keep playing offline.</span></div>
    <div class="spec"><span class="t-label">Price</span><span class="spec__v t-num">$0</span><span class="t-small">Free forever, no paywall.</span></div>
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
      <div class="why"><span class="t-label">A / Private</span><h3 class="t-h3">No accounts. No tracking.</h3><p class="t-body">Scores, stats and settings live in this browser only. There is nothing to sign into and nothing sent to a server.</p></div>
      <div class="why"><span class="t-label">B / Offline</span><h3 class="t-h3">Works with no Wi-Fi.</h3><p class="t-body">Games you open stay cached on your device, and one button in the footer saves the whole shelf for offline. Play on the plane, on the bus, in the basement.</p></div>
      <div class="why"><span class="t-label">C / Light</span><h3 class="t-h3">Small on purpose.</h3><p class="t-body">Two font files, no frameworks, no image files. Every page is static HTML and loads fast, even on a slow connection.</p></div>
      <div class="why"><span class="t-label">D / Consistent</span><h3 class="t-h3">One spec for every game.</h3><p class="t-body">Keyboard and touch parity, dark mode, undo where it makes sense, saved best scores and a board that fits your screen.</p></div>
    </div>
  </div>
</section>

<section class="sec sec--rule" id="faq">
  <div class="container faq-wrap">
    ${secHead(PLANNED_GAMES.length ? '05' : '04', 'Questions', 'Good questions')}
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
    },
    faqLd(HOME_FAQ),
  ];

  return layout({
    title: `${SITE.name}: ${SITE.tagline} Free browser games, offline`,
    desc: SITE.description,
    path: '/',
    active: 'home',
    pageId: 'home',
    ogTitle: `${SITE.name}: ${SITE.tagline}`,
    extraScripts: '<script defer src="/assets/js/home.js"></script>',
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
    ${crumbs([{ name: 'Home', href: '/' }, { name: 'All games', href: '/games/' }])}
    <p class="kicker">Catalog / ${N_TOTAL} games</p>
    <h1 class="t-display page-head__title">Every game<br>on the shelf<span class="hero__dot">.</span></h1>
    <p class="page-head__lede t-body">${PLANNED_GAMES.length ? `${N_LIVE} live right now, ${PLANNED_GAMES.length} on the bench. Playable games come first; queued ones show the shelf they will land on.` : `${N_TOTAL} games across ${shelfCount.toLowerCase()} shelves. One spec, nothing to install.`} Filter by shelf or search by name.</p>
  </div>
</section>
<section class="sec sec--flush">
  <div class="container">
    <div class="filters">
      <div class="chips" role="group" aria-label="Filter games">${chips}</div>
      <div class="filters__tools">
        <label class="filter-search">${icon('search', 16)}<input type="search" placeholder="Filter by name…" aria-label="Filter games by name" data-catalog-filter autocomplete="off" spellcheck="false"></label>
        <label class="filter-sort"><span class="t-label">Sort</span><select data-catalog-sort aria-label="Sort games"><option value="default">Shelf order</option><option value="az">A to Z</option><option value="short">Shortest</option><option value="long">Longest</option></select></label>
      </div>
    </div>
    <p class="t-label filters__count" data-catalog-count aria-live="polite">${N_TOTAL} games</p>
    <h2 class="sr-only">All ${N_TOTAL} games</h2>
    <div class="catalog-grid" data-catalog>${ordered.map((g) => gcard(g)).join('')}</div>
    <div class="empty" data-catalog-empty hidden>
      <p class="t-h3">Nothing matches that.</p>
      <p class="t-small">Try a shelf name like “word” or “card”, or clear the filter.</p>
    </div>
  </div>
</section>`;

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `All ${N_TOTAL} games`,
      url: SITE.url + '/games/',
      description: `The full 1UP catalog: ${N_TOTAL} free browser games across ${CATEGORIES.map((c) => c.name.toLowerCase()).join(', ')} shelves.`,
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
    desc: clip(`Browse all ${N_TOTAL} free browser games on 1UP: 2048, Daily Word, Wall Go, Solitaire, Sudoku, Chess and more. No install, works offline.`, 158),
    path: '/games/',
    active: 'games',
    pageId: 'catalog',
    extraScripts: '<script defer src="/assets/js/catalog.js"></script>',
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
    ? `<div class="catalog-grid catalog-grid--live">${live.map((g) => gcard(g)).join('')}</div>`
    : `<div class="notice"><p class="t-title">Nothing live on this shelf yet.</p><p class="t-small">It is next in the build queue. In the meantime, 2048 is on the Number shelf, or browse the full catalog.</p><p class="notice__act"><a class="btn btn--primary btn--sm" href="/games/2048/">Play 2048 ${icon('arrowRight', 15)}</a><a class="btn btn--ghost btn--sm" href="/games/">All games</a></p></div>`;

  const content = `<section class="page-head pig-${cat.slug}">
  <div class="container">
    ${crumbs([{ name: 'Home', href: '/' }, { name: cat.name, href: path }])}
    <p class="kicker"><i class="dot dot--pig"></i> Shelf ${cat.prefix} / ${cat.name}</p>
    <h1 class="t-display page-head__title">${esc(cat.title)}<span class="hero__dot">.</span></h1>
    <p class="page-head__lede t-body">${esc(cat.intro)}</p>
    <ul class="page-head__meta"><li><span class="t-num">${live.length}</span> <span class="t-label">${live.length === 1 ? 'game' : 'games'}</span></li>${planned.length ? `<li><span class="t-num">${planned.length}</span> <span class="t-label">on the bench</span></li>` : ''}<li><span class="t-label">Offline ready</span></li></ul>
  </div>
</section>
<section class="sec sec--flush">
  <div class="container">
    ${secHead('01', 'Games', 'Play now')}
    ${liveBlock}
  </div>
</section>
${planned.length ? `<section class="sec sec--rule">
  <div class="container">
    ${secHead('02', 'The bench', 'Queued on this shelf')}
    <ul class="queue">${planned.map((g) => `<li class="pig-${cat.slug}"><span class="t-num queue__n">${g.code}</span><div class="queue__txt"><span class="t-title">${esc(g.name)}</span><span class="t-small">${esc(g.blurb)}</span></div><span class="tag tag--soon">Soon</span></li>`).join('')}</ul>
  </div>
</section>` : ''}
<section class="sec sec--rule">
  <div class="container faq-wrap">
    ${secHead(planned.length ? '03' : '02', 'Questions', `${cat.name} FAQ`)}
    ${faqBlock(cat.faq)}
  </div>
</section>
<section class="sec sec--rule">
  <div class="container">
    ${secHead(planned.length ? '04' : '03', 'Other shelves', 'Keep browsing')}
    <div class="shelves shelves--more">${others.map(shelfTile).join('')}</div>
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
    desc: clip(`${cat.short} ${live.length} ${live.length === 1 ? 'game' : 'games'} on 1UP. Free, no sign-up, works offline.`, 158),
    path,
    active: cat.slug,
    pageId: 'shelf',
    jsonLd,
    content,
  });
}

// ---------------------------------------------------------------------------
// Game view: 2048
// ---------------------------------------------------------------------------



function sidebar(g, next) {
  const cat = CATEGORY_BY_SLUG[g.category];
  return `<aside class="side" aria-label="How to play ${esc(g.name)}">
  <section class="panel">
    <h2 class="t-label panel__h">How to play</h2>
    <ol class="steps">${g.howTo.map((s, i) => `<li><span class="t-num steps__n">${pad2(i + 1)}</span><p>${esc(s)}</p></li>`).join('')}</ol>
  </section>
  <section class="panel">
    <h2 class="t-label panel__h">Controls</h2>
    <dl class="keys">${g.controls
      .map(
        ([what, keys, note]) =>
          `<div class="keys__row"><dt>${esc(what)}</dt><dd>${keys.map((k) => `<kbd class="kbd">${esc(k)}</kbd>`).join(' ')}${note ? `<span class="keys__note t-small">${esc(note)}</span>` : ''}</dd></div>`,
      )
      .join('')}</dl>
  </section>
  <section class="panel">
    <h2 class="t-label panel__h">Tips</h2>
    <ul class="ticks">${g.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
  </section>
  <section class="panel">
    <h2 class="t-label panel__h">Questions</h2>
    <div class="side__faq">${faqBlock(g.faq)}</div>
  </section>
  <p class="side__note t-small"><i class="dot dot--pig"></i> ${esc(g.name)} runs entirely in your browser. Best scores and progress stay in this browser, and the game keeps working offline.</p>
  ${next ? `<p class="side__next t-small"><span class="t-label">Next up</span><a class="link" href="${next.url}">${esc(next.name)} ${icon('arrowRight', 13)}</a></p>` : ''}
</aside>`;
}

export function pageGame(g) {
  const cat = CATEGORY_BY_SLUG[g.category];
  const path = g.url;
  const viewFn = VIEWS[g.slug];
  const otherShelf = LIVE_GAMES.filter((x) => x.category !== g.category);
  const nextGame = otherShelf.length ? otherShelf[(LIVE_GAMES.indexOf(g) * 7 + 3) % otherShelf.length] : null;
  const view = typeof viewFn === 'function' ? viewFn(g) : '';
  const related = gamesInCategory(g.category)
    .filter((x) => x.slug !== g.slug)
    .sort((a, b) => Number(b.live) - Number(a.live))
    .slice(0, 4);
  const crumbItems = [
    { name: 'Home', href: '/' },
    { name: cat.name, href: `/${cat.slug}/` },
    { name: g.name, href: path },
  ];

  const content = `<section class="play-head pig-${cat.slug}">
  <div class="container">
    ${crumbs(crumbItems)}
    <div class="play-head__row">
      <div class="play-head__titles">
        <p class="kicker"><i class="dot dot--pig"></i> ${cat.name} shelf · ${g.code} · ${g.meta.players}</p>
        <h1 class="t-display play-head__title">${esc(g.name)}</h1>
        <p class="play-head__tag">${esc(g.tagline)}</p>
      </div>
      <div class="play-head__act">
        <button class="btn btn--secondary btn--sm" type="button" data-fav="${g.slug}" aria-pressed="false" aria-label="Save ${esc(g.name)} to favorites">${icon('star', 15)}<span data-fav-label>Save</span></button>
        <button class="btn btn--secondary btn--sm" type="button" data-fullscreen hidden>${icon('expand', 15)}<span data-fs-label>Fullscreen</span></button>
      </div>
    </div>
    <ul class="play-meta">
      <li>${icon('user', 15)}<span>${esc(g.meta.players)}</span></li>
      <li>${icon('bolt', 15)}<span>${esc(g.meta.time)}</span></li>
      <li><i class="dot dot--accent"></i><span>Works offline</span></li>
      <li><span>Free · no sign-up</span></li>
    </ul>
  </div>
</section>

<section class="play" aria-label="Play ${esc(g.name)}">
  <div class="container">
    <div class="play-grid">
      <div class="game__panel" data-game-panel>${view}</div>
      ${sidebar(g, nextGame)}
    </div>
  </div>
</section>

<section class="sec sec--rule" id="about-game">
  <div class="container about-game">
    <div>
      <p class="kicker">About ${esc(g.name)}</p>
      <h2 class="t-h2">${esc(g.tagline)}</h2>
    </div>
    <div class="about-game__copy">
      <p class="t-body">${esc(g.intro)}</p>
      <p class="t-small">More ${cat.name.toLowerCase()} games: <a class="link" href="/${cat.slug}/">browse the ${esc(cat.title.toLowerCase())} shelf ${icon('arrowRight', 14)}</a></p>
    </div>
  </div>
</section>

<section class="sec sec--rule">
  <div class="container">
    ${secHead('More', `Shelf ${cat.prefix}`, `More ${cat.name.toLowerCase()} games`)}
    <div class="catalog-grid">${related.map((x) => gcard(x)).join('')}</div>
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
      genre: ['Puzzle', cat.name],
      playMode: 'SinglePlayer',
      operatingSystem: 'Any modern browser',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      isAccessibleForFree: true,
      publisher: { '@type': 'Organization', name: SITE.name, url: SITE.url + '/' },
    },
    crumbsLd(crumbItems),
    faqLd(g.faq),
  ];

  const extraHead = `<link rel="stylesheet" href="/assets/css/${g.css}">`;
  const extraScripts = `<script defer src="/assets/js/${g.js}"></script>`;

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

export function pageScores() {
  const filters = [
    `<button class="chip chip--btn is-on" type="button" data-sc-filter="all" aria-pressed="true">All<span class="chip__n">${N_LIVE}</span></button>`,
    ...CATEGORIES.map((c) => `<button class="chip chip--btn pig-${c.slug}" type="button" data-sc-filter="${c.slug}" aria-pressed="false"><i class="dot dot--pig"></i>${c.name}<span class="chip__n">${liveInCategory(c.slug).length}</span></button>`),
  ].join('');
  const content = `<section class="page-head">
  <div class="container">
    ${crumbs([{ name: 'Home', href: '/' }, { name: 'My scores', href: '/scores/' }])}
    <p class="kicker"><i class="dot dot--accent"></i> Local leaderboard · This browser only</p>
    <h1 class="t-display page-head__title">Your scores<span class="hero__dot">.</span></h1>
    <p class="page-head__lede t-body">Every personal best on 1UP is saved in this browser. Nothing is uploaded, there is no account and no server. This page reads your own records straight from local storage, online or offline.</p>
  </div>
</section>
<section class="sec sec--flush">
  <div class="container">
    <div class="sc-summary" data-sc-summary>
      <div class="sc-stat"><span class="t-label">Games with a record</span><span class="sc-stat__v t-num"><span data-sc-played>0</span><span class="sc-stat__of">/${N_LIVE}</span></span><span class="t-small sc-stat__note" data-sc-shelves>Start any game to put a score on the board.</span></div>
      <div class="sc-stat"><span class="t-label">Wins &amp; solves</span><span class="sc-stat__v t-num" data-sc-wins>0</span><span class="t-small sc-stat__note">Across every game that tracks wins or puzzles.</span></div>
      <div class="sc-stat"><span class="t-label">Best streak</span><span class="sc-stat__v t-num" data-sc-streak>0</span><span class="t-small sc-stat__note">Longest run of wins or daily solves.</span></div>
      <div class="sc-stat"><span class="t-label">Shelf rank</span><span class="sc-stat__v sc-stat__rank" data-sc-rank>Fresh save</span><span class="sc-prog" role="progressbar" aria-label="Progress to next rank" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-sc-prog><i data-sc-prog-fill></i></span><span class="t-small sc-stat__note" data-sc-next>Play one game to start your record.</span></div>
    </div>
    <div class="sc-time" aria-label="Time on 1UP">
      <div class="sc-time__stats">
        <div class="sc-time__stat"><span class="t-label">Time today</span><span class="sc-time__v t-num" data-sc-today>0:00</span></div>
        <div class="sc-time__stat"><span class="t-label">All time</span><span class="sc-time__v t-num" data-sc-total>0:00</span></div>
        <div class="sc-time__stat"><span class="t-label">Visit streak</span><span class="sc-time__v t-num" data-sc-vstreak>0 days</span></div>
        <div class="sc-time__stat"><span class="t-label">Most played shelf</span><span class="sc-time__v sc-time__shelf" data-sc-topshelf>–</span></div>
      </div>
      <div class="sc-time__heat">
        <div class="sc-heat" data-sc-heat role="img" aria-label="Time on 1UP over the last 12 weeks"></div>
        <span class="t-label">Last 12 weeks</span>
      </div>
    </div>
    <div class="sc-badges">
      <h2 class="t-label sc-badges__h">Badges</h2>
      <ul class="sc-badge-list" data-sc-badges></ul>
    </div>
    <div class="sc-toolbar">
      <div class="chips sc-filters" role="group" aria-label="Filter scores by shelf" data-sc-filters>${filters}</div>
      <div class="sc-tools">
        <button class="btn btn--secondary btn--sm" type="button" data-sc-share>Copy score card</button>
        <button class="btn btn--secondary btn--sm" type="button" data-sc-nshare hidden>Share</button>
        <button class="btn btn--ghost btn--sm" type="button" data-sc-reset>Erase local data</button>
      </div>
    </div>
    <p class="t-label sc-count" data-sc-count aria-live="polite">Showing ${N_LIVE} games</p>
    <h2 class="sr-only">Scores by game</h2>
    <div class="sc-grid" data-sc-grid></div>
    <div class="sc-empty" data-sc-empty hidden>
      <p class="t-h3">No scores on this shelf yet.</p>
      <p class="t-small">Play any game on this shelf and your best score will appear here automatically. <a class="link" href="/games/">Browse all games</a></p>
    </div>
  </div>
</section>
<section class="sec sec--rule">
  <div class="container prose-grid">
    <div class="prose">
      <h2 class="t-h3">How local scores work</h2>
      <p class="t-body">Each game keeps its own best score, time, streak or win record under a <code>1up:v1:&lt;game&gt;</code> key in this browser’s local storage. This page gathers them into one local leaderboard. Clearing your browser data, using private mode or switching device starts a fresh board.</p>
      <p class="t-body">Nothing here is sent anywhere: there is no login, no analytics and no global leaderboard. That is deliberate. Your scores are yours, they work with no Wi-Fi, and the only person you are competing with is last week’s you.</p>
      <h2 class="t-h3">Reset or keep your data</h2>
      <p class="t-body">“Erase local data” removes every saved score, stat and game in progress from this browser, but keeps your theme, sound and favourite games. Individual games also have their own New game or Reset buttons on their pages.</p>
    </div>
    <aside class="panel spec-card">
      <div class="panel__bar"><span class="t-label">Local leaderboard</span><span class="t-label">Private by default</span></div>
      <dl class="spec-rows">
        <div><dt>Where scores live</dt><dd>This browser</dd></div>
        <div><dt>Uploaded anywhere</dt><dd class="t-num">No</dd></div>
        <div><dt>Works offline</dt><dd class="t-num">Yes</dd></div>
        <div><dt>Accounts needed</dt><dd class="t-num">0</dd></div>
        <div><dt>Games tracked</dt><dd class="t-num">${N_LIVE}</dd></div>
        <div><dt>Local data used</dt><dd class="t-num" data-sc-storage>–</dd></div>
      </dl>
      <p class="spec-card__act"><a class="btn btn--primary btn--sm" href="/games/">Find a game ${icon('arrowRight', 15)}</a><a class="btn btn--ghost btn--sm" href="/random/">Random game</a></p>
    </aside>
  </div>
</section>`;
  return layout({
    title: 'Your scores · local leaderboard',
    desc: `Your personal bests across all ${N_TOTAL} 1UP games, saved in this browser. No account, no upload, works offline.`,
    path: '/scores/',
    active: 'scores',
    pageId: 'scores',
    extraHead: '<link rel="stylesheet" href="/assets/css/scores.css">',
    extraScripts: '<script defer src="/assets/js/scores.js"></script>',
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Your scores · 1UP local leaderboard', url: SITE.url + '/scores/' },
      crumbsLd([{ name: 'Home', href: '/' }, { name: 'My scores', href: '/scores/' }]),
    ],
    content,
  });
}

export function pageAbout() {
  const content = `<section class="page-head">
  <div class="container">
    ${crumbs([{ name: 'Home', href: '/' }, { name: 'About', href: '/about/' }])}
    <p class="kicker">About / The short version</p>
    <h1 class="t-display page-head__title">A shelf of games,<br>built light<span class="hero__dot">.</span></h1>
    <p class="page-head__lede t-body">1UP is a home for the games you already reach for when you have five minutes: 2048, Daily Word, Wall Go, Solitaire, Sudoku and the rest of the classics. No install, no account, no clutter. Open a page, play, close the tab.</p>
  </div>
</section>
<section class="sec sec--flush">
  <div class="container prose-grid">
    <div class="prose">
      <h2 class="t-h3">Why another games site?</h2>
      <p class="t-body">Most free game portals are heavier than the games. They open with pop-ups, bury the board under banners and ask you to install an app before the first move. We wanted the opposite: static pages, hairline borders, one signal colour, and a game that is on screen before you finish blinking.</p>
      <h2 class="t-h3">Built to a spec, not a template</h2>
      <p class="t-body">Every game on 1UP follows the same contract: keyboard and touch controls, dark mode, clear best scores saved on your device, a board that fits your screen, and no colour-only feedback. If a game needs a framework to run, it does not go on the shelf.</p>
      <h2 class="t-h3">The numbers</h2>
      <p class="t-body">Two font files, about 52 KB. No images on any page. No analytics, no advertising networks, no third-party scripts. Scores and settings stay in your browser’s local storage. Games you open keep working offline, and one button saves the whole shelf for offline.</p>
      <h2 class="t-h3">Built one at a time</h2>
      <p class="t-body">${PLANNED_GAMES.length ? `2048 is live. The other ${N_TOTAL - 1} games are queued on the bench and arrive in the open, each built to the same standard. If you want to see the road map, the <a class="link" href="/games/">catalog</a> shows every game and which shelf it belongs to.` : `All ${N_TOTAL} games are on the shelf, built one at a time to the same standard. The <a class="link" href="/games/">catalog</a> shows every game and which shelf it belongs to.`}</p>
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
    desc: `What 1UP is and how it is built: ${N_TOTAL} lightweight browser games, no accounts, no trackers, works offline.`,
    path: '/about/',
    pageId: 'about',
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'AboutPage', name: 'About 1UP', url: SITE.url + '/about/' },
      crumbsLd([{ name: 'Home', href: '/' }, { name: 'About', href: '/about/' }]),
    ],
    content,
  });
}

export function pagePrivacy() {
  const content = `<section class="page-head">
  <div class="container">
    ${crumbs([{ name: 'Home', href: '/' }, { name: 'Privacy', href: '/privacy/' }])}
    <p class="kicker">Privacy / The short version</p>
    <h1 class="t-display page-head__title">We don’t collect<br>anything<span class="hero__dot">.</span></h1>
    <p class="page-head__lede t-body">No accounts, no analytics, no advertising networks, no third-party scripts. 1UP is static pages and local JavaScript. Here is exactly what is stored, and where.</p>
  </div>
</section>
<section class="sec sec--flush">
  <div class="container prose-grid">
    <div class="prose">
      <h2 class="t-h3">Stored in your browser</h2>
      <p class="t-body">1UP uses <code>localStorage</code> for a small set of preferences and game saves. None of it leaves your device, and clearing site data removes all of it.</p>
      <ul class="ticks ticks--mono">
        <li><code>1up:theme</code>: light or dark preference.</li>
        <li><code>1up:sound</code>: whether game sounds are on.</li>
        <li><code>1up:favs</code>: games you saved with the star button.</li>
        <li><code>1up:recent</code>: the last games you opened, for the “Jump back in” row.</li>
        <li><code>1up:time</code>, <code>1up:time:days</code>, <code>1up:time:shelf</code>, <code>1up:streak</code>: total time on 1UP, daily totals for the last 120 days, time per shelf, and your consecutive-day visit streak.</li>
        <li><code>1up:visits</code>: number of times you have opened 1UP, used to show the install hint once.</li>
        <li><code>1up:v1:&lt;game&gt;:*</code>: each game’s best scores, stats and, where useful, your game in progress.</li>
      </ul>
      <h2 class="t-h3">Offline cache</h2>
      <p class="t-body">A service worker stores the pages, styles, scripts and fonts you open so games load with no connection. Press Save all games for offline in the footer to store the whole shelf. The cache lives in your browser and is updated when you return to the site.</p>
      <h2 class="t-h3">Server logs</h2>
      <p class="t-body">Like any website, the host that serves these static files keeps standard request logs (IP address, time, page, browser). We do not combine those logs with anything else or use them to build profiles.</p>
      <h2 class="t-h3">No tracking, no ads</h2>
      <p class="t-body">There are no cookies for tracking, no pixels, no third-party embeds and no ad networks on 1UP. If that ever changes, this page will say so before anything is added.</p>
      <h2 class="t-h3">Contact</h2>
      <p class="t-body">Questions about privacy? Write to <a class="link" href="mailto:${SITE.email}">${SITE.email}</a>.</p>
      <p class="t-small">Last updated: December ${SITE.year}.</p>
    </div>
    <aside class="panel spec-card">
      <div class="panel__bar"><span class="t-label">At a glance</span><span class="t-label">Local only</span></div>
      <dl class="spec-rows">
        <div><dt>Accounts</dt><dd class="t-num">None</dd></div>
        <div><dt>Analytics</dt><dd class="t-num">None</dd></div>
        <div><dt>Third-party scripts</dt><dd class="t-num">0</dd></div>
        <div><dt>Advertising</dt><dd class="t-num">None</dd></div>
        <div><dt>Local storage</dt><dd class="t-num">Prefs + scores</dd></div>
        <div><dt>Offline cache</dt><dd class="t-num">Pages + assets</dd></div>
      </dl>
      <p class="spec-card__act"><a class="btn btn--secondary btn--sm" href="/about/">About 1UP</a></p>
    </aside>
  </div>
</section>`;

  return layout({
    title: 'Privacy',
    desc: '1UP privacy: no accounts, no analytics, no tracking. Preferences and scores are stored in your browser only.',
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
    ${crumbs([{ name: 'Home', href: '/' }, { name: 'Random', href: '/random/' }])}
    <p class="kicker">Random / Shuffle</p>
    <h1 class="t-display page-head__title">Finding a game<span class="hero__dot">.</span></h1>
    <p class="page-head__lede t-body">Picking a game at random. If nothing happens, <a class="link" href="/games/">browse all ${N_TOTAL} games</a>.</p>
  </div>
</section>`;
  const list = JSON.stringify(Array.isArray(urls) ? urls : []);
  const extraHead = `<script>(function(){var u=${list};if(u.length)location.replace(u[Math.floor(Math.random()*u.length)]);})();</script>\n<noscript><meta http-equiv="refresh" content="0;url=/games/"></noscript>`;
  return layout({
    title: 'Random game',
    desc: `A random pick from all ${N_TOTAL} free browser games on 1UP. No install, no sign-up, works offline.`,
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
    desc: `That page is not on the shelf. Browse all ${N_TOTAL} games on 1UP instead.`,
    path: '/404.html',
    pageId: 'notfound',
    robots: 'noindex',
    content,
  });
}
