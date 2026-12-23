export default function view() {
  return `<div class="game g-jigsaw" data-game="jigsaw">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Moves</span><output class="stat__v t-num" data-jg-moves aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-jg-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-jg-best>–</span></div>
    </div>
    <div class="hud__act">
      <div class="jg-seg" role="group" aria-label="Grid size">
        <button class="jg-seg__b" type="button" data-jg-size="3" aria-pressed="false">3×3</button>
        <button class="jg-seg__b is-on" type="button" data-jg-size="4" aria-pressed="true">4×4</button>
        <button class="jg-seg__b" type="button" data-jg-size="5" aria-pressed="false">5×5</button>
      </div>
      <button class="btn btn--secondary btn--sm" type="button" data-jg-new>New</button>
    </div>
  </div>
  <div class="jg-wrap">
    <div class="jg-board" data-jg-board role="grid" aria-label="Jigsaw board"></div>
    <div class="jg-preview" data-jg-preview hidden><canvas data-jg-full width="240" height="240"></canvas><span class="t-label">Finished picture</span></div>
    <div class="jg-overlay" data-jg-overlay></div>
  </div>
  <div class="jg-foot"><button class="btn btn--ghost btn--sm" type="button" data-jg-hold>Hold to preview</button><span class="t-label" data-jg-progress>0/16 in place</span></div>
  <p class="status" data-jg-status aria-live="polite"></p>
</div>`;
}
