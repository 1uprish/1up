export default function view() {
  return `<div class="game g-lemonade-stand" data-game="lemonade-stand">
  <svg class="ls-defs" width="0" height="0" aria-hidden="true" focusable="false">
    <symbol id="ls-ic-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7"/></symbol>
    <symbol id="ls-ic-hot" viewBox="0 0 24 24"><circle cx="12" cy="9" r="3.5"/><path d="M12 1.5v2M3.9 4.6l1.5 1.4M20.1 4.6l-1.5 1.4M1.5 10.5h2M20.5 10.5h2M8.5 18.5c0-1.4 1-1.9 1-3.2M12.5 19.5c0-1.4 1-1.9 1-3.2M16.5 18.5c0-1.4 1-1.9 1-3.2"/></symbol>
    <symbol id="ls-ic-cloud" viewBox="0 0 24 24"><path d="M7 18h10.5a4 4 0 0 0 .5-7.96A6 6 0 0 0 6.2 11.6 3.5 3.5 0 0 0 7 18Z"/></symbol>
    <symbol id="ls-ic-rain" viewBox="0 0 24 24"><path d="M7 14.5h10.5a4 4 0 0 0 .5-7.96A6 6 0 0 0 6.2 8.1 3.5 3.5 0 0 0 7 14.5Z"/><path d="M8.5 17.5 7.5 20.5M12.5 17.5l-1 3M16.5 17.5l-1 3"/></symbol>
  </svg>
  <div class="hud ls-hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Day</span><output class="stat__v t-num" data-ls-day aria-live="off">1/14</output></div>
      <div class="stat"><span class="t-label">Cash</span><output class="stat__v t-num" data-ls-cash aria-live="off">$20.00</output></div>
      <div class="stat"><span class="t-label">Profit</span><output class="stat__v t-num" data-ls-profit aria-live="off">$0.00</output></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-ls-new>New campaign</button>
    </div>
  </div>
  <div class="ls-goal">
    <div class="ls-goal__row"><span class="t-label">Campaign target</span><span class="ls-goal__v t-num" data-ls-goalv>$0.00 of $350</span></div>
    <div class="ls-goal__bar" aria-hidden="true"><i data-ls-bar></i></div>
  </div>
  <div class="ls-weather">
    <svg class="ls-weather__ico" viewBox="0 0 24 24" aria-hidden="true"><use href="#ls-ic-sun" data-ls-wicon /></svg>
    <div class="ls-weather__body">
      <div class="ls-weather__top"><strong class="ls-weather__now" data-ls-wnow>Sunny, 29°C</strong><span class="ls-weather__tom" data-ls-wtom>Tomorrow: Warm, 24°C</span></div>
      <p class="ls-weather__want" data-ls-want>Regulars want 2 lemons, 2 tsp sugar, 2 ice cubes per cup.</p>
      <p class="ls-weather__note" data-ls-note hidden></p>
    </div>
  </div>
  <div class="ls-prep" data-ls-prep>
    <div class="ls-cards">
      <section class="ls-card" aria-label="Price and recipe">
        <div class="ls-row">
          <span class="ls-row__lab">Price per cup</span>
          <div class="ls-step">
            <button class="ls-step__b" type="button" data-ls-step="price" data-dir="-1" aria-label="Lower price by 25 cents" disabled>−</button>
            <output class="ls-row__v" data-ls-price aria-live="off">$1.50</output>
            <button class="ls-step__b" type="button" data-ls-step="price" data-dir="1" aria-label="Raise price by 25 cents">+</button>
          </div>
        </div>
        <div class="ls-row">
          <span class="ls-row__lab">Lemons per cup</span>
          <div class="ls-step">
            <button class="ls-step__b" type="button" data-ls-step="l" data-dir="-1" aria-label="Use one fewer lemon per cup">−</button>
            <output class="ls-row__v" data-ls-rec="l" aria-live="off">2</output>
            <button class="ls-step__b" type="button" data-ls-step="l" data-dir="1" aria-label="Use one more lemon per cup">+</button>
          </div>
        </div>
        <div class="ls-row">
          <span class="ls-row__lab">Sugar per cup</span>
          <div class="ls-step">
            <button class="ls-step__b" type="button" data-ls-step="s" data-dir="-1" aria-label="Use one fewer tsp of sugar per cup">−</button>
            <output class="ls-row__v" data-ls-rec="s" aria-live="off">2</output>
            <button class="ls-step__b" type="button" data-ls-step="s" data-dir="1" aria-label="Use one more tsp of sugar per cup">+</button>
          </div>
        </div>
        <div class="ls-row">
          <span class="ls-row__lab">Ice per cup</span>
          <div class="ls-step">
            <button class="ls-step__b" type="button" data-ls-step="i" data-dir="-1" aria-label="Use one fewer ice cube per cup">−</button>
            <output class="ls-row__v" data-ls-rec="i" aria-live="off">2</output>
            <button class="ls-step__b" type="button" data-ls-step="i" data-dir="1" aria-label="Use one more ice cube per cup">+</button>
          </div>
        </div>
        <p class="ls-margin"><span>Cost <b data-ls-cost>$0.70</b> a cup</span><span>Margin <b data-ls-margin>$0.80</b> a cup</span></p>
      </section>
      <section class="ls-card ls-card--stock" aria-label="Supplies and upgrades">
        <div class="ls-stock" data-ls-stock></div>
        <div class="ls-ups" data-ls-ups></div>
      </section>
    </div>
    <button class="btn btn--primary ls-open" type="button" data-ls-open aria-label="Open for business"><span>Open for business</span><span class="ls-open__sub" data-ls-forecast>21 expected</span></button>
  </div>
  <div class="ls-summary" data-ls-summary hidden>
    <div class="ls-summary__head">
      <div>
        <p class="t-label" data-ls-skicker>Day 1 results</p>
        <h3 class="ls-summary__title" data-ls-stitle>Sunny, 29°C</h3>
      </div>
      <div class="ls-summary__net"><span class="t-label">Day profit</span><strong class="t-num" data-ls-snet>+$0.00</strong></div>
    </div>
    <dl class="ls-stats">
      <div><dt>Customers</dt><dd data-ls-scust>0</dd></div>
      <div><dt>Cups sold</dt><dd data-ls-ssold>0</dd></div>
      <div><dt>Walked away</dt><dd data-ls-smiss>0</dd></div>
      <div><dt>Revenue</dt><dd data-ls-srev>$0.00</dd></div>
      <div><dt>Supplies</dt><dd data-ls-scogs>$0.00</dd></div>
      <div><dt>Price</dt><dd data-ls-sprice>$0.00</dd></div>
    </dl>
    <ul class="ls-notes" data-ls-snotes aria-label="Customer feedback"></ul>
    <p class="ls-summary__run" data-ls-srun>Campaign profit $0.00 of $350</p>
    <button class="btn btn--primary ls-next" type="button" data-ls-next>Next day</button>
  </div>
  <p class="ls-status" data-status aria-live="polite"></p>
  <div class="ls-overlay" data-overlay></div>
</div>`;
}
