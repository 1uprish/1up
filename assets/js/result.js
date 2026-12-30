/* 1UP shared result overlay: outcome-aware juice, near-best feedback,
   session streak, and hooks for challenge/reply UI.
   Loaded on game pages after site.js and before game scripts. */
(function () {
  'use strict';
  var doc = document;
  var UP = window.UP || (window.UP = {});

  var GHOST_PROPS = ['display', 'box-sizing', 'width', 'height',
    'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-transform', 'text-align', 'text-decoration-line', 'white-space',
    'color', 'background-color', 'background-image',
    'border-top-width', 'border-top-style', 'border-top-color', 'border-right-width', 'border-right-style', 'border-right-color',
    'border-bottom-width', 'border-bottom-style', 'border-bottom-color', 'border-left-width', 'border-left-style', 'border-left-color',
    'border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius', 'box-shadow',
    'gap', 'row-gap', 'column-gap', 'align-items', 'justify-content', 'justify-items', 'flex-direction', 'flex-wrap', 'flex-grow', 'flex-shrink', 'flex-basis',
    'grid-template-columns', 'vertical-align', 'overflow', 'text-overflow', 'min-width', 'max-width', 'min-height', 'max-height',
    'position', 'inset', 'top', 'right', 'bottom', 'left', 'z-index', 'translate', 'scale', 'transform', 'visibility', 'pointer-events'];

  /* Primary result metric overrides where the first stat row is not the score. */
  var METRIC_LABEL = {
    wordle: 'Guesses', quordle: 'Guesses', waffle: 'Swaps used', connections: 'Mistakes',
    nerdle: 'Guesses', strands: 'Time', 'spelling-bee': 'Score', 'globe-guess': 'Guesses',
    anagrams: 'Score', 'word-ladder': 'Steps', 'mini-crossword': 'Time', crossword: 'Time',
    solitaire: 'Time', freecell: 'Time', 'spider-solitaire': 'Score', mahjong: 'Time',
    'golf-solitaire': 'Run total', 'mini-golf': 'Total strokes',
    'word-connect': 'Total score', 'typing-test': 'Correct characters',
    'typing-race': 'Your WPM', 'typing-shooter': 'Words cleared', 'falling-words': 'Words cleared',
    hangman: 'Score', bingo: 'Calls', 'drag-race': 'Your ET', 'kart-sprint': 'Best lap',
    'hill-racer': 'Distance', 'word-search': 'Time', 'word-scramble': 'Score',
    'word-tiles': 'Score', 'pyramid': 'Score', tripeaks: 'Score',
    'dots-and-boxes': 'Boxes', chess: 'Moves', backgammon: 'Your checkers off',
    'minesweeper': 'Time', 'slide-15': 'Moves', 'lights-out': 'Moves',
    'flow-free': 'Time', kakuro: 'Time', 'calcudoku': 'Time', 'loop-logic': 'Time',
    'jigsaw': 'Time', 'memory-match': 'Moves', 'battleship': 'Shots fired',
    'peg-solitaire': 'Jumps', 'block-fit': 'Score', 'falling-blocks': 'Score',
    'merge-drop': 'Score', 'bubble-shooter': 'Score', 'star-swarm': 'Score',
    'maze-muncher': 'Score', 'breakout': 'Score', 'snake': 'Score',
    'highway-rush': 'Score', 'dash-runner': 'Score', 'cave-flyer': 'Score',
    'flap-run': 'Score', 'road-hopper': 'Score', 'wall-jumper': 'Height',
    'tower-defense': 'Waves cleared', 'world-conquest': 'Turns',
    'flag-quiz': 'Score', 'capital-quiz': 'Score', 'alphabet-drill': 'Time',
    '2048': 'Score', sudoku: 'Time', 'killer-sudoku': 'Time', nonogram: 'Time', mastermind: 'Guesses',
    'water-sort': 'Moves', 'traffic-jam': 'Moves', tangram: 'Hints used', 'letter-box': 'Boxes solved',
    'word-hunt': 'Score', gomoku: 'Moves', 'texas-holdem': 'Your chips', rummy: 'Your deadwood',
    'yacht-dice': 'Total', blackjack: 'Hands won', 'video-poker': 'Best win', 'match-3': 'Score',
    'simon-says': 'Level', 'jump-quest': 'Total coins', 'drift-circuit': 'Total time',
    '8-ball-pool': 'Wins vs AI', 'basketball-shootout': 'Score', darts: 'Darts',
    'air-hockey': 'Final score', 'table-tennis': 'Final score', 'go-9x9': 'Black (you)',
    'snakes-and-ladders': 'Rolls', 'chinese-checkers': 'Moves', mancala: 'You',
    hearts: 'You', spades: 'Us · You & West', 'tic-tac-toe': 'Wins', 'connect-four': 'Wins', checkers: 'Wins'
  };
  var LOWER_GAME = { hearts: /^you$/i, rummy: /^you$/i, darts: /^darts$/i, 'snakes-and-ladders': /^rolls$/i };
  var RESTART_IDS = { again: 1, new: 1, next: 1, replay: 1, practice: 1, reset: 1, first: 1 };
  var NON_RESTART_IDS = { close: 1, view: 1, look: 1, review: 1, stay: 1, grid: 1, share: 1, undo: 1, pack: 1, change: 1, garage: 1, home: 1, back: 1, quit: 1, diff: 1, mode: 1, keep: 1 };
  var sawResultSinceLoad = false;

  var LOWER_LABEL = /time|move|guess|mistake|error|swap|hint|shot|stroke|step|attempt|penalt|call|left|deadwood|et\b|lap\b|reaction|position|accuracy|cards left|pegs left/i;
  var SKIP_LABEL = /^(best\b|best time|best moves|best left|best clean|best any|best streak|best wave|your record|wins?\b|losses?\b|losses vs|draws?\b|streak\b|win rate|played\b|games won|games played|games finished|difficulty|grid|board|mode|winner|reason|answer|puzzle|rack|country|record|hands played|deals played|track best|best lap|best ·|red left|blue left|cages|pairs|squares|high card|your record|serve|phase)/i;

  function parseTime(s) {
    var m = s.match(/^(-)?(\d+):(\d{1,2})(?:\.(\d+))?$/);
    if (!m) return null;
    var v = parseInt(m[2], 10) * 60 + parseInt(m[3], 10) + (m[4] ? parseFloat('0.' + m[4]) : 0);
    return m[1] ? -v : v;
  }
  function parseNum(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (v === null || v === undefined) return null;
    var s = String(v).trim();
    if (!s || /^[–\-?]+$/.test(s)) return null;
    var tm = parseTime(s);
    if (tm !== null) return tm;
    var clean = s.replace(/,/g, '');
    var m = clean.match(/-?\d+(?:\.\d+)?/);
    if (!m) return null;
    var n = parseFloat(m[0]);
    return isFinite(n) ? n : null;
  }
  function labelMatches(label, want) {
    if (!label || !want) return false;
    var a = label.toLowerCase(), b = String(want).toLowerCase();
    return a === b || a.indexOf(b) === 0;
  }
  function metricHi(slug, label) {
    return !(LOWER_LABEL.test(label) || (LOWER_GAME[slug] && LOWER_GAME[slug].test(label)));
  }
  function metricFromRows(slug, rows) {
    if (!rows || !rows.length) return null;
    var want = METRIC_LABEL[slug], i, row, label, value, num;
    if (want) {
      for (i = 0; i < rows.length; i++) {
        label = String(rows[i][0] || ''); value = rows[i][1];
        if (!labelMatches(label, want)) continue;
        num = parseNum(value);
        if (num === null) continue;
        return { label: label, value: num, display: String(value), hi: metricHi(slug, label) };
      }
    }
    for (i = 0; i < rows.length; i++) {
      label = String(rows[i][0] || ''); value = rows[i][1];
      if (!label || SKIP_LABEL.test(label)) continue;
      num = parseNum(value);
      if (num === null) continue;
      return { label: label, value: num, display: String(value), hi: metricHi(slug, label) };
    }
    /* Last resort: a numeric row even if its label looked like a record. */
    for (i = 0; i < rows.length; i++) {
      label = String(rows[i][0] || ''); value = rows[i][1];
      num = parseNum(value);
      if (num !== null) return { label: label, value: num, display: String(value), hi: metricHi(slug, label) };
    }
    return null;
  }

  function titleText(opts) { return [opts && opts.title, opts && opts.kicker, opts && opts.text].filter(Boolean).join(' ').trim(); }
  function outcomeOf(opts) {
    if (opts && opts.result && opts.result.outcome) return opts.result.outcome;
    var title = String((opts && opts.title) || '').trim();
    var kicker = String((opts && opts.kicker) || '').trim();
    var text = String((opts && opts.text) || '').trim();
    if (/^(draw\b|tie\b|level\b|dead heat)/i.test(title) || /\b(draw|tie)\.?$/i.test(kicker)) return 'draw';
    if (/^(out of|bust|boom|caught|clipped|flipped|crashed|out of fuel|time!|credits spent|no moves|board full|stuck|game over|ai wins|computer wins|bot\s*\d+\s+wins|tuner wins|pixel wins|ace wins|you lose|lost\b)/i.test(title)) return 'loss';
    if (/^(no moves left|out of moves|out of guesses|out of time|time up|times up|match lost|run over|game over|struck out|board full)/i.test(kicker) && !/\b(won|solved|cleared|win)\b/i.test(title)) return 'loss';
    if (/\b(wins?|lost|bust|out of (moves|time|guesses|fuel)|crashed|caught|boom|flipped)\b/i.test(title) && !/^you (win|won)\b/i.test(title) && !/^win\.?$/i.test(title) && !/\bsolved\b/i.test(title)) {
      if (/\bwins?\b/i.test(title) && !/\byou win\b/i.test(title)) return 'loss';
      if (!/\bsolved\b/i.test(title)) return 'loss';
    }
    if (/^(you win|you won|win\.?|won\.?|solved|cleared|all clear|all matched|all lamps off|tiles in order|found it!|rack cleared|cracked|queen bee|leg won|match won|all \d+ rounds cleared|all \d+ cards cleared|all \d+ boxes cleared|new best)/i.test(title)) return 'win';
    if (/(match won|leg won|puzzle solved|solved|you win|you won|all clear|cleared|new best|checked out)/i.test(kicker + ' ' + text)) {
      if (!/game over|match lost|out of|bust|lose/i.test(kicker)) return 'win';
    }
    if (/^(you lose|you lost|lose\.?|lost\.?|out of|failed|defeat)/i.test(text)) return 'loss';
    return 'neutral';
  }

  function extract(slug, opts) {
    var res = (opts && opts.result) || {};
    /* A game can state its leaderboard contract explicitly (metric, variant,
       details, outcome, excluded); otherwise fall back to the stat rows. */
    var metric = res.metric || metricFromRows(slug, opts && opts.stats) || null;
    var outcome = res.outcome || outcomeOf(opts);
    return {
      slug: slug, metric: metric, outcome: outcome, scope: opts && opts.scope ? String(opts.scope) : '',
      title: opts && opts.title, kicker: opts && opts.kicker, text: opts && opts.text,
      stats: (opts && opts.stats) || [],
      variant: res.variant != null ? String(res.variant) : '',
      details: Array.isArray(res.details) ? res.details : null,
      excluded: !!res.excluded,
    };
  }

  function fmtGap(metric, gap) {
    if (metric && /^time$/i.test(metric.label)) {
      gap = Math.abs(gap);
      return gap < 10 ? (Math.round(gap * 10) / 10) + 's' : Math.round(gap) + 's';
    }
    gap = Math.abs(gap);
    return String(Math.round(gap * 10) / 10);
  }

  /* Session streak (in-memory for this visit; resets on a new page load). */
  var sessionState = { games: 0, winStreak: 0 };
  function updateSession(outcome) {
    sessionState.games++;
    if (outcome === 'win') sessionState.winStreak++;
    else if (outcome === 'loss' || outcome === 'draw') sessionState.winStreak = 0;
    return sessionState;
  }

  function bestKey(slug, scope) {
    return '1up:v1:' + slug + ':resultBest' + (scope ? ':' + scope : '');
  }
  function trackedBest(slug, scope) {
    try {
      var b = JSON.parse(localStorage.getItem(bestKey(slug, scope)) || 'null');
      return b && b.metric && typeof b.metric.value === 'number' ? b : null;
    } catch (e) { return null; }
  }
  function saveTrackedBest(slug, metric, scope) {
    try { localStorage.setItem(bestKey(slug, scope), JSON.stringify({ metric: metric })); } catch (e) {}
  }

  var SHARE_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>';
  function lastKey(slug) { return '1up:v1:' + slug + ':lastResult'; }
  function stateSnap(slug) {
    try { return localStorage.getItem('1up:v1:' + slug + ':state'); } catch (e) { return null; }
  }
  function saveLastResult(slug, info, opts, isNewBest) {
    if (!slug || !info || (!info.metric && info.outcome === 'neutral')) return;
    try {
      localStorage.setItem(lastKey(slug), JSON.stringify({
        outcome: info.outcome || 'neutral',
        metric: info.metric ? { label: info.metric.label, value: info.metric.value, display: info.metric.display, hi: !!info.metric.hi } : null,
        seed: info.seed || '',
        isNewBest: !!isNewBest,
        prevBest: info.prevBest || null,
        posted: false,
        handled: false,
        stateSnap: stateSnap(slug),
        payload: opts ? {
          kicker: opts.kicker || '',
          title: opts.title || '',
          text: opts.text || '',
          stats: opts.stats || [],
          actions: opts.actions || [],
          scope: info.scope || ''
        } : null
      }));
    } catch (e) {}
  }
  function readLastResult(slug) {
    try {
      var v = JSON.parse(localStorage.getItem(lastKey(slug)) || 'null');
      if (!v || typeof v !== 'object') return null;
      if (!v.metric && (!v.outcome || v.outcome === 'neutral')) return null;
      return v;
    } catch (e) { return null; }
  }
  function markLastResultPosted(slug) {
    try {
      var v = readLastResult(slug);
      if (!v) return;
      v.posted = true;
      localStorage.setItem(lastKey(slug), JSON.stringify(v));
    } catch (e) {}
  }
  function markLastResultHandled(slug) {
    try {
      var v = readLastResult(slug);
      if (!v) return;
      v.handled = true;
      localStorage.setItem(lastKey(slug), JSON.stringify(v));
    } catch (e) {}
  }
  var shareFab = null;
  function showShareFab(slug, info) {
    if (!slug || !info) return;
    if (!shareFab) {
      shareFab = doc.createElement('button');
      shareFab.type = 'button';
      shareFab.className = 'game-share-fab';
      shareFab.setAttribute('aria-label', 'Challenge a friend — share your last result');
      shareFab.title = 'Challenge a friend with your last result';
      shareFab.innerHTML = SHARE_ICON + '<span class="game-share-fab__label">Challenge a friend</span>';
      shareFab.addEventListener('click', function () {
        if (UP.sfx) UP.sfx('tap');
        var last = readLastResult(slug);
        if (last && UP.challenge && typeof UP.challenge.openShare === 'function') {
          UP.challenge.openShare({ slug: slug, info: last, seed: last.seed || '', host: doc.body });
        }
      });
      doc.body.appendChild(shareFab);
      /* While the game panel is on screen the FAB shrinks to its icon so it cannot
         sit on top of keys/board cells/controls; the label returns once you scroll past. */
      var panelEl = doc.querySelector('.game__panel');
      if (panelEl) {
        var setCompact = function (on) { shareFab.classList.toggle('is-compact', !!on); };
        var pr = panelEl.getBoundingClientRect();
        setCompact(pr.bottom > 0 && pr.top < (window.innerHeight || 0));
        if (window.IntersectionObserver) {
          new IntersectionObserver(function (entries) {
            if (entries[0]) setCompact(entries[0].isIntersecting);
          }, { threshold: 0.01 }).observe(panelEl);
        } else {
          window.addEventListener('scroll', function () {
            var r = panelEl.getBoundingClientRect();
            setCompact(r.bottom > 0 && r.top < (window.innerHeight || 0));
          }, { passive: true });
        }
      }
    }
    shareFab.hidden = false;
  }
  function hideShareFab() { if (shareFab) shareFab.hidden = true; }

  function makePill(cls, text) {
    var p = doc.createElement('span');
    p.className = 'result__pill ' + cls;
    p.textContent = text;
    return p;
  }

  function addBurst(panel) {
    var burst = doc.createElement('span');
    burst.className = 'result__burst';
    burst.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 10; i++) {
      var bit = doc.createElement('i');
      var a = (-90 + (i - 4.5) * 18) * Math.PI / 180, d = 44 + (i % 3) * 16;
      bit.style.setProperty('--bx', Math.round(Math.cos(a) * d) + 'px');
      bit.style.setProperty('--by', Math.round(Math.sin(a) * d + 16) + 'px');
      bit.style.setProperty('--br', ((i % 2 ? 1 : -1) * (80 + i * 23)) + 'deg');
      bit.style.setProperty('--bd', (i * 18) + 'ms');
      bit.style.setProperty('--bc', ['var(--ui-accent)', 'var(--ui-ok)', '#d9a642'][i % 3]);
      burst.appendChild(bit);
    }
    panel.appendChild(burst);
  }

  function pickRestartAction(actions) {
    var list = actions || [], i, a;
    for (i = 0; i < list.length; i++) {
      a = list[i];
      if (a && a.kind === 'primary' && RESTART_IDS[a.id]) return a;
    }
    for (i = 0; i < list.length; i++) {
      a = list[i];
      if (a && RESTART_IDS[a.id]) return a;
    }
    for (i = 0; i < list.length; i++) {
      a = list[i];
      if (a && !NON_RESTART_IDS[a.id]) return a;
    }
    return null;
  }

  function findRestartButton() {
    var root = doc.querySelector('[data-game]');
    if (!root) return null;
    var buttons = root.querySelectorAll('button');
    var best = null, bestScore = 0;
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      if (b.disabled || b.hidden || !b.getClientRects().length) continue;
      if (b.closest && b.closest('.result, .result__panel, .lb-sheet, .challenge-sheet')) continue;
      var txt = (b.textContent || '').replace(/\s+/g, ' ').trim();
      var attrNew = false, attrOther = false, j;
      for (j = 0; j < b.attributes.length; j++) {
        var an = b.attributes[j].name;
        if (/^data-(new|.*-new)$/.test(an)) attrNew = true;
        else if (/^data-(restart|.*-restart|deal|shuffle|start|.*-start|again)$/.test(an)) attrOther = true;
      }
      var score = 0;
      if (/^(new round|new game|new puzzle|new deal|new run|new match|new rack|new ladder|new target|new card|new leg|new hand|new word|play again|try again|race again|run again|ride again|climb again|rematch|restart|start|deal|shuffle|next puzzle|next level|next word|next box|next silhouette|next race|next opponent|next gauntlet)$/i.test(txt)) score = 5;
      else if (attrNew) score = 4;
      else if (attrOther) score = 3;
      else if (/\b(new|play again|restart|start|shuffle|deal)\b/i.test(txt) && !/reset|scores|bankroll|credits|stats|archive|history|help|rules|sound|theme/i.test(txt)) score = 2;
      if (score > bestScore) { bestScore = score; best = b; }
    }
    return best;
  }

  function restartGame() {
    var btn = findRestartButton();
    if (btn) {
      try { btn.click(); return; } catch (e) {}
    }
    location.href = location.pathname + '?new';
  }

  function exitHref(slug) {
    try {
      var list = window.__UP_GAMES || [];
      for (var i = 0; i < list.length; i++) if (list[i].slug === slug && list[i].cat) return '/' + list[i].cat + '/';
    } catch (e) {}
    return '/games/';
  }

  function findMount() {
    var root = doc.querySelector('[data-game]');
    if (root) {
      var nodes = root.querySelectorAll('*');
      for (var i = 0; i < nodes.length; i++) {
        var attrs = nodes[i].attributes;
        for (var j = 0; j < attrs.length; j++) {
          var n = attrs[j].name;
          if (n === 'data-overlay' || (n.indexOf('data-') === 0 && /overlay$/.test(n))) return nodes[i];
        }
      }
    }
    var host = doc.querySelector('.game__panel') || root;
    if (!host) return null;
    var div = doc.createElement('div');
    div.className = 'result-mount';
    host.appendChild(div);
    return div;
  }

  function result(opts) {
    return new Promise(function (resolve) {
      var mount = opts.mount;
      if (!mount) { resolve('dismiss'); return; }
      var replay = !!opts.__replay;
      var savedRec = replay && opts.__saved ? opts.__saved : null;
      if (!replay) sawResultSinceLoad = true;
      var prevFocus = doc.activeElement;
      var root = doc.querySelector('[data-game]');
      var slug = opts.game || (root && root.getAttribute('data-game')) || '';
      var info = extract(slug, opts);
      var isNewBest = false;
      var prevBest = replay && savedRec && savedRec.prevBest ? { metric: savedRec.prevBest } : trackedBest(slug, info.scope);
      var gameBestFlag = false;
      if (!replay) {
        if (typeof UP.consumeNewBest === 'function') {
          var nbTime = UP.consumeNewBest();
          gameBestFlag = !!(nbTime && Date.now() - nbTime < 2600);
        }
        if (opts.text && /new (personal )?best/i.test(opts.text)) gameBestFlag = true;
        if (info.metric) {
          if (prevBest && prevBest.metric && prevBest.metric.hi === info.metric.hi) {
            var diff = info.metric.value - prevBest.metric.value;
            if (info.metric.hi ? diff > 0 : diff < 0) isNewBest = true;
          }
          if (gameBestFlag) isNewBest = true;
        } else if (gameBestFlag) isNewBest = true;
      } else if (savedRec) {
        isNewBest = !!savedRec.isNewBest;
      }

      var session = replay ? sessionState : updateSession(info.outcome);
      info.isNewBest = isNewBest;
      info.prevBest = prevBest && prevBest.metric ? prevBest.metric : null;
      info.metricBefore = prevBest && prevBest.metric ? prevBest.metric.value : null;
      info.session = session;

      mount.replaceChildren();
      var staleScrim = doc.querySelectorAll('.result-scrim');
      for (var si = 0; si < staleScrim.length; si++) staleScrim[si].parentNode.removeChild(staleScrim[si]);
      var scrim = doc.createElement('div');
      scrim.className = 'result-scrim';
      scrim.setAttribute('aria-hidden', 'true');
      var wrap = doc.createElement('div');
      wrap.className = 'result';
      wrap.setAttribute('popover', 'manual');
      var armed = false;
      wrap.addEventListener('pointerdown', function (e) {
        if (e.target && (e.target === wrap || panel.contains(e.target))) armed = true;
      }, true);
      var panel = doc.createElement('div');
      panel.className = 'result__panel result__panel--' + info.outcome;
      if (info.outcome === 'win') panel.classList.add('is-win');
      if (info.outcome === 'loss') panel.classList.add('is-loss');
      if (info.outcome === 'draw') panel.classList.add('is-draw');
      if (isNewBest) panel.classList.add('is-best');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'false');
      panel.setAttribute('aria-label', opts.title || 'Game result');

      if ((info.outcome === 'win' || isNewBest) && !UP.reducedMotion()) addBurst(panel);

      var challenge = UP.challenge && typeof UP.challenge === 'object' ? UP.challenge : null;
      var challengeActive = !!(challenge && typeof challenge.active === 'function' && challenge.active());
      hideShareFab();
      if (!challengeActive) {
        info.seed = challenge && typeof challenge.seed === 'function' ? challenge.seed() : '';
        if (!replay) saveLastResult(slug, info, opts, isNewBest);
      }

      /* Pills: new best / session streak / near best. Suppressed in a received
         challenge so the head-to-head card stays the focus and compact. */
      var pills = [];
      if (!challengeActive && isNewBest) {
        if (prevBest && prevBest.metric && prevBest.metric.hi === info.metric.hi) {
          var delta = info.metric.value - prevBest.metric.value;
          pills.push(makePill('result__best', 'New personal best · +' + fmtGap(info.metric, delta)));
        } else pills.push(makePill('result__best', 'New personal best'));
      }
      if (!challengeActive && session.winStreak >= 2) pills.push(makePill('result__streak', session.winStreak + ' wins in a row this visit'));
      if (!challengeActive && !isNewBest && prevBest && prevBest.metric && info.metric && prevBest.metric.hi === info.metric.hi) {
        var gap = info.metric.value - prevBest.metric.value;
        if (info.metric.hi ? gap < 0 : gap > 0) pills.push(makePill('result__near', fmtGap(info.metric, gap) + ' off your best'));
      }
      var topbar = doc.createElement('div');
      topbar.className = 'result__topbar';
      var lbReady = !!(UP.leaderboard && typeof UP.leaderboard.attach === 'function' && info.metric && !info.excluded);
      if (pills.length) {
        var pillBox = doc.createElement('div');
        pillBox.className = 'result__pills';
        pills.forEach(function (p) { pillBox.appendChild(p); });
        topbar.appendChild(pillBox);
      }
      /* The social slot in the topbar holds Add to leaderboard when the
         leaderboard script is available. Challenge creation remains on the
         persistent FAB after the result closes, and on legacy challenge flows. */
      if (!lbReady && challenge && !challengeActive && (info.metric || info.outcome !== 'neutral')) {
        var cbtn = doc.createElement('button');
        cbtn.type = 'button';
        cbtn.className = 'result__challenge-btn';
        cbtn.setAttribute('aria-label', 'Challenge a friend — share your result');
        cbtn.title = 'Challenge a friend with this result';
        cbtn.innerHTML = SHARE_ICON + '<span>Challenge a friend</span>';
        cbtn.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation();
          if (UP.sfx) UP.sfx('tap');
          if (challenge && typeof challenge.openShare === 'function') challenge.openShare({ slug: slug, info: info, opts: opts, wrap: wrap, panel: panel, seed: info.seed });
        });
        topbar.appendChild(cbtn);
      }

      if (opts.kicker) {
        var k = doc.createElement('div'); k.className = 'result__kicker'; k.textContent = opts.kicker; panel.appendChild(k);
      }
      var h = doc.createElement('h2'); h.className = 'result__title'; h.textContent = opts.title || ''; panel.appendChild(h);
      if (opts.text) {
        var p = doc.createElement('p'); p.className = 'result__text'; p.textContent = opts.text; panel.appendChild(p);
      }

      if (challengeActive && challenge && typeof challenge.compare === 'function') {
        var cmp = challenge.compare(info, opts);
        if (cmp) {
          var vs = doc.createElement('div');
          vs.className = 'result__vs result__vs--' + (cmp.result || 'tie');
          var vsh = doc.createElement('div'); vsh.className = 'result__vs-head'; vsh.textContent = cmp.headline || 'Challenge result'; vs.appendChild(vsh);
          var vsrows = doc.createElement('div'); vsrows.className = 'result__vs-rows';
          [['Challenger', cmp.targetDisplay], ['You', cmp.currentDisplay]].forEach(function (pair) {
            var r = doc.createElement('div'); r.className = 'result__vs-row';
            var a = doc.createElement('span'); a.textContent = pair[0];
            var b = doc.createElement('b'); b.textContent = pair[1];
            r.appendChild(a); r.appendChild(b); vsrows.appendChild(r);
          });
          vs.appendChild(vsrows);
          if (cmp.detail) { var vd = doc.createElement('div'); vd.className = 'result__vs-detail'; vd.textContent = cmp.detail; vs.appendChild(vd); }
          panel.appendChild(vs);
        }
      }

      if (opts.stats && opts.stats.length) {
        var dl = doc.createElement('dl'); dl.className = 'result__stats';
        opts.stats.forEach(function (row, idx) {
          var r = doc.createElement('div'); r.className = 'result__stat';
          r.style.setProperty('--i', String(idx));
          var dt = doc.createElement('dt'); dt.textContent = row[0];
          var dd = doc.createElement('dd'); dd.textContent = row[1];
          r.appendChild(dt); r.appendChild(dd); dl.appendChild(r);
        });
        panel.appendChild(dl);
      }

      /* Pills + social CTA (leaderboard opt-in/status) sit in normal flow inside
         the card, above the action buttons, so they never float over the HUD. */
      if (lbReady) {
        try { UP.leaderboard.attach({ panel: panel, wrap: wrap, slug: slug, info: info, opts: opts, slot: topbar }); } catch (e) {}
      }
      if (topbar.childNodes.length) panel.appendChild(topbar);

      var actions = doc.createElement('div'); actions.className = 'result__actions';
      var first = null;
      var closed = false;
      function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); dismiss(); }
      }
      function onOutside(e) {
        var t = e.target;
        if (t && t.closest && (t.closest('.result__panel') || t.closest('.lb-sheet') || t.closest('.challenge-sheet'))) return;
        var host = doc.querySelector('.game__panel') || doc.querySelector('[data-game]');
        if (!host) return;
        var r = host.getBoundingClientRect();
        if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
          e.preventDefault();
          e.stopPropagation();
          dismiss();
        }
      }
      function teardown() {
        if (closed) return;
        closed = true;
        doc.removeEventListener('keydown', onKey);
        doc.removeEventListener('pointerdown', onOutside, true);
        window.removeEventListener('resize', place);
        window.removeEventListener('scroll', place, true);
        if (scrim.parentNode) scrim.parentNode.removeChild(scrim);
        if (!challengeActive && challenge && typeof challenge.resetSeed === 'function') {
          try { challenge.resetSeed(); } catch (e) {}
        }
        var rect = panel.getBoundingClientRect();
        if (!UP.reducedMotion() && rect.width) {
          var ghost = doc.createElement('div');
          ghost.className = 'result-ghost';
          ghost.setAttribute('aria-hidden', 'true');
          ghost.setAttribute('inert', '');
          ghost.style.left = rect.left + 'px';
          ghost.style.top = rect.top + 'px';
          ghost.style.width = rect.width + 'px';
          ghost.style.height = rect.height + 'px';
          var clone = panel.cloneNode(true);
          var src = [panel].concat(Array.prototype.slice.call(panel.querySelectorAll('*')));
          var dst = [clone].concat(Array.prototype.slice.call(clone.querySelectorAll('*')));
          for (var i = 0; i < src.length; i++) {
            var cs = getComputedStyle(src[i]), st = dst[i].style;
            for (var j = 0; j < GHOST_PROPS.length; j++) st.setProperty(GHOST_PROPS[j], cs.getPropertyValue(GHOST_PROPS[j]));
            ['class', 'id', 'role', 'aria-label', 'tabindex'].forEach(function (a) { dst[i].removeAttribute(a); });
          }
          clone.style.animation = 'result-out 150ms var(--ease-out) forwards';
          ghost.appendChild(clone);
          doc.body.appendChild(ghost);
          setTimeout(function () { if (ghost.parentNode) ghost.parentNode.removeChild(ghost); }, 190);
        }
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        if (!challengeActive) showShareFab(slug, info);
        if (prevFocus && prevFocus !== doc.body && prevFocus.isConnected && typeof prevFocus.focus === 'function') {
          try { prevFocus.focus({ preventScroll: true }); } catch (e) {}
        }
      }
      function close(id) {
        teardown();
        resolve(id);
      }
      function dismiss() {
        /* Close the card so the finished board is visible, but leave the game's
           result promise pending: its dismissed flags stay unsaved so the dialog
           can return the next time the player comes back to the game. */
        teardown();
      }
      var restartAction = pickRestartAction(opts.actions || []);
      var actionList = [
        { id: restartAction ? restartAction.id : '__restart', label: 'New round', kind: 'primary' },
        { id: '__exit', label: 'Exit', kind: 'secondary' }
      ];
      actionList.forEach(function (a) {
        var b = doc.createElement('button');
        b.type = 'button';
        b.className = 'btn ' + (a.kind === 'primary' ? 'btn--primary' : a.kind === 'ghost' ? 'btn--ghost' : 'btn--secondary');
        b.textContent = a.label;
        if (!first) first = b;
        b.addEventListener('click', function (e) {
          if (e.detail !== 0 && !armed) return;
          if (UP.sfx) UP.sfx('tap');
          if (a.id === '__exit') {
            markLastResultHandled(slug);
            dismiss();
            location.href = exitHref(slug);
            return;
          }
          if (replay || a.id === '__restart' || !restartAction) {
            markLastResultHandled(slug);
            dismiss();
            restartGame();
            return;
          }
          markLastResultHandled(slug);
          close(a.id);
        });
        actions.appendChild(b);
      });
      panel.appendChild(actions);

      if (challenge && typeof challenge.onResult === 'function') {
        try { challenge.onResult(info, opts, panel); } catch (e) {}
      }

      /* Track personal best after rendering so the first result comparison is clean. */
      if (!challengeActive && !replay && info.metric) {
        if (!prevBest || !prevBest.metric || prevBest.metric.hi !== info.metric.hi || (info.metric.hi ? info.metric.value > prevBest.metric.value : info.metric.value < prevBest.metric.value)) {
          saveTrackedBest(slug, info.metric, info.scope);
        }
      }


      wrap.appendChild(panel);
      mount.appendChild(wrap);
      doc.body.appendChild(scrim);
      function place() {
        try {
          var vw = window.innerWidth, vh = window.innerHeight;
          var mr = challengeActive
            ? { left: 0, top: 0, width: vw, height: vh }
            : mount.getBoundingClientRect();
          if (!mr.width || !mr.height) return;
          var left = mr.left, top = mr.top, width = mr.width, height = mr.height;
          /* Keep the card centered on its mount, but if that would push it off
             screen (tall card / small viewport), clamp it inside the viewport. */
          if (!challengeActive) {
            var pad = 14, pw = panel.offsetWidth, ph = panel.offsetHeight;
            var idealLeft = mr.left + (mr.width - pw) / 2;
            var idealTop = mr.top + (mr.height - ph) / 2;
            var cx = Math.max(pad, Math.min(vw - pad - pw, idealLeft));
            var cy = Math.max(pad, Math.min(vh - pad - ph, idealTop));
            if (Math.abs(cx - idealLeft) > 0.5 || Math.abs(cy - idealTop) > 0.5) {
              left = cx - pad; top = cy - pad; width = pw + pad * 2; height = ph + pad * 2;
            }
          }
          wrap.style.left = Math.round(left) + 'px';
          wrap.style.top = Math.round(top) + 'px';
          wrap.style.right = 'auto';
          wrap.style.bottom = 'auto';
          wrap.style.width = Math.round(width) + 'px';
          wrap.style.height = Math.round(height) + 'px';
        } catch (e) {}
      }
      place();
      try { if (wrap.showPopover) wrap.showPopover(); } catch (e) {}
      /* Re-place after showing in the top layer: Chrome can briefly resolve the
         popover at the UA inset:0 before author inline coordinates win. */
      place();
      requestAnimationFrame(place);
      window.addEventListener('resize', place);
      window.addEventListener('scroll', place, true);
      doc.addEventListener('keydown', onKey);
      doc.addEventListener('pointerdown', onOutside, true);
      if (first) requestAnimationFrame(function () { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } });
    });
  }

  UP.resultMeta = { extract: extract, outcomeOf: outcomeOf, parseNum: parseNum, fmtGap: fmtGap };
  UP.result = result;
  UP.resultMarkPosted = markLastResultPosted;

  doc.addEventListener('DOMContentLoaded', function () {
    if (UP.challenge && typeof UP.challenge.active === 'function' && UP.challenge.active()) return;
    var root = doc.querySelector('[data-game]');
    var slug = root && root.getAttribute('data-game');
    if (!slug) return;
    var last = readLastResult(slug);
    if (!last) return;
    showShareFab(slug, last);
    if (last.posted || last.handled || !last.payload || !last.payload.title) return;
    if (last.stateSnap !== undefined && stateSnap(slug) !== last.stateSnap) return;
    /* If the game did not restore its own finished overlay, bring the same
       result card back so the player can still post the score. */
    setTimeout(function () {
      if (sawResultSinceLoad || doc.querySelector('.result')) return;
      var mount = findMount();
      if (!mount) return;
      result({
        mount: mount,
        kicker: last.payload.kicker || '',
        title: last.payload.title || '',
        text: last.payload.text || '',
        stats: last.payload.stats || [],
        actions: last.payload.actions || [],
        scope: last.payload.scope || '',
        __replay: true,
        __saved: last
      });
    }, 500);
  });
})();

