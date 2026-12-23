export default function view() {
  return `<div class="game g-darts" data-game="darts">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label" data-you-label>Score</span><output class="stat__v t-num" data-score aria-live="off">501</output></div>
      <div class="stat"><span class="t-label">AI</span><span class="stat__v t-num" data-ai>–</span></div>
      <div class="stat"><span class="t-label">Darts</span><span class="stat__v t-num" data-darts>0</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>New leg</button>
    </div>
  </div>
  <div class="darts-stage">
    <canvas class="darts-canvas" width="1000" height="708" data-canvas tabindex="0" role="img" aria-label="Darts board. Press Space or tap the board to lock the angle, then press again to lock the power."></canvas>
    <div class="darts-overlay" data-overlay></div>
  </div>
  <div class="darts-bar">
    <div class="darts-seg" role="group" aria-label="Opponent"><button class="btn btn--secondary btn--sm" type="button" data-mode="solo" aria-pressed="true">Solo</button><button class="btn btn--secondary btn--sm" type="button" data-mode="ai" aria-pressed="false">vs AI</button></div>
    <div class="darts-seg" role="group" aria-label="Start score"><button class="btn btn--secondary btn--sm" type="button" data-start="301" aria-pressed="false">301</button><button class="btn btn--secondary btn--sm" type="button" data-start="501" aria-pressed="true">501</button></div>
    <div class="darts-seg" role="group" aria-label="Finish rule"><button class="btn btn--secondary btn--sm" type="button" data-finish="double" aria-pressed="true">Double out</button><button class="btn btn--secondary btn--sm" type="button" data-finish="straight" aria-pressed="false">Straight out</button></div>
  </div>
  <p class="status" data-status aria-live="polite"></p>
</div>`;
}
