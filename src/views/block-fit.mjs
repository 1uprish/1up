// View fragment: the HTML that goes inside `.game__panel` on /games/block-fit/.
export default function view() {
  const n = 64;
  let cells = '';
  let ghosts = '';
  let fx = '';
  for (let i = 0; i < n; i++) {
    cells += `<i class="bfit-cell" data-i="${i}"></i>`;
    ghosts += `<i class="bfit-gh" data-i="${i}"></i>`;
    fx += `<i class="bfit-fx" data-i="${i}"></i>`;
  }
  return `<div class="game g-block-fit" data-game="block-fit">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>0</span></div>
      <div class="stat"><span class="t-label">Combo</span><span class="stat__v t-num" data-combo>–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>New game</button>
    </div>
  </div>
  <div class="bfit-wrap">
    <div class="bfit-board" data-board role="group" tabindex="0" aria-label="Block Fit grid, 8 by 8. Select a piece, then click or drag it onto the grid.">
      <div class="bfit-grid" data-grid aria-hidden="true">${cells}</div>
      <div class="bfit-ghost" data-ghost aria-hidden="true">${ghosts}</div>
      <div class="bfit-fx" data-fx aria-hidden="true">${fx}</div>
      <div class="bfit-overlay" data-overlay></div>
    </div>
    <div class="bfit-tray" data-tray role="group" aria-label="Pieces in hand">
      <button class="bfit-piece" type="button" data-slot="0" aria-label="Piece 1"></button>
      <button class="bfit-piece" type="button" data-slot="1" aria-label="Piece 2"></button>
      <button class="bfit-piece" type="button" data-slot="2" aria-label="Piece 3"></button>
    </div>
  </div>
  <p class="bfit-sr" data-status aria-live="polite"></p>
  <p class="bfit-hint"><span class="bfit-hint__k">How</span> Select a piece, then click a square, or drag it onto the grid. Fill a row or column to clear it. <span class="bfit-hint__note">Best score and board are saved in this browser.</span></p>
</div>`;
}
