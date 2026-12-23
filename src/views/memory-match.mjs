export default function view() {
  return `<div class="game g-memory" data-game="memory-match">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Moves</span><output class="stat__v t-num" data-mm-moves aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Pairs</span><span class="stat__v t-num" data-mm-pairs>0/8</span></div>
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-mm-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-mm-best>–</span></div>
    </div>
    <div class="hud__act">
      <div class="mm-seg" role="group" aria-label="Board size">
        <button class="mm-seg__b" type="button" data-mm-size="4" aria-pressed="true">4×4</button>
        <button class="mm-seg__b" type="button" data-mm-size="6" aria-pressed="false">6×6</button>
      </div>
      <button class="btn btn--secondary btn--sm" type="button" data-mm-new>New game</button>
    </div>
  </div>
  <div class="mm-wrap"><div class="mm-board" data-mm-board role="grid" aria-label="Memory board"></div><div class="mm-overlay" data-mm-overlay></div></div>
  <p class="status" data-mm-status aria-live="polite"></p>
  <p class="mm-hint"><span class="t-label">Tip</span> A mismatch flips back after a moment. Remember both squares.</p>
</div>`;
}
