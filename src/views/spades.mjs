// View fragment: the HTML that goes inside `.game__panel` on /games/spades/.
export default function view() {
  const seat = (key, name, no, tag) => `<div class="sp-seat sp-seat--${key}" data-sp-seat="${no}">
        <div class="sp-seat__head">
          <span class="sp-seat__row"><span class="sp-seat__name">${name}</span><span class="sp-seat__tag">${tag}</span></span>
          <span class="sp-seat__meta"><span class="sp-bubble" data-sp-bid-bubble="${no}" data-state="none"><span class="sp-bubble__k">Bid</span><b class="t-num" data-sp-bid="${no}">·</b></span><span class="sp-seat__tricks"><b class="t-num" data-sp-tricks="${no}">0</b> tricks</span></span>
        </div>
        <div class="sp-seat__backs" data-sp-backs="${no}" aria-hidden="true"></div>
      </div>`;
  return `<div class="game g-spades" data-game="spades">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Hand</span><span class="stat__v t-num" data-sp-handno>1</span></div>
      <div class="stat"><span class="t-label">Us</span><output class="stat__v t-num" data-sp-score="0" aria-live="off" title="Us: you and West">0</output></div>
      <div class="stat"><span class="t-label">Them</span><output class="stat__v t-num" data-sp-score="1" aria-live="off" title="Them: North and East">0</output></div>
      <div class="stat"><span class="t-label">Bags</span><span class="stat__v t-num" data-sp-bags title="Bags: us and them">0–0</span></div>
      <div class="stat sp-stat--wins"><span class="t-label">Won</span><span class="stat__v t-num" data-sp-wins title="Matches won / matches played">0/0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-sp-new data-sp-fk="new" title="Start a new match (N)">New match</button>
    </div>
  </div>
  <div class="sp-table" data-sp-table tabindex="-1" role="group" aria-label="Spades table">
    ${seat('n', 'North', 2, 'AI')}
    ${seat('w', 'West', 1, 'Partner')}
    ${seat('e', 'East', 3, 'AI')}
    <div class="sp-trick" data-sp-trick role="group" aria-label="Current trick"></div>
    <div class="sp-flags">
      <span class="sp-flag" data-sp-broken><i class="sp-flag__pip" aria-hidden="true">♠</i><span data-sp-broken-text>Spades intact</span></span>
      <span class="sp-flag" data-sp-bidflag>Contract –</span>
    </div>
    <p class="sp-msg" data-sp-msg role="status" aria-live="polite"></p>
    <div class="sp-you">
      <span class="sp-you__k">Your hand</span>
      <span class="sp-you__v" data-sp-you>Bid pending</span>
    </div>
    <div class="sp-hand" data-sp-hand role="group" aria-label="Your hand"></div>
    <div class="sp-bidbar is-off" data-sp-bidbar aria-hidden="true">
      <div class="sp-target" data-sp-targetrow role="group" aria-label="Match target">
        <span class="sp-target__k">Play to</span>
        <button class="sp-tbtn" type="button" data-sp-target="200" data-sp-fk="target-200" aria-pressed="false">200</button>
        <button class="sp-tbtn" type="button" data-sp-target="300" data-sp-fk="target-300" aria-pressed="false">300</button>
        <button class="sp-tbtn" type="button" data-sp-target="500" data-sp-fk="target-500" aria-pressed="true">500</button>
        <span class="sp-target__note" data-sp-target-note>First to 500 wins</span>
      </div>
      <div class="sp-bidrow" data-sp-bidrow role="group" aria-label="Your bid"></div>
    </div>
  </div>
  <div class="sp-overlay" data-sp-overlay></div>
</div>`;
}
