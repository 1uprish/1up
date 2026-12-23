// View fragment: the HTML that goes inside `.game__panel` on /games/pyramid/.
export default function view() {
  return `<div class="py game g-pyramid" data-game="pyramid">
  <div class="hud py__hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>0</span></div>
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Left</span><span class="stat__v t-num" data-left>28</span></div>
    </div>
    <div class="hud__act py__act">
      <button class="btn btn--ghost btn--sm" type="button" data-hint aria-keyshortcuts="H"><span>Hint</span></button>
      <button class="btn btn--ghost btn--sm" type="button" data-undo aria-keyshortcuts="U" disabled><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg><span>Undo</span></button>
      <button class="btn btn--secondary btn--sm" type="button" data-new aria-keyshortcuts="N">New deal</button>
    </div>
  </div>
  <div class="py__board" data-board role="group" tabindex="-1" aria-label="Pyramid table. Pair exposed cards that add to 13; Kings are removed alone. Click an exposed pyramid card or the waste top to select it. Keys: Space turns a stock card, Escape clears the selection, H hints, U undoes, N starts a new deal."></div>
  <p class="py__status" data-status aria-live="polite"></p>
  <div class="py__foot">
    <p class="py__hint"><kbd class="kbd">Space</kbd> stock <kbd class="kbd">Esc</kbd> clear <kbd class="kbd">H</kbd> hint <kbd class="kbd">U</kbd> undo <kbd class="kbd">N</kbd> new</p>
    <p class="py__stats" data-stats></p>
  </div>
  <div class="py__overlay" data-overlay></div>
</div>`;
}
