export default function view() {
  return `<div class="game g-stock-trader" data-game="stock-trader">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Day</span><output class="stat__v t-num" data-day aria-live="off">1/30</output></div>
      <div class="stat"><span class="t-label">Value</span><output class="stat__v t-num" data-value aria-live="off">£1,000</output></div>
      <div class="stat"><span class="t-label">Profit</span><output class="stat__v t-num" data-profit aria-live="off">+£0</output></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>New game</button>
    </div>
  </div>
  <div class="st-news">
    <span class="t-label">News</span>
    <p class="st-news__txt" data-news></p>
  </div>
  <div class="st-head" aria-hidden="true"><span>Stock</span><span>Price</span><span>Change</span><span>Held</span><span></span><span></span></div>
  <div class="st-list" data-list></div>
  <div class="st-foot">
    <span class="st-cash">Cash <output class="t-num" data-cash>£1,000</output></span>
    <div class="st-foot__act">
      <button class="btn btn--ghost btn--sm" type="button" data-sellall>Sell all</button>
      <button class="btn btn--primary btn--sm" type="button" data-next>Next day</button>
    </div>
  </div>
  <div class="st-overlay" data-overlay></div>
  <p class="st-sr" data-status aria-live="polite"></p>
</div>`;
}
