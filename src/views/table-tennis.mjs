export default function view() {
  return `<div class="game g-table-tennis" data-game="table-tennis">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">You</span><output class="stat__v t-num" data-p aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">AI</span><output class="stat__v t-num" data-a aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Wins</span><span class="stat__v t-num" data-wins>0</span></div>
    </div>
    <div class="hud__act">
      <div class="tt-seg" role="group" aria-label="Difficulty">
        <button class="btn btn--secondary btn--sm" type="button" data-diff="easy" aria-pressed="false">Easy</button>
        <button class="btn btn--secondary btn--sm" type="button" data-diff="normal" aria-pressed="true">Normal</button>
        <button class="btn btn--secondary btn--sm" type="button" data-diff="hard" aria-pressed="false">Hard</button>
      </div>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New match</button>
    </div>
  </div>
  <div class="tt-stage">
    <canvas class="tt-canvas" width="1280" height="720" data-canvas tabindex="0" role="img" aria-label="Table tennis table. Slide up and down with the mouse, touch or arrow keys to return the ball. First to 11 points, win by two."></canvas>
    <div class="tt-overlay" data-overlay></div>
  </div>
  <p class="status" data-status aria-live="polite"></p>
</div>`;
}
