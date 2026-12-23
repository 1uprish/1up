// View fragment for Beat Maker. The 16-step grid is built by assets/js/games/beat-maker.js.
export default function view() {
  return `<div class="game g-beat-maker" data-game="beat-maker">
  <div class="hud bm-hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">BPM</span><output class="stat__v t-num" data-bm-bpm-hud aria-live="off">100</output></div>
      <div class="stat"><span class="t-label">Step</span><output class="stat__v t-num" data-bm-step aria-live="off">–</output></div>
      <div class="stat"><span class="t-label">Steps on</span><output class="stat__v t-num" data-bm-count aria-live="off">0</output></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--primary btn--sm" type="button" data-bm-play>Play</button>
      <button class="btn btn--secondary btn--sm" type="button" data-bm-clear>Clear</button>
    </div>
  </div>
  <div class="bm-bar">
    <span class="t-label bm-bar__lab">Pattern</span>
    <div class="bm-slots" role="group" aria-label="Pattern slots">
      <button class="bm-slot" type="button" data-bm-slot="0" aria-pressed="true"><span class="bm-slot__n">A</span><span class="bm-slot__c" data-bm-slotc="0">0</span></button>
      <button class="bm-slot" type="button" data-bm-slot="1" aria-pressed="false"><span class="bm-slot__n">B</span><span class="bm-slot__c" data-bm-slotc="1">0</span></button>
      <button class="bm-slot" type="button" data-bm-slot="2" aria-pressed="false"><span class="bm-slot__n">C</span><span class="bm-slot__c" data-bm-slotc="2">0</span></button>
    </div>
    <button class="btn btn--ghost btn--sm bm-preset" type="button" data-bm-preset>Starter beat</button>
  </div>
  <div class="bm-tempo">
    <label class="t-label" for="bm-bpm-range">Tempo</label>
    <button class="bm-tbtn" type="button" data-bm-minus aria-label="Slower, 5 BPM less">−</button>
    <input class="bm-range" id="bm-bpm-range" data-bm-range type="range" min="60" max="180" step="1" value="100">
    <button class="bm-tbtn" type="button" data-bm-plus aria-label="Faster, 5 BPM more">+</button>
    <output class="bm-bpm t-num" data-bm-bpm for="bm-bpm-range">100</output>
  </div>
  <div class="bm-grid" data-bm-grid data-layout="wide" role="group" aria-label="Step grid. Four tracks by sixteen steps."></div>
  <p class="status bm-status" data-bm-status aria-live="polite"></p>
  <p class="bm-hint"><span class="t-label">Keys</span> <kbd class="kbd">Space</kbd> or <kbd class="kbd">P</kbd> play or stop · tap cells to toggle · tap a track to preview</p>
</div>`;
}
