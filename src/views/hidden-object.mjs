// View fragment: the HTML that goes inside `.game__panel` on /games/hidden-object/.
export default function view() {
  return `<div class="g-hidden-object game" data-game="hidden-object">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Found</span><span class="stat__v t-num" data-found>0/10</span></div>
      <div class="stat"><span class="t-label">Time</span><span class="stat__v t-num" data-time>0:00</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-hint>Hint</button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>Restart</button>
    </div>
  </div>
  <div class="ho-bar">
    <button class="ho-nav" type="button" data-prev aria-label="Previous scene"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button>
    <label class="sr-only" for="ho-scene">Scene</label>
    <select class="ho-sel" id="ho-scene" data-scene></select>
    <button class="ho-nav" type="button" data-next aria-label="Next scene"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
  </div>
  <div class="ho-stage" data-stage role="application" tabindex="0" aria-label="Hidden object scene. Tap objects directly, or use the arrow keys to move the search ring and Enter or Space to search.">
    <div class="ho-art" data-art aria-hidden="true"></div>
    <svg class="ho-marks" data-marks viewBox="0 0 800 450" aria-hidden="true"></svg>
    <p class="ho-load" data-load>Loading scene…</p>
  </div>
  <ul class="ho-list" data-list aria-label="Items to find"></ul>
  <p class="ho-msg" data-msg>Spot an item and tap it. Hint rings one for you.</p>
  <p class="sr-only" data-status aria-live="polite"></p>
  <div class="ho-overlay" data-overlay></div>
</div>`;
}
