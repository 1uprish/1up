// View fragment: the HTML that goes inside `.game__panel` on /games/maze-escape/.
const arrow = (d) => {
  const paths = {
    up: 'M12 19V5M5 12l7-7 7 7',
    right: 'M5 12h14M12 5l7 7-7 7',
    down: 'M12 5v14M5 12l7 7 7-7',
    left: 'M19 12H5M12 5l-7 7 7 7',
  };
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[d]}"/></svg>`;
};

export default function view() {
  return `<div class="g-maze-escape game" data-game="maze-escape">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Moves</span><span class="stat__v t-num" data-moves>0</span></div>
      <div class="stat"><span class="t-label">Time</span><span class="stat__v t-num" data-time>0:00</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-hint>Hint</button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New maze</button>
    </div>
  </div>
  <div class="mz-bar">
    <div class="mz-sizes" role="group" aria-label="Maze size">
      <button class="mz-chip" type="button" data-size="0" aria-pressed="true" aria-label="Small maze, 9 by 9">9×9</button>
      <button class="mz-chip" type="button" data-size="1" aria-pressed="false" aria-label="Medium maze, 13 by 13">13×13</button>
      <button class="mz-chip" type="button" data-size="2" aria-pressed="false" aria-label="Large maze, 17 by 17">17×17</button>
    </div>
    <form class="mz-seed" data-seed-form novalidate>
      <label class="sr-only" for="mz-seed-in">Seed</label>
      <input class="mz-seed__in" id="mz-seed-in" data-seed-in type="text" inputmode="numeric" maxlength="6" autocomplete="off" spellcheck="false" placeholder="Seed">
      <button class="mz-chip" type="submit" aria-label="Load this seed">Load</button>
    </form>
    <button class="mz-chip mz-fog" type="button" data-fog aria-pressed="false">Fog</button>
  </div>
  <div class="mz-main">
    <div class="mz-stage" data-stage>
      <canvas class="mz-canvas" data-canvas role="img" tabindex="0" aria-label="Maze. Use the arrow keys, W A S D, swipe, or the arrow pad to move."></canvas>
    </div>
    <div class="mz-pad" role="group" aria-label="Move">
      <button class="mz-key" type="button" data-dir="up" aria-label="Move up">${arrow('up')}</button>
      <button class="mz-key" type="button" data-dir="left" aria-label="Move left">${arrow('left')}</button>
      <button class="mz-key" type="button" data-dir="down" aria-label="Move down">${arrow('down')}</button>
      <button class="mz-key" type="button" data-dir="right" aria-label="Move right">${arrow('right')}</button>
    </div>
  </div>
  <p class="mz-msg" data-msg>Grab the key, then reach the door in the bottom right corner.</p>
  <p class="sr-only" data-status aria-live="polite"></p>
  <div class="mz-overlay" data-overlay></div>
</div>`;
}
