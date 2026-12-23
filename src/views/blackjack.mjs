// View fragment: the HTML that goes inside `.game__panel` on /games/blackjack/.
export default function view() {
  const chip = (v) => `<button class="bj-chip" type="button" data-chip="${v}" aria-label="Add ${v} credits to bet">${v}</button>`;
  return `<div class="g-blackjack game" data-game="blackjack" data-phase="bet">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Bankroll</span><output class="stat__v t-num" data-bankroll aria-live="off">1,000</output></div>
      <div class="stat"><span class="t-label">Bet</span><output class="stat__v t-num" data-bet aria-live="off">25</output></div>
      <div class="stat"><span class="t-label">Hands</span><span class="stat__v t-num" data-played>0</span></div>
      <div class="stat"><span class="t-label">Won</span><span class="stat__v t-num" data-won>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-reset>Reset</button>
    </div>
  </div>
  <div class="bj-table" data-table role="group" aria-label="Blackjack table">
    <div class="bj-dealer">
      <div class="bj-head">
        <span class="t-label">Dealer</span>
        <span class="bj-total is-empty" data-dealer-total aria-hidden="true">–</span>
        <span class="bj-shoe" data-shoe>Shoe · 312</span>
      </div>
      <div class="bj-cards" data-dealer-cards role="group" aria-label="Dealer hand, empty"><div class="bj-card bj-card--ghost" aria-hidden="true"></div><div class="bj-card bj-card--ghost" aria-hidden="true"></div></div>
    </div>
    <div class="bj-rule" aria-hidden="true"></div>
    <div class="bj-player">
      <div class="bj-hands" data-hands>
        <div class="bj-hand bj-hand--empty">
          <div class="bj-hand__top"><div class="bj-cards"><div class="bj-card bj-card--ghost" aria-hidden="true"></div><div class="bj-card bj-card--ghost" aria-hidden="true"></div></div></div>
          <div class="bj-hand__meta"><span class="bj-bet">Bet 25</span></div>
        </div>
      </div>
    </div>
    <p class="bj-msg" data-msg role="status" aria-live="polite">Place your bet, then deal.</p>
  </div>
  <div class="bj-bar">
    <div class="bj-bets" data-bets>
      ${chip(10)}${chip(25)}${chip(50)}${chip(100)}
      <button class="btn btn--ghost btn--sm bj-clear" type="button" data-clear>Clear</button>
    </div>
    <div class="bj-actions" data-actions hidden>
      <button class="btn btn--primary bj-act" type="button" data-act="hit" aria-keyshortcuts="H">Hit</button>
      <button class="btn btn--secondary bj-act" type="button" data-act="stand" aria-keyshortcuts="S">Stand</button>
      <button class="btn btn--secondary bj-act" type="button" data-act="double" aria-keyshortcuts="D" title="Double your bet, take one card, then stand. Allowed on any first two cards, including after a split.">Double</button>
      <button class="btn btn--secondary bj-act" type="button" data-act="split" aria-keyshortcuts="P" title="Split an equal-value pair into two hands. One split only; split aces get one card each.">Split</button>
    </div>
    <button class="btn btn--primary bj-deal" type="button" data-deal>Deal</button>
  </div>
  <p class="bj-hint"><span class="t-label">Keys</span> <span class="bj-k"><kbd class="kbd">H</kbd> hit</span> <span class="bj-k"><kbd class="kbd">S</kbd> stand</span> <span class="bj-k"><kbd class="kbd">D</kbd> double</span> <span class="bj-k"><kbd class="kbd">P</kbd> split</span> <span class="bj-k"><kbd class="kbd">Enter</kbd> deal</span> <span class="bj-hint__note">Play money only. Six decks, dealer stands on all 17s, blackjack pays 3:2, no insurance or surrender.</span></p>
  <div class="bj-overlay" data-overlay></div>
</div>`;
}
