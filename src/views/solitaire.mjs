// View fragment: the HTML that goes inside `.game__panel` on /games/solitaire/.
export default function view() {
  return `<div class="sol game g-solitaire" data-game="solitaire">
  <div class="hud sol__hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Moves</span><output class="stat__v t-num" data-moves aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Stock</span><output class="stat__v t-num" data-stock aria-live="off">24</output></div>
      <div class="stat"><span class="t-label">Waste</span><output class="stat__v t-num" data-waste aria-live="off">0</output></div>
    </div>
    <div class="hud__act sol__act">
      <div class="sol__seg" role="group" aria-label="Draw mode">
        <button class="sol__segbtn" type="button" data-mode="1" aria-pressed="true">Draw 1</button>
        <button class="sol__segbtn" type="button" data-mode="3" aria-pressed="false">Draw 3</button>
      </div>
      <button class="btn btn--primary btn--sm" type="button" data-auto hidden>Auto-finish</button>
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg><span>Undo</span></button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New deal</button>
    </div>
  </div>
  <div class="sol__board" data-board role="group" aria-label="Solitaire board. Drag a card or run, or click a card and then its destination. Click the stock to draw. Keys: Space draws, U undoes, N starts a new deal." tabindex="0">
    <div class="sol__slots" data-slots aria-hidden="true"></div>
    <div class="sol__cards" data-cards aria-hidden="true"></div>
  </div>
  <p class="sol__status" data-status aria-live="polite"></p>
  <div class="sol__foot">
    <p class="sol__hint"><kbd class="kbd">Space</kbd> draw <kbd class="kbd">U</kbd> undo <kbd class="kbd">N</kbd> new <span class="sol__sep">·</span> <span class="sol__dbl">double-click sends a card home</span></p>
    <p class="sol__stats" data-stats></p>
  </div>
  <div class="sol__overlay" data-overlay></div>
</div>`;
}