/* Game pages: replace difficulty button groups with a bottom-left dropdown */
(function () {
  'use strict';
  var DIFF = {
    'sudoku': '.gsu__tabs',
    'killer-sudoku': '.gki__tabs',
    'checkers': '[data-levels]',
    'chess': '[data-levels]',
    'connect-four': '[data-levels]',
    'dots-and-boxes': '[data-levels]',
    'othello': '[data-levels]',
    'tic-tac-toe': '[data-levels]',
    'backgammon': '.bg-seg',
    'battleship': '.bs-seg',
    'gomoku': '.gk-levels',
    'wall-go': '.go-seg--lvl',
    'air-hockey': '.ah-seg',
    'table-tennis': '.tt-seg',
    'lights-out': '.lo-modes',
    'minesweeper': '.ms-modes',
    'word-tiles': '.timed-modes',
    'typing-race': '.tr-seg'
  };
  function injectStyle() {
    if (document.getElementById('panel-difficulty-style')) return;
    var st = document.createElement('style');
    st.id = 'panel-difficulty-style';
    st.textContent =
      '.panel-difficulty{position:absolute;left:16px;top:8px;bottom:auto;z-index:7;display:flex;flex-direction:column;align-items:flex-start;gap:3px;pointer-events:none}' +
      '.panel-timer{position:absolute!important;top:8px!important;right:16px!important;left:auto!important;bottom:auto!important;margin:0!important;z-index:7;display:grid!important;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"val lab" "track track";align-items:end!important;column-gap:10px!important;row-gap:4px!important;width:176px!important;min-width:176px!important;pointer-events:none}' +
      '.panel-timer::before{content:"Time";grid-area:lab;justify-self:end;align-self:end;font-family:var(--font-mono);font-size:.8125rem;font-weight:600;line-height:1.2;letter-spacing:.02em;text-transform:uppercase;color:var(--ui-text-4)}' +
      '.panel-timer .timed-clock__num{grid-area:val;justify-self:start;align-self:end;min-width:0!important;font-family:var(--font-mono);font-size:.8125rem!important;font-weight:600!important;line-height:1.2!important;text-align:left!important;color:var(--ui-text)}' +
      '.panel-timer .timed-track{grid-area:track;display:block!important;width:100%!important;height:6px!important}' +
      '.panel-difficulty>label{font-size:.625rem;line-height:1.2;letter-spacing:.06em;color:var(--ui-text-4);text-transform:uppercase;pointer-events:none}' +
      '.panel-difficulty select{pointer-events:auto;height:22px;width:auto;min-width:0;max-width:220px;padding:0 14px 0 0;font-family:var(--font-mono);font-size:.8125rem;font-weight:600;line-height:1.1;color:var(--ui-text);background-color:transparent;background-image:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'10\' height=\'10\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23888888\' stroke-width=\'2.4\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'m6 9 6 6 6-6\'/%3E%3C/svg%3E");background-position:right 2px center;background-size:9px 9px;background-repeat:no-repeat;border:0;border-radius:4px;cursor:pointer;-webkit-appearance:none;appearance:none;field-sizing:content}' +
      '.panel-difficulty select:focus-visible{outline:2px solid var(--ui-focus);outline-offset:2px}' +
      '@media (min-width:900px){body[data-page=game] .game__panel.panel-has-difficulty>.panel-metrics::before{content:"";position:absolute;left:-8px;top:0;bottom:0;width:1px;background:var(--ui-line);pointer-events:none}}' +
      '@media (max-width:899px){.panel-difficulty{position:relative;left:auto;top:auto;bottom:auto;margin:8px 16px 0;pointer-events:auto}}';
    document.head.appendChild(st);
  }
  function enhance() {
    var panel = document.querySelector('[data-game-panel]');
    if (!panel || panel.querySelector('.panel-difficulty')) return;
    var root = panel.querySelector(':scope > .game, :scope > [data-game]');
    if (!root) return;
    var slug = root.getAttribute('data-game');
    var selector = DIFF[slug];
    if (!selector) return;
    var group = panel.querySelector(selector);
    if (!group) return;
    var btns = Array.prototype.slice.call(group.querySelectorAll('button'));
    if (!btns.length) return;
    injectStyle();
    var topLeftGame = true;
    var wrap = document.createElement('div');
    wrap.className = 'panel-difficulty panel-difficulty--topleft';
    var lab = document.createElement('label');
    lab.className = 't-label';
    lab.setAttribute('for', 'panel-difficulty-select');
    lab.textContent = 'Difficulty';
    var sel = document.createElement('select');
    sel.id = 'panel-difficulty-select';
    sel.className = 'panel-difficulty__sel';
    sel.setAttribute('aria-label', 'Difficulty');
    btns.forEach(function (b, i) {
      var o = document.createElement('option');
      o.value = String(i);
      o.textContent = (b.textContent || '').replace(/\s+/g, ' ').trim();
      sel.appendChild(o);
    });
    function activeIndex() {
      for (var i = 0; i < btns.length; i++) {
        if (btns[i].getAttribute('aria-pressed') === 'true' || btns[i].classList.contains('is-on')) return i;
      }
      return 0;
    }
    function sync() { sel.value = String(activeIndex()); }
    sync();
    group.style.setProperty('display', 'none', 'important');
    wrap.appendChild(lab);
    wrap.appendChild(sel);
    panel.insertBefore(wrap, panel.firstChild);
    panel.classList.add('panel-has-difficulty');
    window.setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 0);
    function placeTopLeft() {
      if (!topLeftGame || !window.matchMedia || !matchMedia('(min-width:900px)').matches) return;
      var metrics = panel.querySelector('.panel-metrics');
      var diff = panel.querySelector('.panel-difficulty--topleft');
      if (!metrics || !diff) return;
      metrics.style.setProperty('left', Math.round(16 + diff.getBoundingClientRect().width + 16) + 'px', 'important');
    }
    if (topLeftGame) {
      placeTopLeft();
      requestAnimationFrame(placeTopLeft);
      setTimeout(placeTopLeft, 80);
      window.addEventListener('resize', placeTopLeft);
    }
    sel.addEventListener('change', function () {
      var b = btns[Number(sel.value)];
      if (!b || b.disabled) { sync(); return; }
      b.click();
      sync();
      if (topLeftGame) requestAnimationFrame(placeTopLeft);
    });
    try {
      new MutationObserver(sync).observe(group, { subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'class'] });
    } catch (e) {}
    setTimeout(sync, 120);
  }
  window.addEventListener('load', function () {
    setTimeout(enhance, 20);
    requestAnimationFrame(enhance);
  });
})();

