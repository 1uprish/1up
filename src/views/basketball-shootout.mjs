export default function view() {
  return `<div class="game g-hoops" data-game="basketball-shootout">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label" data-third-label>Time</span><span class="stat__v t-num" data-third>1:00</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>–</span></div>
    </div>
    <div class="hud__act">
      <div class="hoops-seg" role="group" aria-label="Game mode">
        <button class="btn btn--secondary btn--sm" type="button" data-mode="time" aria-pressed="true">60 seconds</button>
        <button class="btn btn--secondary btn--sm" type="button" data-mode="ten" aria-pressed="false">10 shots</button>
      </div>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New run</button>
    </div>
  </div>
  <div class="hoops-stage">
    <canvas class="hoops-canvas" width="1200" height="720" data-canvas tabindex="0" role="img" aria-label="Basketball Shootout. Drag away from the ball to set the arc and power and release to shoot, or use the arrow keys and Space."></canvas>
    <div class="hoops-overlay" data-overlay></div>
  </div>
  <p class="status" data-status aria-live="polite"></p>
</div>`;
}
