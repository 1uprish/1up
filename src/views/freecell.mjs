// View fragment: the HTML that goes inside `.game__panel` on /games/freecell/.
export default function view() {
  return `<div class="fc game g-freecell" data-game="freecell">
  <div class="hud fc__hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Deal</span><output class="stat__v t-num" data-deal aria-live="off">1</output></div>
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Moves</span><output class="stat__v t-num" data-moves aria-live="off">0</output></div>
    </div>
    <div class="hud__act fc__act">
      <button class="btn btn--ghost btn--sm fc__auto" type="button" data-auto-toggle aria-pressed="true" aria-label="Auto-play safe cards: on"><span data-auto-txt>Auto on</span></button>
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg><span>Undo</span></button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New deal</button>
    </div>
  </div>
  <div class="fc__board" data-board role="group" aria-label="FreeCell board. Drag a card or run, or click a card and then its destination. Keys: U undoes, N starts a new deal, A toggles auto-play." tabindex="0">
    <div class="fc__slots" data-slots aria-hidden="true"></div>
    <div class="fc__cards" data-cards aria-hidden="true"></div>
  </div>
  <p class="fc__status" data-status aria-live="polite"></p>
  <p class="fc__msg" data-msg></p>
  <div class="fc__bar">
    <form class="fc__deal" data-dealform novalidate>
      <label class="t-label" for="fc-deal">Deal #</label>
      <input class="fc__input" id="fc-deal" name="deal" data-dealnum type="text" inputmode="numeric" autocomplete="off" spellcheck="false" maxlength="7" value="1" aria-label="Deal number, 1 to 1000000">
      <button class="btn btn--secondary btn--sm" type="submit">Deal</button>
      <button class="btn btn--ghost btn--sm" type="button" data-random>Random</button>
    </form>
    <p class="fc__stats" data-stats></p>
  </div>
  <p class="fc__hint"><kbd class="kbd">U</kbd> undo <kbd class="kbd">N</kbd> new deal <kbd class="kbd">A</kbd> auto <span class="fc__sep">·</span> <span class="fc__dbl">double-click sends a card home</span></p>
  <div class="fc__overlay" data-overlay></div>
</div>`;
}
