// View fragment for Rhythm Tap. Beat chips and canvas drawing are built by assets/js/games/rhythm-tap.js.
export default function view() {
  return `<div class="game g-rhythm-tap" data-game="rhythm-tap">
  <div class="hud rt-hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-rt-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Combo</span><output class="stat__v t-num" data-rt-combo aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Acc</span><span class="stat__v t-num" data-rt-acc>–</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-rt-best>0</span></div>
    </div>
    <div class="hud__act"><button class="btn btn--primary btn--sm" type="button" data-rt-toggle>Start</button></div>
  </div>
  <div class="rt-beats">
    <div class="rt-beats__list" data-rt-beats role="group" aria-label="Choose a beat"></div>
    <button class="btn btn--ghost btn--sm rt-restart" type="button" data-rt-restart>Restart</button>
  </div>
  <div class="rt-wrap">
    <canvas class="rt-canvas" data-rt-canvas width="360" height="330" role="img" aria-label="Rhythm Tap board. Four lanes with keys D, F, J and K. Notes fall towards the hit line near the bottom."></canvas>
  </div>
  <p class="status rt-status" data-rt-status aria-live="polite"></p>
  <p class="rt-hint"><span class="t-label">Keys</span> <kbd class="kbd">D</kbd> <kbd class="kbd">F</kbd> <kbd class="kbd">J</kbd> <kbd class="kbd">K</kbd> or arrows · <kbd class="kbd">Space</kbd> pause · <kbd class="kbd">R</kbd> restart</p>
  <div class="rt-overlay" data-rt-overlay></div>
</div>`;
}
