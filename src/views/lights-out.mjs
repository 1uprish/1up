// View fragment: the HTML that goes inside `.game__panel` on /games/lights-out/.
export default function view() {
  return `<div class="game g-lights-out" data-game="lights-out">
  <div class="lo-modes" data-modes role="group" aria-label="Board size">
    <button class="lo-mode" type="button" data-size="3" aria-pressed="false">Easy <span class="lo-mode__n">3×3</span></button>
    <button class="lo-mode" type="button" data-size="4" aria-pressed="false">Medium <span class="lo-mode__n">4×4</span></button>
    <button class="lo-mode" type="button" data-size="5" aria-pressed="true">Hard <span class="lo-mode__n">5×5</span></button>
  </div>
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Moves</span><output class="stat__v t-num" data-moves aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Par</span><span class="stat__v t-num" data-par>8</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg><span>Undo</span></button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New puzzle</button>
    </div>
  </div>
  <div class="lo-board" data-board role="group" aria-label="Lights Out board, 5 by 5">
    <div class="lo-overlay" data-overlay></div>
  </div>
  <p class="lo-sr" data-status aria-live="polite"></p>
  <p class="lo-hint"><span class="t-label">Keys</span> Arrows move · <kbd class="kbd">Enter</kbd> press<span class="lo-hint__more"> · <kbd class="kbd">U</kbd> undo · <kbd class="kbd">N</kbd> new</span></p>
</div>`;
}
