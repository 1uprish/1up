export default function view() {
  return `<div class="game g-mini-golf" data-game="mini-golf">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Hole</span><span class="stat__v t-num" data-hole>1/9</span></div>
      <div class="stat"><span class="t-label">Par</span><span class="stat__v t-num" data-par>2</span></div>
      <div class="stat"><span class="t-label">Strokes</span><output class="stat__v t-num" data-strokes aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Total</span><span class="stat__v t-num" data-total>0</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>New round</button>
    </div>
  </div>
  <div class="mg-stage">
    <canvas class="mg-canvas" width="1280" height="800" data-canvas tabindex="0" role="img" aria-label="Mini Golf hole. Drag away from the ball to aim, or use the arrow keys to turn aim and set power, then press Space to putt."></canvas>
    <div class="mg-overlay" data-overlay></div>
  </div>
  <p class="status" data-status aria-live="polite"></p>
</div>`;
}
