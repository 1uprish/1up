// View fragment: the HTML that goes inside `.game__panel` on /games/tower-defense/.
const ICO = [
  '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.6 13.2 12.8H2.8Z" fill="currentColor"/></svg>',
  '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.2" y="3.2" width="9.6" height="9.6" rx="1.4" fill="currentColor"/></svg>',
  '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M8 2.2v11.6M2.8 5.2l10.4 5.6M13.2 5.2 2.8 10.8"/></svg>',
];
const TOWERS = [
  { key: 'dart', name: 'Dart', cost: 40, note: 'fast single target' },
  { key: 'cannon', name: 'Cannon', cost: 70, note: 'slow splash damage' },
  { key: 'frost', name: 'Frost', cost: 50, note: 'slows enemies' },
];

export default function view() {
  const picks = TOWERS.map((t, i) =>
    `<button class="td-tower td-tower--${t.key}" type="button" data-td-pick="${i}" aria-pressed="false" aria-label="${t.name} tower, ${t.cost} coins, ${t.note}"><span class="td-tower__ico" aria-hidden="true">${ICO[i]}</span><span class="td-tower__name">${t.name}</span><span class="td-tower__cost t-num" data-td-cost="${i}">${t.cost}</span></button>`
  ).join('');

  return `<div class="game g-tower-defense" data-game="tower-defense">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Wave</span><output class="stat__v t-num" data-td-wave aria-live="off">1/12</output></div>
      <div class="stat"><span class="t-label">Coins</span><output class="stat__v t-num" data-td-coins aria-live="off">140</output></div>
      <div class="stat"><span class="t-label">Lives</span><output class="stat__v t-num" data-td-lives aria-live="off">20</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-td-best>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-td-pause aria-pressed="false">Pause</button>
      <button class="btn btn--ghost btn--sm" type="button" data-td-speed aria-pressed="false" aria-label="Double game speed" title="Game speed">1×</button>
      <button class="btn btn--secondary btn--sm" type="button" data-td-new>New game</button>
    </div>
  </div>
  <div class="td-stage">
    <canvas class="td-canvas" data-td-canvas width="480" height="320" tabindex="0" role="img" aria-label="Tower Defense map: one winding road crosses a 12 by 8 grid from left to right. Build towers on the grass squares beside it. Use the tower buttons or keys 1 to 3, then tap a square or aim with the arrow keys and press Enter."></canvas>
  </div>
  <div class="td-picks" role="group" aria-label="Tower types">${picks}</div>
  <div class="td-info">
    <p class="td-info__txt" data-td-info>Pick a tower, then tap a square.</p>
    <div class="td-info__act">
      <button class="btn btn--primary btn--sm" type="button" data-td-start>Start wave</button>
      <button class="btn btn--secondary btn--sm" type="button" data-td-up hidden>Upgrade</button>
      <button class="btn btn--ghost btn--sm" type="button" data-td-sell hidden>Sell</button>
    </div>
  </div>
  <p class="td-status" data-td-status aria-live="polite"></p>
  <div class="td-overlay" data-td-overlay></div>
</div>`;
}
