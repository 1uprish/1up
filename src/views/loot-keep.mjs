export default function view() {
  return `<div class="game g-loot-keep" data-game="loot-keep">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Run gold</span><output class="stat__v t-num" data-lk-gold aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best banked</span><span class="stat__v t-num" data-lk-best>0</span></div>
      <div class="stat"><span class="t-label">Floor</span><span class="stat__v t-num" data-lk-floor>1</span></div>
      <div class="stat"><span class="t-label">Lives</span><span class="stat__v lk-lives" data-lk-lives>♥♥♥</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--primary btn--sm" type="button" data-lk-bank disabled>Bank</button>
      <button class="btn btn--secondary btn--sm" type="button" data-lk-new>New run</button>
    </div>
  </div>
  <div class="lk-stage">
    <p class="lk-prompt t-label" data-lk-prompt>Floor 1 · pick a door</p>
    <div class="lk-doors" data-lk-doors role="group" aria-label="Doors"></div>
    <div class="lk-overlay" data-lk-overlay></div>
  </div>
  <p class="status" data-lk-status aria-live="polite"></p>
</div>`;
}
