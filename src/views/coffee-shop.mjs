export default function view() {
  return `<div class="game g-coffee-shop" data-game="coffee-shop">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Day</span><output class="stat__v t-num" data-day aria-live="off">1/7</output></div>
      <div class="stat"><span class="t-label">Profit</span><output class="stat__v t-num" data-profit aria-live="off">£0</output></div>
      <div class="stat"><span class="t-label">Time</span><span class="stat__v t-num" data-time>Ready</span></div>
      <div class="stat"><span class="t-label">Streak</span><span class="stat__v t-num" data-streak>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-new>New week</button>
    </div>
  </div>
  <div class="cs-goal">
    <div class="cs-meter" data-meter-wrap role="img" aria-label="Week goal progress"><i data-meter></i></div>
    <p class="cs-goal__txt" data-goal></p>
  </div>
  <div class="cs-stage" data-stage>
    <div class="cs-prep" data-prep>
      <div class="cs-prep__tx">
        <span class="t-label" data-prep-k>Day 1 of 7</span>
        <span class="cs-prep__sub" data-prep-s>Buy upgrades, then open the shop.</span>
      </div>
      <button class="btn btn--primary" type="button" data-open>Open day 1</button>
    </div>
    <div class="cs-queue" data-queue aria-label="Customer queue"></div>
    <div class="cs-recs" data-recs role="group" aria-label="Recipes"></div>
    <div class="cs-ups" data-ups role="group" aria-label="Upgrades"></div>
  </div>
  <div class="cs-overlay" data-overlay></div>
  <p class="cs-sr" data-status aria-live="polite"></p>
</div>`;
}
