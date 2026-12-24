export default function view() {
  return `<div class="game g-flap" data-game="flap-run">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-fr-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-fr-best>0</span></div>
    </div>
    <div class="hud__act"><button class="btn btn--ghost btn--sm" type="button" data-fr-pause aria-label="Pause game">Pause</button><button class="btn btn--secondary btn--sm" type="button" data-fr-new>New game</button></div>
  </div>
  <div class="fr-wrap"><canvas class="fr-canvas" data-fr-canvas width="360" height="420" role="img" aria-label="Flap Run board"></canvas><div class="fr-overlay" data-fr-overlay></div></div>
  <p class="status" data-fr-status aria-live="polite"></p>
</div>`;
}
