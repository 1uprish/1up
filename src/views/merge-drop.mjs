// View fragment: the HTML that goes inside `.game__panel` on /games/merge-drop/.
export default function view() {
  return `<div class="game g-merge-drop" data-game="merge-drop">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>0</span></div>
      <div class="stat"><span class="t-label">Next</span><canvas class="mdrop-next" data-next width="34" height="34" aria-hidden="true"></canvas></div>
      <div class="stat md-time-stat"><span class="t-label">Time</span><span class="md-time-row"><span class="stat__v t-num" data-md-overflow aria-label="Overflow time remaining">2.0s</span><span class="md-time-track" aria-hidden="true"><i data-md-overflow-fill></i></span></span></div>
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
</div>`;
}
