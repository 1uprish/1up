export default function view() {
  return `<div class="game g-codenames" data-game="codenames">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Red left</span><output class="stat__v t-num" data-cn-red aria-live="off">9</output></div>
      <div class="stat"><span class="t-label">Blue left</span><span class="stat__v t-num" data-cn-blue>8</span></div>
      <div class="stat"><span class="t-label">Turn</span><span class="stat__v cn-turn" data-cn-turn>Red</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-cn-pass>Pass turn</button>
      <button class="btn btn--ghost btn--sm" type="button" data-cn-key aria-pressed="false">Show key</button>
      <button class="btn btn--secondary btn--sm" type="button" data-cn-new>New game</button>
    </div>
  </div>
  <div class="cn-stage">
    <div class="cn-board" data-cn-board role="grid" aria-label="Codenames board, 25 words"></div>
    <div class="cn-overlay" data-cn-overlay></div>
  </div>
  <p class="cn-status" data-cn-status aria-live="polite">Red team starts. Spymaster: show the key, give a clue, then hide it again.</p>
  <p class="cn-hint"><span class="t-label">Legend</span> ◆ red agent · ● blue agent · ■ bystander · ★ assassin</p>
</div>`;
}
