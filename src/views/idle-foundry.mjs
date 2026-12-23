export default function view() {
  return `<div class="game g-idle-foundry" data-game="idle-foundry">
  <div class="hud if-hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Bars</span><output class="stat__v t-num" data-if-bars aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Per sec</span><span class="stat__v t-num" data-if-rate>0.0</span></div>
      <div class="stat"><span class="t-label">Ingots</span><span class="stat__v t-num" data-if-ingots>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-if-rebuild disabled>Rebuild</button>
    </div>
  </div>
  <div class="if-flow" data-if-flow>
    <div class="if-flow__cell"><span class="t-label">Ore stock</span><span class="if-flow__v" data-if-stock>0</span></div>
    <div class="if-flow__cell"><span class="t-label">Mining</span><span class="if-flow__v" data-if-mining>0.0/s</span></div>
    <div class="if-flow__cell"><span class="t-label">Smelting</span><span class="if-flow__v" data-if-smelting>0.0/s</span></div>
    <div class="if-flow__cell"><span class="t-label">Bottleneck</span><span class="if-flow__v" data-if-neck>Idle</span></div>
    <div class="if-meter" aria-hidden="true"><i data-if-meter></i></div>
  </div>
  <div class="if-actions">
    <button class="btn btn--primary if-mine" type="button" data-if-mine aria-label="Mine ore, plus 1 ore per click"><span>Mine ore</span><span class="if-mine__n" data-if-click>+1 ore</span></button>
    <button class="btn btn--secondary if-smelt" type="button" data-if-smelt disabled aria-label="Smelt all ore, need 2 ore for 1 bar"><span>Smelt all</span><span class="if-smelt__n" data-if-smeltn>2 ore = 1 bar</span></button>
  </div>
  <div class="if-tabs" role="tablist" aria-label="Buildings and upgrades">
    <button class="if-tab" type="button" role="tab" id="if-tab-buildings" aria-selected="true" aria-controls="if-panel-buildings" data-if-tab="buildings">Buildings</button>
    <button class="if-tab" type="button" role="tab" id="if-tab-upgrades" aria-selected="false" aria-controls="if-panel-upgrades" data-if-tab="upgrades" tabindex="-1">Upgrades</button>
  </div>
  <div class="if-table" role="tabpanel" id="if-panel-buildings" aria-labelledby="if-tab-buildings" data-if-panel="buildings">
    <div class="if-head" aria-hidden="true"><span>Building</span><span>Effect</span><span class="if-right">Owned</span><span class="if-right">Cost</span></div>
    <div class="if-list" data-if-list="buildings"></div>
  </div>
  <div class="if-table" role="tabpanel" id="if-panel-upgrades" aria-labelledby="if-tab-upgrades" data-if-panel="upgrades" hidden>
    <div class="if-head" aria-hidden="true"><span>Upgrade</span><span>Effect</span><span class="if-right">Level</span><span class="if-right">Cost</span></div>
    <div class="if-list" data-if-list="upgrades"></div>
  </div>
  <p class="if-hint"><span><kbd class="kbd">M</kbd> mine <kbd class="kbd">S</kbd> smelt <kbd class="kbd">1</kbd>–<kbd class="kbd">6</kbd> buy</span><span class="if-hint__note">Progress saves in this browser.</span></p>
  <p class="if-status" data-status aria-live="polite"></p>
  <div class="if-overlay" data-overlay></div>
</div>`;
}
