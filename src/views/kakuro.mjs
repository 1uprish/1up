export default function view() {
  return `<div class="game g-kakuro" data-game="kakuro">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Filled</span><output class="stat__v t-num" data-kk-filled aria-live="off">0/0</output></div>
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-kk-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-kk-best>–</span></div>
    </div>
    <div class="hud__act"><button class="btn btn--secondary btn--sm" type="button" data-kk-new>New puzzle</button></div>
  </div>
  <div class="kk-stage">
    <div class="kk-board" data-kk-board role="grid" aria-label="Kakuro grid"></div>
    <div class="kk-pad" data-kk-pad role="group" aria-label="Number pad"></div>
    <div class="kk-overlay" data-kk-overlay></div>
  </div>
  <p class="status" data-kk-status aria-live="polite"></p>
  <p class="kk-hint"><span class="t-label">Rule</span> Each run adds up to its clue; digits 1–9 never repeat inside a run.</p>
</div>`;
}
