/* Home page extras: Continue playing row and hero console extras. Loaded only on /. */
(function () {
  'use strict';
  var doc = document;
  var prefs = window.UP && window.UP.prefs ? window.UP.prefs : { recent: [] };
  function $(sel) { return doc.querySelector(sel); }

  /* ---------- home: recent game snapshot cards (last 3 played, "Play again") ---------- */
  var contBox = $('[data-continue]');
  if (contBox) {
    var cGames = window.__UP_GAMES || [], cBy = {};
    cGames.forEach(function (g) { if (g.live) cBy[g.slug] = g; });
    var cList = prefs.recent.map(function (s) { return cBy[s]; }).filter(Boolean).slice(0, 3);
    if (cList.length) {
      cList.forEach(function (g) {
        var card = doc.createElement('a');
        card.className = 'resume-card pig-' + g.cat;
        card.href = g.url;
        card.setAttribute('aria-label', 'Play ' + g.name + ' again');
        var snap = doc.createElement('span');
        snap.className = 'resume-card__snap';
        var img = doc.createElement('img');
        img.src = '/assets/img/games/' + g.slug + '.jpg';
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.width = 420; img.height = 260;
        img.addEventListener('error', function () {
          if (img.parentNode) img.parentNode.removeChild(img);
          var fb = doc.createElement('span');
          fb.className = 'resume-card__fb';
          var fdot = doc.createElement('i'); fdot.className = 'dot dot--pig';
          fb.appendChild(fdot);
          fb.appendChild(doc.createTextNode(g.name));
          snap.appendChild(fb);
        });
        snap.appendChild(img);
        var nameEl = doc.createElement('span');
        nameEl.className = 'resume-card__name';
        nameEl.setAttribute('aria-hidden', 'true');
        nameEl.textContent = g.name;
        snap.appendChild(nameEl);
        card.appendChild(snap);
        var label = doc.createElement('span');
        label.className = 'resume-card__btn';
        label.textContent = 'Play again';
        card.appendChild(label);
        contBox.appendChild(card);
      });
      contBox.hidden = false;
    }
  }

  /* ---------- home: keep the subcopy margins aligned with the heading's 2nd line ---------- */
  var altEl = $('.hero__title-alt');
  var subEl = $('.hero__sub');
  if (altEl && subEl) {
    var fitSub = function () {
      try {
        var range = doc.createRange();
        range.selectNodeContents(altEl);
        var w = Math.ceil(range.getBoundingClientRect().width);
        if (w > 0) subEl.style.maxWidth = w + 'px';
      } catch (e) {}
    };
    fitSub();
    window.addEventListener('resize', fitSub);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(fitSub);
  }

  /* ---------- home: hero game-name ticker ---------- */
  var ticker = $('[data-game-ticker]');
  var tickerTrack = ticker ? ticker.querySelector('[data-ticker-track]') : null;
  if (ticker && tickerTrack) {
    var tGames = (window.__UP_GAMES || []).filter(function (g) { return g && g.live && g.url && g.name; });
    if (tGames.length) {
      /* mix categories round-robin so the strip is not all one shelf */
      var byCat = {}, catOrder = [];
      tGames.forEach(function (g) {
        if (!byCat[g.cat]) { byCat[g.cat] = []; catOrder.push(g.cat); }
        byCat[g.cat].push(g);
      });
      var mixed = [], n = 0, more = true;
      while (more) {
        more = false;
        catOrder.forEach(function (c) {
          if (n < byCat[c].length) { mixed.push(byCat[c][n]); more = true; }
        });
        n++;
      }
      var makeGroup = function (hidden) {
        var grp = doc.createElement('div');
        grp.className = 'gticker__group';
        if (hidden) grp.setAttribute('aria-hidden', 'true');
        mixed.forEach(function (g) {
          var a = doc.createElement('a');
          a.className = 'game-pill pig-' + g.cat;
          a.href = g.url;
          if (hidden) a.tabIndex = -1;
          var d = doc.createElement('i'); d.className = 'dot dot--pig';
          a.appendChild(d);
          a.appendChild(doc.createTextNode(g.name));
          grp.appendChild(a);
        });
        return grp;
      };
      tickerTrack.innerHTML = '';
      var tg1 = makeGroup(false), tg2 = makeGroup(true);
      tickerTrack.appendChild(tg1);
      tickerTrack.appendChild(tg2);
      var setTickerDur = function () {
        var w = tg1.getBoundingClientRect().width;
        if (w > 0) tickerTrack.style.setProperty('--gticker-dur', Math.max(20, Math.round(w / 42)) + 's');
      };
      setTickerDur();
      window.addEventListener('resize', setTickerDur);
    }
  }

  /* ---------- home: hero console rotates through live games every 15s ---------- */
  var consoleEl = $('.console');
  if (consoleEl) {
    var artBox = consoleEl.querySelector('.console__art');
    var metaEl = consoleEl.querySelector('.console__meta');
    var catEl = consoleEl.querySelector('[data-console-cat]');
    var playEl = consoleEl.querySelector('.console__play');
    var cards = doc.querySelectorAll('.gcard--live');
    var slides = [];
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      var link = card.querySelector('.gcard__link');
      var art = card.querySelector('.gcard__art .art');
      var title = card.querySelector('.gcard__title');
      if (!link || !art || !title) continue;
      var src = art.cloneNode(true);
      var hint = src.querySelector('.art__hint');
      if (hint && hint.parentNode) hint.parentNode.removeChild(hint);
      /* crop the console copy's viewBox to the actual drawing so the art fills the stage */
      var srcSvg = src.querySelector('svg.gart');
      var cardSvg = art.querySelector('svg.gart');
      if (srcSvg && cardSvg) {
        try {
          var bb = cardSvg.getBBox();
          if (bb && bb.width && bb.height) {
            var pad = Math.max(bb.width, bb.height) * 0.05;
            srcSvg.setAttribute('viewBox', (bb.x - pad) + ' ' + (bb.y - pad) + ' ' + (bb.width + pad * 2) + ' ' + (bb.height + pad * 2));
          }
        } catch (err) {}
      }
      var specEl = card.querySelector('.gcard__spec');
      var tagEl = card.querySelector('.gcard__meta .tag');
      var cat = tagEl ? tagEl.textContent : '';
      slides.push({
        art: src,
        name: title.textContent,
        cat: cat,
        href: link.getAttribute('href'),
        meta: cat + (specEl ? ' · ' + specEl.textContent : ''),
        pig: (card.className.match(/pig-[a-z]+/) || [''])[0]
      });
    }
    if (artBox && metaEl && slides.length > 1) {
      var cur = 0;
      for (var j = 0; j < slides.length; j++) {
        if (slides[j].href === playEl.getAttribute('href')) { cur = j; break; }
      }
      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var swap = function (slide) {
        var next = slide.art.cloneNode(true);
        next.classList.add('is-out');
        artBox.innerHTML = '';
        artBox.appendChild(next);
        metaEl.textContent = slide.meta;
        if (catEl) catEl.textContent = slide.cat;
        if (playEl) {
          playEl.setAttribute('href', slide.href);
          if (playEl.firstChild && playEl.firstChild.nodeType === 3) {
            playEl.firstChild.nodeValue = 'Play ' + slide.name + ' ';
          }
        }
        if (slide.pig) {
          consoleEl.className = consoleEl.className.replace(/pig-[a-z]+/g, '').trim() + ' ' + slide.pig;
        }
        if (reduced) { next.classList.remove('is-out'); return; }
        window.requestAnimationFrame(function () {
          window.requestAnimationFrame(function () { next.classList.remove('is-out'); });
        });
      };
      window.setInterval(function () {
        if (doc.hidden) return;
        cur = (cur + 1) % slides.length;
        var slide = slides[cur];
        var old = artBox.querySelector('.art');
        if (reduced || !old) { swap(slide); return; }
        old.classList.add('is-out');
        window.setTimeout(function () { swap(slide); }, 380);
      }, 15000);
    }
  }

})();
