// View fragment: the HTML that goes inside `.game__panel` on /games/merge-drop/.
export default function view() {
  return `<div class="game g-merge-drop" data-game="merge-drop">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>0</span></div>
      <div class="stat"><span class="t-label">Next</span><canvas class="mdrop-next" data-next width="34" height="34" aria-hidden="true"></canvas></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>New game</button>
    </div>
  </div>
  <div class="mdrop-stage">
    <canvas class="mdrop-canvas" data-canvas tabindex="0" role="img" aria-label="Merge Drop box: 360 by 480 units with a danger line near the top. Aim with the pointer or arrow keys, then press Space or tap to drop a token."></canvas>
    <div class="mdrop-overlay" data-overlay></div>
  </div>
  <p class="mdrop-sr" data-status aria-live="polite"></p>
  <p class="mdrop-hint"><span class="mdrop-hint__k">Play</span> <span class="mdrop-hint__long">Drag or move to aim, then click, tap or press <kbd class="kbd">Space</kbd> to drop. Match equal tokens to merge them; keep the pile under the dashed line.</span><span class="mdrop-hint__short">Drag to aim, release or tap to drop. Match equal tokens to merge.</span></p>
</div>`;
}
