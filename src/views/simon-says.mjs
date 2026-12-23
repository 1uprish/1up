export default function view() {
  return `<div class="game g-simon" data-game="simon-says">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Level</span><output class="stat__v t-num" data-ss-level aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-ss-best>0</span></div>
      <div class="stat"><span class="t-label">Step</span><span class="stat__v t-num" data-ss-step>–</span></div>
    </div>
    <div class="hud__act"><button class="btn btn--primary btn--sm" type="button" data-ss-start>Start</button></div>
  </div>
  <div class="ss-wrap">
    <div class="ss-pads" data-ss-pads role="group" aria-label="Simon pads">
      <button class="ss-pad ss-p0" type="button" data-ss-pad="0" aria-label="Pad 1, diamond"><span class="ss-glyph">◆</span><span class="ss-num">1</span></button>
      <button class="ss-pad ss-p1" type="button" data-ss-pad="1" aria-label="Pad 2, circle"><span class="ss-glyph">●</span><span class="ss-num">2</span></button>
      <button class="ss-pad ss-p2" type="button" data-ss-pad="2" aria-label="Pad 3, triangle"><span class="ss-glyph">▲</span><span class="ss-num">3</span></button>
      <button class="ss-pad ss-p3" type="button" data-ss-pad="3" aria-label="Pad 4, square"><span class="ss-glyph">■</span><span class="ss-num">4</span></button>
    </div>
    <div class="ss-overlay" data-ss-overlay></div>
  </div>
  <p class="status" data-ss-status aria-live="polite"></p>
  <p class="ss-hint"><span class="t-label">Keys</span> <kbd class="kbd">1</kbd>–<kbd class="kbd">4</kbd> or arrow keys repeat a pad · <kbd class="kbd">Space</kbd> start</p>
</div>`;
}
