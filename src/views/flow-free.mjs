export default function view() {
  return `<div class="game g-flow" data-game="flow-free">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><label class="t-label" for="ff-level">Puzzle</label><select class="ff-sel" id="ff-level" data-ff-level aria-label="Choose board size"><option value="5">5×5</option><option value="6">6×6</option><option value="7">7×7</option></select></div>
      <div class="stat"><span class="t-label">Filled</span><output class="stat__v t-num" data-ff-filled aria-live="off">0/25</output></div>
      <div class="stat"><span class="t-label">Pairs</span><span class="stat__v t-num" data-ff-pairs>0/5</span></div>
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-ff-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-ff-best>–</span></div>
    </div>
  </div>
  <div class="ff-stage">
    <div class="ff-board" data-ff-board role="grid" aria-label="Flow Free board"></div>
    <div class="ff-overlay" data-ff-overlay></div>
  </div>
  <div class="ff-actions"><button class="btn btn--ghost btn--sm" type="button" data-ff-restart>Restart</button><button class="btn btn--secondary btn--sm" type="button" data-ff-new>New puzzle</button></div>
  <p class="status" data-ff-status aria-live="polite"></p>
</div>`;
}
