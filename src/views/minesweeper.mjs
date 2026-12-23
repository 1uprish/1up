// View fragment: the HTML that goes inside `.game__panel` on /games/minesweeper/.
export default function view() {
  return `<div class="game g-minesweeper" data-game="minesweeper" data-diff="easy">
  <div class="ms-top">
    <button class="ms-face" type="button" data-face data-state="playing" aria-label="New game" title="New game">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9"/>
        <g class="ms-face__play"><circle cx="9" cy="10" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r="1" fill="currentColor" stroke="none"/><path d="M8.2 14.2c1 1.4 2.3 2.1 3.8 2.1s2.8-.7 3.8-2.1"/></g>
        <g class="ms-face__win"><path d="M5.5 9.6h13"/><rect x="6.6" y="9.6" width="4.6" height="3.1" rx="1" fill="currentColor" stroke="none"/><rect x="12.8" y="9.6" width="4.6" height="3.1" rx="1" fill="currentColor" stroke="none"/><path d="M7.6 14.2c1.2 2 2.7 3 4.4 3s3.2-1 4.4-3"/></g>
        <g class="ms-face__sad"><path d="m7.4 8.6 3 3m0-3-3 3M13.6 8.6l3 3m0-3-3 3"/><path d="M8.6 17.2c.9-1.6 2-2.4 3.4-2.4s2.5.8 3.4 2.4"/></g>
      </svg>
    </button>
    <div class="ms-modes" data-modes role="group" aria-label="Difficulty">
      <button class="ms-mode" type="button" data-diff="easy" aria-pressed="true">Easy <span class="ms-mode__n">9×9</span></button>
      <button class="ms-mode" type="button" data-diff="medium" aria-pressed="false">Medium <span class="ms-mode__n">16×16</span></button>
      <button class="ms-mode" type="button" data-diff="hard" aria-pressed="false">Hard <span class="ms-mode__n">16×30</span></button>
    </div>
  </div>
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Mines</span><output class="stat__v t-num" data-mines aria-live="off">10</output></div>
      <div class="stat"><span class="t-label">Time</span><span class="stat__v t-num" data-time>0:00</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-flagmode aria-pressed="false" aria-label="Flag mode"><svg class="ico" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.2 2.2v11.4"/><path d="M5.4 2.8h6.4L9.9 5.6l1.9 2.8H5.4z" fill="currentColor" stroke="none"/><path d="M2.6 13.6h5.8"/></svg><span>Flag</span></button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New game</button>
    </div>
  </div>
  <div class="ms-boardwrap" data-wrap>
    <div class="ms-board" data-board role="group" tabindex="0" aria-label="Minesweeper board, Easy, 9 by 9, 10 mines.">
      <div class="ms-overlay" data-overlay></div>
    </div>
  </div>
  <p class="ms-pan" data-pan hidden>Swipe the board sideways to pan.</p>
  <p class="ms-sr" data-status aria-live="polite"></p>
  <p class="ms-hint"><span class="ms-hint__keys"><span class="t-label">Keys</span> Arrows move · <kbd class="kbd">Enter</kbd> open · <kbd class="kbd">F</kbd> flag · right-click or long-press to flag</span><span class="ms-hint__touch">Tap to open · long-press or Flag mode to flag</span></p>
</div>`;
}
