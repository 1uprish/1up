// View fragment: the HTML that goes inside `.game__panel` on /games/laser-vault/.
export default function view() {
  return `<div class="g-laser-vault game" data-game="laser-vault">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Vault</span><span class="stat__v t-num" data-level>1/40</span></div>
      <div class="stat"><span class="t-label">Rotations</span><span class="stat__v t-num" data-moves>0</span></div>
      <div class="stat"><span class="t-label">Fewest</span><span class="stat__v t-num" data-best>–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-reset>Reset</button>
    </div>
  </div>
  <div class="lv-bar">
    <label class="sr-only" for="lv-pick">Vault</label>
    <select class="lv-sel" id="lv-pick" data-pick></select>
    <span class="lv-count" data-count>0/40 open</span>
  </div>
  <div class="lv-board" data-board>
    <svg class="lv-lines" data-lines aria-hidden="true" focusable="false"></svg>
    <svg class="lv-beam" data-beam aria-hidden="true" focusable="false"></svg>
    <div class="lv-grid" data-grid role="group" aria-label="Mirrors in this vault"></div>
  </div>
  <p class="lv-msg" data-msg>Rotate the mirrors so the laser reaches the crystal.</p>
  <p class="sr-only" data-status aria-live="polite"></p>
  <div class="lv-overlay" data-overlay></div>
</div>`;
}
