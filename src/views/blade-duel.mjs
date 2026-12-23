export default function view() {
  return `<div class="game g-blade-duel" data-game="blade-duel">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Opponent</span><output class="stat__v t-num" data-bd-opp aria-live="off">1/5</output></div>
      <div class="stat"><span class="t-label">Streak</span><span class="stat__v t-num" data-bd-streak>0</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-bd-best>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-bd-pause>Pause</button>
      <button class="btn btn--secondary btn--sm" type="button" data-bd-new>New run</button>
    </div>
  </div>
  <div class="bd-stage">
    <canvas class="bd-canvas" data-bd-canvas width="480" height="300" role="img" aria-label="Blade Duel arena: you on the left and a sword rival on the right, with health bars, stamina bars and an attack timing bar"></canvas>
  </div>
  <div class="bd-pad" role="group" aria-label="Duel actions">
    <button class="btn btn--secondary btn--sm bd-btn" type="button" data-bd-block aria-label="Block (K)">Block K</button>
    <button class="btn btn--secondary btn--sm bd-btn" type="button" data-bd-parry aria-label="Parry (L)">Parry L</button>
    <button class="btn btn--primary btn--sm bd-btn" type="button" data-bd-strike aria-label="Strike (J)">Strike J</button>
  </div>
  <p class="bd-status" data-bd-status aria-live="polite"></p>
  <p class="bd-hint"><span class="t-label">Keys</span> <kbd class="kbd">J</kbd> strike · <kbd class="kbd">K</kbd> block · <kbd class="kbd">L</kbd> parry · <kbd class="kbd">P</kbd> pause · <kbd class="kbd">N</kbd> new run</p>
  <div class="bd-overlay" data-bd-overlay></div>
</div>`;
}