/* Sudoku / Killer Sudoku: keep the board square inside the desktop panel and clear of the tabs + keypad */
(function () {
  function fitGrid() {
    var panel = document.querySelector('[data-game-panel]');
    if (!panel) return;
    var root = panel.querySelector(':scope > .game, :scope > [data-game]');
    if (!root) return;
    var slug = root.getAttribute('data-game');
    if (slug !== 'sudoku' && slug !== 'killer-sudoku') return;
    if (!window.matchMedia || !matchMedia('(min-width:900px)').matches) {
      root.style.removeProperty('--board-fit');
      return;
    }
    var w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    var size = Math.floor(Math.min(514, h - 52, w - 488));
    size = Math.max(200, size);
    root.style.setProperty('--board-fit', size + 'px');
  }
  window.addEventListener('load', function () { requestAnimationFrame(fitGrid); setTimeout(fitGrid, 80); });
  window.addEventListener('resize', fitGrid);
  document.addEventListener('fullscreenchange', fitGrid);
})();

/* Game pages: one consistent UI font family and size for all game-box chrome and controls */
(function () {
  'use strict';
  function inject() {
    if (document.getElementById('game-ui-typography')) return;
    if (document.body.getAttribute('data-page') !== 'game' && !document.querySelector('[data-game-panel]')) return;
    var st = document.createElement('style');
    st.id = 'game-ui-typography';
    st.textContent =
      'body[data-page=game] .game__panel,body[data-page=game] .game__panel *{font-family:var(--font-mono)!important}' +
      'body[data-page=game] .game__panel .panel-metrics *,body[data-page=game] .game__panel .panel-metrics .stat>.t-label,body[data-page=game] .game__panel .panel-difficulty *,body[data-page=game] .game__panel .panel-difficulty>label,body[data-page=game] .game__panel .hud *,body[data-page=game] .game__panel .hud__stats *,body[data-page=game] .game__panel .hud__act *,body[data-page=game] .game__panel .btn,body[data-page=game] .game__panel select,body[data-page=game] .game__panel .t-label{font-size:.8125rem!important;line-height:1.2!important;letter-spacing:0!important;font-weight:600!important}' +
      'body[data-page=game] .game__panel .t-label{letter-spacing:.02em!important;text-transform:uppercase}';
    document.head.appendChild(st);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inject);
  else inject();
})();

