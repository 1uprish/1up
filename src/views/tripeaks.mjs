// View fragment: the HTML that goes inside `.game__panel` on /games/tripeaks/.
export default function view() {
  return `<div class="tp game g-tripeaks" data-game="tripeaks">
  <div class="hud tp__hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>0</span></div>
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Redeals</span><span class="stat__v t-num" data-redeals>2</span></div>
    </div>
    <div class="hud__act tp__act">
      <button class="btn btn--ghost btn--sm" type="button" data-hint aria-keyshortcuts="H"><span>Hint</span></button>
      <button class="btn btn--ghost btn--sm" type="button" data-undo aria-keyshortcuts="U" disabled><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg><span>Undo</span></button>
      <button class="btn btn--secondary btn--sm" type="button" data-new aria-keyshortcuts="N">New deal</button>
    </div>
  </div>
  <div class="tp__board" data-board role="group" tabindex="-1" aria-label="TriPeaks table. Play a face-up card one rank higher or lower than the waste, or turn a card from the stock. Keys: Space turns a stock card, H hints, U undoes, N starts a new deal."></div>
  <p class="tp__status" data-status aria-live="polite"></p>
  <div class="tp__foot">
    <p class="tp__hint"><span class="t-label">Keys</span> <kbd class="kbd">Space</kbd> stock <kbd class="kbd">H</kbd> hint <kbd class="kbd">U</kbd> undo <kbd class="kbd">N</kbd> new</p>
    <p class="tp__stats" data-stats></p>
  </div>
  <div class="tp__overlay" data-overlay></div>
</div>`;
}
