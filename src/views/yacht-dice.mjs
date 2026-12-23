export default function view() {
  return `<div class="game g-yacht" data-game="yacht-dice">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Total</span><output class="stat__v t-num" data-yd-total aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-yd-best>0</span></div>
      <div class="stat"><span class="t-label">Rolls left</span><span class="stat__v t-num" data-yd-rolls>3</span></div>
      <div class="stat"><span class="t-label">Turn</span><span class="stat__v t-num" data-yd-turn>1/13</span></div>
    </div>
    <div class="hud__act"><button class="btn btn--secondary btn--sm" type="button" data-yd-new>New game</button></div>
  </div>
  <div class="yd-table">
    <div class="yd-dice" data-yd-dice role="group" aria-label="Dice"></div>
    <div class="yd-rollrow">
      <button class="btn btn--primary" type="button" data-yd-roll>Roll</button>
      <span class="t-small yd-msg" data-yd-msg role="status" aria-live="polite">Roll the dice to begin.</span>
    </div>
    <div class="yd-cards">
      <div class="yd-col"><h2 class="t-label">Upper</h2><div data-yd-upper></div><p class="yd-bonus t-small" data-yd-bonus>Upper bonus: 0 / 63</p></div>
      <div class="yd-col"><h2 class="t-label">Lower</h2><div data-yd-lower></div></div>
    </div>
  </div>
  <div class="yd-overlay" data-yd-overlay></div>
</div>`;
}
