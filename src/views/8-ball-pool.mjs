export default function view() {
  return `<div class="game g-pool" data-game="8-ball-pool">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Turn</span><span class="stat__v t-num" data-turn>You</span></div>
      <div class="stat"><span class="t-label">Group</span><span class="stat__v t-num" data-group>Open</span></div>
      <div class="stat"><span class="t-label">Wins</span><span class="stat__v t-num" data-wins>0</span></div>
    </div>
    <div class="hud__act">
      <div class="pool-seg" role="group" aria-label="Game mode">
        <button class="btn btn--secondary btn--sm" type="button" data-mode="ai" aria-pressed="true">vs AI</button>
        <button class="btn btn--secondary btn--sm" type="button" data-mode="2p" aria-pressed="false">2 players</button>
      </div>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New game</button>
    </div>
  </div>
  <div class="pool-stage">
    <canvas class="pool-canvas" width="1200" height="705" data-canvas tabindex="0" role="img" aria-label="8-ball pool table. Drag away from the cue ball to aim and set power, or use the arrow keys and Space."></canvas>
    <div class="pool-overlay" data-overlay></div>
  </div>
  <p class="status" data-status aria-live="polite"></p>
</div>`;
}
