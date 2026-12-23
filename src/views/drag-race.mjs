export default function view() {
  return `<div class="game g-drag-race" data-game="drag-race">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Best ET</span><span class="stat__v t-num" data-dr-best>--</span></div>
      <div class="stat"><span class="t-label">Rival ET</span><span class="stat__v t-num" data-dr-rivalet>--</span></div>
      <div class="stat"><span class="t-label">Last ET</span><span class="stat__v t-num" data-dr-last>--</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-dr-pause>Pause</button>
      <button class="btn btn--secondary btn--sm" type="button" data-dr-new>Reset</button>
    </div>
  </div>
  <div class="dr-rivals" data-dr-rivals role="group" aria-label="Choose a rival"></div>
  <div class="dr-stage">
    <canvas class="dr-canvas" data-dr-canvas role="img" aria-label="Drag strip with two cars, start lights and rev meter"></canvas>
    <div class="dr-overlay" data-dr-overlay></div>
  </div>
  <div class="dr-pad">
    <button class="btn btn--primary dr-go" type="button" data-dr-action>Start lights</button>
    <p class="dr-hint">Space starts and launches. Shift up in the orange band.</p>
  </div>
  <p class="sr-only" data-dr-status aria-live="polite"></p>
</div>`;
}
