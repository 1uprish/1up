export default function view() {
  return `<div class="game g-jump-quest" data-game="jump-quest">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Level</span><output class="stat__v t-num" data-jq-level aria-live="off">1/12</output></div>
      <div class="stat"><span class="t-label">Coins</span><span class="stat__v t-num" data-jq-coins>0/0</span></div>
      <div class="stat"><span class="t-label">Unlocked</span><span class="stat__v t-num" data-jq-best>1/12</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-jq-pause>Pause</button>
      <button class="btn btn--secondary btn--sm" type="button" data-jq-restart>Restart level</button>
    </div>
  </div>
  <div class="jq-stage">
    <canvas class="jq-canvas" data-jq-canvas role="img" aria-label="Jump Quest level: ledges, coins, moving platforms, spikes, patrol enemies and a goal flag"></canvas>
  </div>
  <div class="jq-pad" role="group" aria-label="Movement controls">
    <button class="btn btn--secondary btn--sm jq-btn" type="button" data-jq-left aria-label="Move left">← Left</button>
    <button class="btn btn--secondary btn--sm jq-btn" type="button" data-jq-right aria-label="Move right">Right →</button>
    <button class="btn btn--primary btn--sm jq-btn jq-btn--jump" type="button" data-jq-jump aria-label="Jump, hold for a higher jump">Jump ↑</button>
  </div>
  <p class="jq-status" data-jq-status aria-live="polite"></p>
  <p class="jq-hint"><span class="t-label">Keys</span> <kbd class="kbd">←</kbd> <kbd class="kbd">→</kbd> or A D move · <kbd class="kbd">Space</kbd> jump, hold for height · <kbd class="kbd">R</kbd> restart level · <kbd class="kbd">P</kbd> pause</p>
  <div class="jq-overlay" data-jq-overlay></div>
</div>`;
}
