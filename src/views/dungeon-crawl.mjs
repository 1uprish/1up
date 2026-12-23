export default function view() {
  return `<div class="game g-dungeon-crawl" data-game="dungeon-crawl">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Depth</span><span class="stat__v t-num" data-dc-depth>1/10</span></div>
      <div class="stat"><span class="t-label">HP</span><span class="stat__v t-num dc-hp" data-dc-hp aria-label="Health">14/14</span></div>
      <div class="stat"><span class="t-label">Potions</span><span class="stat__v t-num" data-dc-potions>0</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-dc-best aria-label="Best depth">0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-dc-new>New run</button>
    </div>
  </div>
  <div class="dc-wrap">
    <canvas class="dc-canvas" width="480" height="320" data-dc-canvas role="img" aria-label="Dungeon floor map"></canvas>
  </div>
  <div class="dc-pad">
    <button class="btn btn--secondary dc-side" type="button" data-dc-move="wait" aria-label="Wait one turn">Wait</button>
    <div class="dc-dpad" role="group" aria-label="Move">
      <button class="dc-key" type="button" data-dc-move="up" aria-label="Move up">↑</button>
      <button class="dc-key" type="button" data-dc-move="left" aria-label="Move left">←</button>
      <button class="dc-key" type="button" data-dc-move="down" aria-label="Move down">↓</button>
      <button class="dc-key" type="button" data-dc-move="right" aria-label="Move right">→</button>
    </div>
    <button class="btn btn--secondary dc-side dc-potion" type="button" data-dc-potion aria-label="Drink potion">Potion <span class="t-num" data-dc-potion-n>0</span></button>
  </div>
  <p class="dc-hint t-small">Seed <span class="t-num" data-dc-seed>000000</span> · Arrows or WASD move · Q drinks · Space waits</p>
  <p class="sr-only" data-dc-status aria-live="polite"></p>
  <div class="dc-overlay" data-dc-overlay></div>
</div>`;
}
