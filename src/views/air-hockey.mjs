export default function view() {
  return `<div class="game g-air-hockey" data-game="air-hockey">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">You</span><output class="stat__v t-num" data-p aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">AI</span><output class="stat__v t-num" data-a aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Wins</span><span class="stat__v t-num" data-wins>0</span></div>
    </div>
    <div class="hud__act">
      <div class="ah-seg" role="group" aria-label="Difficulty">
        <button class="btn btn--secondary btn--sm" type="button" data-diff="easy" aria-pressed="false">Easy</button>
        <button class="btn btn--secondary btn--sm" type="button" data-diff="normal" aria-pressed="true">Normal</button>
        <button class="btn btn--secondary btn--sm" type="button" data-diff="hard" aria-pressed="false">Hard</button>
      </div>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New match</button>
    </div>
  </div>
  <div class="ah-stage">
    <canvas class="ah-canvas" width="1280" height="720" data-canvas tabindex="0" role="img" aria-label="Air hockey table. Move your mallet with the mouse, touch or arrow keys and hit the puck into the right-hand goal. First to seven wins."></canvas>
    <div class="ah-overlay" data-overlay></div>
  </div>
  <p class="status" data-status aria-live="polite"></p>
</div>`;
}