/* Game pages: pin metrics top-left on desktop and restore their normal flow slot on smaller screens */
(function () {
  'use strict';
  var mq = window.matchMedia ? window.matchMedia('(min-width: 900px)') : null;
  var RIGHT_RE = /\b(time|timer|lives?|mistakes?|errors?|redeals?)\b|left/i;
  function statLabel(el) { var l = el.querySelector('.t-label'); return l ? l.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function clearArrange(stats) {
    Array.prototype.forEach.call(stats.children, function (k) {
      k.classList.remove('pm-first', 'pm-last');
      k.style.removeProperty('order');
      k.style.removeProperty('margin-left');
    });
  }
  function arrangeStats(stats, slug) {
    var all = Array.prototype.slice.call(stats.children), lefts = [], rights = [];
    clearArrange(stats);
    var kids = all.filter(function (k) { return k.getClientRects().length > 0; });
    if (!kids.length) kids = all;
    kids.forEach(function (k) {
      var label = statLabel(k);
      var isRight = RIGHT_RE.test(label);
      if (slug === 'sudoku' && /^mistakes?\b/i.test(label)) isRight = false;
      if (isRight) rights.push(k); else lefts.push(k);
    });
    kids.forEach(function (k) { k.style.order = rights.indexOf(k) >= 0 ? '2' : '1'; });
    var first = lefts[0] || rights[0];
    var last = rights[rights.length - 1] || lefts[lefts.length - 1];
    if (first) first.classList.add('pm-first');
    if (last) last.classList.add('pm-last');
    if (rights[0]) rights[0].style.marginLeft = 'auto';
  }
  function rightInsetForActions(panel, game) {
    var pr = panel.getBoundingClientRect(), minLeft = Infinity;
    Array.prototype.forEach.call(game.querySelectorAll('button, a'), function (b) {
      var r = b.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (r.top < pr.top - 2 || r.top > pr.top + 60) return;
      if (r.right < pr.right - 44) return;
      if (r.left < minLeft) minLeft = r.left;
    });
    if (!isFinite(minLeft)) return 16;
    return Math.max(16, Math.round(pr.right - minLeft + 16));
  }
  function syncMetrics() {
    var panel = document.querySelector('[data-game-panel]');
    if (!panel) return;
    var game = panel.querySelector(':scope > .game, :scope > [data-game]');
    if (!game) return;
    var wide = mq ? mq.matches : true;
    var wrap = panel.querySelector('.panel-metrics');
    if (wide) {
      var statsEl = null;
      if (wrap) {
        var inner = wrap.querySelector('.panel-metrics__hud');
        statsEl = wrap.querySelector('.hud__stats, .go-meta');
        if (!statsEl) {
          statsEl = game.querySelector('.hud__stats, .go-meta');
          if (!statsEl || !inner) return;
          if (!statsEl.__pmParent) { statsEl.__pmParent = statsEl.parentNode; statsEl.__pmNext = statsEl.nextSibling; }
          inner.appendChild(statsEl);
        }
        wrap.style.removeProperty('display');
      } else {
        var first = game.querySelector('.hud__stats') || game.querySelector('.go-meta');
        if (!first) return;
        first.__pmParent = first.parentNode;
        first.__pmNext = first.nextSibling;
        var hud = game.querySelector('.hud');
        var w = document.createElement('div');
        w.className = 'panel-metrics ' + game.className;
        var box = document.createElement('div');
        box.className = 'panel-metrics__hud' + (hud ? ' ' + hud.className : '');
        box.appendChild(first);
        w.appendChild(box);
        panel.appendChild(w);
        statsEl = first;
      }
      if (statsEl) arrangeStats(statsEl, game.getAttribute('data-game'));
      var clock = panel.querySelector('.timed-clock');
      if (clock) {
        if (!clock.__pmParent) { clock.__pmParent = clock.parentNode; clock.__pmNext = clock.nextSibling; }
        if (clock.parentNode !== panel) panel.appendChild(clock);
        clock.classList.add('panel-timer');
      }
      var mwrap = panel.querySelector('.panel-metrics');
      if (mwrap) mwrap.style.setProperty('right', rightInsetForActions(panel, game) + 'px', 'important');
      return;
    }
    if (!wrap) return;
    var moved = wrap.querySelector('.hud__stats, .go-meta');
    if (moved) {
      clearArrange(moved);
      var parent = moved.__pmParent;
      if (parent && parent.isConnected !== false) {
        if (moved.__pmNext && moved.__pmNext.parentNode === parent) parent.insertBefore(moved, moved.__pmNext);
        else parent.appendChild(moved);
      } else {
        var target = moved.classList.contains('go-meta') ? game.querySelector('.go-bar') : game.querySelector('.hud');
        if (target) {
          var act = target.querySelector('.hud__act');
          if (act) target.insertBefore(moved, act); else target.appendChild(moved);
        }
      }
    }
    var clk = panel.querySelector('.timed-clock');
    if (clk && clk.__pmParent) {
      if (clk.__pmNext && clk.__pmNext.parentNode === clk.__pmParent) clk.__pmParent.insertBefore(clk, clk.__pmNext);
      else clk.__pmParent.appendChild(clk);
      clk.classList.remove('panel-timer');
    }
    wrap.style.removeProperty('right');
    wrap.style.setProperty('display', 'none', 'important');
  }
  if (document.readyState === 'complete') setTimeout(syncMetrics, 0);
  else window.addEventListener('load', function () { setTimeout(syncMetrics, 0); setTimeout(syncMetrics, 160); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { setTimeout(syncMetrics, 60); });
  window.addEventListener('resize', syncMetrics);
  if (mq && mq.addEventListener) mq.addEventListener('change', syncMetrics);
  else if (mq && mq.addListener) mq.addListener(syncMetrics);
})();

/* Game pages: countdown time is also shown as a straight linear bar next to its value */
(function () {
  'use strict';
  var COUNT = { 'word-hunt': 1, 'anagrams': 1, 'typing-test': 1, 'basketball-shootout': 1, 'road-hopper': 1 };
  var game = document.querySelector('[data-game]');
  if (!game) return;
  var slug = game.getAttribute('data-game');
  if (!COUNT[slug]) return;

  if (!document.getElementById('panel-time-style')) {
    var st = document.createElement('style');
    st.id = 'panel-time-style';
    st.textContent =
      'body[data-page=game] .game__panel .stat.pm-time-stat{display:grid!important;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"val lab" "track track";align-items:end!important;column-gap:10px!important;row-gap:4px!important;width:176px!important;min-width:176px!important;padding:0!important;border-left:0!important}' +
      'body[data-page=game] .game__panel .stat.pm-time-stat>.t-label{grid-area:lab;justify-self:end;align-self:end;line-height:1.1!important}' +
      'body[data-page=game] .game__panel .stat.pm-time-stat>.pm-time-row{display:contents!important}' +
      'body[data-page=game] .game__panel .stat.pm-time-stat .stat__v{grid-area:val;justify-self:start;align-self:end;line-height:1.1!important}' +
      'body[data-page=game] .game__panel .stat.pm-time-stat .pm-time-track{grid-area:track;display:block!important;width:100%!important;height:6px!important;overflow:hidden!important;border-radius:999px!important;background:var(--ui-line)!important}' +
      'body[data-page=game] .game__panel .stat.pm-time-stat .pm-time-track>i{display:block!important;width:100%!important;height:100%!important;background:var(--ui-accent)!important;transform-origin:left center!important;transform:scaleX(var(--left,1))!important;transition:transform 120ms linear,background-color 160ms ease!important}' +
      'body[data-page=game] .game__panel .stat.pm-time-stat .pm-time-row.is-warn .pm-time-track>i{background:var(--ui-warn)!important}' +
      'body[data-page=game] .game__panel .stat.pm-time-stat .pm-time-row.is-danger .pm-time-track>i{background:var(--ui-danger)!important}' +
      'body[data-page=game] .game__panel .stat.pm-time-stat .pm-time-row.pm-time-off .pm-time-track{display:none!important}' +
      '@media (max-width:420px){body[data-page=game] .game__panel .stat.pm-time-stat{width:132px!important;min-width:132px!important}}';
    document.head.appendChild(st);
  }

  function parseClock(s) {
    s = String(s || '').trim();
    var m = s.match(/^(\d+):(\d{1,2})(?:\.(\d+))?$/);
    if (m) return parseInt(m[1], 10) * 60 + parseInt(m[2], 10) + (m[3] ? parseFloat('0.' + m[3]) : 0);
    m = s.match(/^(\d+(?:\.\d+)?)s?$/i);
    return m ? parseFloat(m[1]) : null;
  }

  var stats = Array.prototype.slice.call(game.querySelectorAll('.hud__stats .stat'));
  var stat = null, i;
  for (i = 0; i < stats.length; i++) {
    var lab = stats[i].querySelector('.t-label');
    if (lab && /^time\b/i.test(lab.textContent.replace(/\s+/g, ' ').trim())) { stat = stats[i]; break; }
  }
  if (!stat) return;
  var val = stat.querySelector('.stat__v, .t-num');
  if (!val) return;
  stat.classList.add('pm-time-stat');

  var total = parseClock(val.textContent) || (slug === 'typing-test' ? 30 : slug === 'basketball-shootout' ? 60 : 60);
  var row = document.createElement('span');
  row.className = 'pm-time-row';
  val.parentNode.insertBefore(row, val);
  row.appendChild(val);
  var track = document.createElement('span');
  track.className = 'pm-time-track';
  track.setAttribute('aria-hidden', 'true');
  var fill = document.createElement('i');
  track.appendChild(fill);
  row.appendChild(track);

  function tick() {
    var labelEl = stat.querySelector('.t-label');
    var isTime = !labelEl || /^time\b/i.test(labelEl.textContent.replace(/\s+/g, ' ').trim());
    row.classList.toggle('pm-time-off', !isTime);
    if (!isTime) {
      row.classList.remove('is-warn', 'is-danger');
      return;
    }
    var n = parseClock(val.textContent);
    if (n === null) n = 0;
    if (slug === 'typing-test') {
      var b = game.querySelector('[data-mode][aria-pressed="true"]');
      var mt = b ? parseFloat(b.getAttribute('data-mode')) : NaN;
      if (isFinite(mt) && mt > 0) total = mt;
    } else if (slug === 'basketball-shootout') {
      total = 60;
    } else {
      if (n > total) total = n;
      if (total <= 0) total = slug === 'road-hopper' ? 30 : 90;
    }
    var frac = total > 0 ? Math.max(0, Math.min(1, n / total)) : 1;
    fill.style.setProperty('--left', frac.toFixed(4));
    row.classList.toggle('is-warn', frac <= 0.34 && frac > 0.15);
    row.classList.toggle('is-danger', frac <= 0.15);
  }
  tick();
  window.setInterval(tick, 100);
})();

/* Merge Drop: keep the overflow countdown visible as a linear time bar in the HUD */
(function () {
  'use strict';
  if (!document.getElementById('merge-drop-time-style')) {
    var st = document.createElement('style');
    st.id = 'merge-drop-time-style';
    st.textContent =
      'body[data-page=game] .g-merge-drop .md-time-stat{display:grid!important;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"val lab" "track track";align-items:end!important;column-gap:10px!important;row-gap:4px!important;width:176px!important;min-width:176px!important;padding:0!important;border-left:0!important}' +
      'body[data-page=game] .g-merge-drop .md-time-stat>.t-label{grid-area:lab;justify-self:end;align-self:end;line-height:1.1!important}' +
      'body[data-page=game] .g-merge-drop .md-time-stat>.md-time-row{display:contents!important}' +
      'body[data-page=game] .g-merge-drop .md-time-stat .stat__v{grid-area:val;justify-self:start;align-self:end;line-height:1.1!important}' +
      'body[data-page=game] .g-merge-drop .md-time-stat .md-time-track{grid-area:track;display:block!important;width:100%!important;height:6px!important;overflow:hidden!important;border-radius:999px!important;background:var(--ui-line)!important}' +
      'body[data-page=game] .g-merge-drop .md-time-stat .md-time-track>i{display:block!important;width:100%!important;height:100%!important;background:var(--ui-accent)!important;transform-origin:left center!important;transform:scaleX(var(--left,1))!important;transition:transform 100ms linear,background-color 160ms ease!important}' +
      'body[data-page=game] .g-merge-drop .md-time-stat.is-danger .md-time-track>i{background:var(--ui-danger)!important}' +
      'body[data-page=game] .g-merge-drop .md-time-stat.is-danger .stat__v{color:var(--ui-danger)!important}' +
      '@media (max-width:420px){body[data-page=game] .g-merge-drop .md-time-stat{width:132px!important;min-width:132px!important}}';
    document.head.appendChild(st);
  }
})();
