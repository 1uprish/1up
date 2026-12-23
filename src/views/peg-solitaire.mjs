export default function view() {
  return `<div class="game g-peg-solitaire" data-game="peg-solitaire">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Pegs</span><output class="stat__v t-num" data-ps-pegs aria-live="off">32</output></div>
      <div class="stat"><span class="t-label">Jumps</span><output class="stat__v t-num" data-ps-moves aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-ps-best>–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled aria-label="Undo jump">Undo</button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New game</button>
    </div>
  </div>
  <div class="ps-stage">
    <div class="ps-board" data-ps-board role="group" aria-label="Peg Solitaire cross board"></div>
    <p class="ps-hint"><span class="t-label">Goal</span> Jump pegs to leave one on the board. Select a peg, then a marked hole.</p>
    <div class="ps-overlay" data-overlay></div>
  </div>
  <p class="status" data-ps-status aria-live="polite"></p>
</div>`;
}
