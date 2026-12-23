export default function view() {
  return `<div class="game g-bingo" data-game="bingo">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Called</span><output class="stat__v t-num" data-bg-calls aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-bg-best>–</span></div>
      <div class="stat"><span class="t-label">Left</span><span class="stat__v t-num" data-bg-left>75</span></div>
    </div>
    <div class="hud__act"><button class="btn btn--secondary btn--sm" type="button" data-bg-new>New card</button></div>
  </div>
  <div class="bg-callrow">
    <div class="bg-ball" data-bg-ball aria-live="polite"><span class="bg-ball__l" data-bg-letter>–</span><span class="bg-ball__n" data-bg-num>–</span></div>
    <div class="bg-callact">
      <button class="btn btn--primary" type="button" data-bg-call>Call next</button>
      <button class="btn btn--secondary" type="button" data-bg-auto aria-pressed="false">Auto: off</button>
    </div>
  </div>
  <div class="bg-card" data-bg-card role="grid" aria-label="Bingo card"></div>
  <p class="status" data-bg-status aria-live="polite"></p>
  <p class="bg-hint"><span class="t-label">Keys</span> <kbd class="kbd">Space</kbd> call next · click a called number on your card to daub it</p>
  <div class="bg-overlay" data-bg-overlay></div>
</div>`;
}
