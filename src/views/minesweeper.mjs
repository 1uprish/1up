// View fragment: the HTML that goes inside `.game__panel` on /games/minesweeper/.
export default function view() {
  return `<div class="game g-minesweeper" data-game="minesweeper" data-diff="easy">
  <div class="ms-top">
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
</div>`;
}
