export default function view() {
  return `<div class="game g-water-sort" data-game="water-sort">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Moves</span><output class="stat__v t-num" data-ws-moves aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-ws-best>–</span></div>
      <div class="stat"><span class="t-label">Solved</span><span class="stat__v t-num" data-ws-solved>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled>Undo</button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New puzzle</button>
    </div>
  </div>
  <div class="ws-stage">
    <div class="ws-tubes" data-tubes role="group" aria-label="Water Sort tubes"></div>
    <div class="ws-overlay" data-overlay></div>
  </div>
  <p class="status" data-status aria-live="polite"></p>
</div>`;
}
