// View fragment: the HTML that goes inside `.game__panel` on /games/hearts/.
export default function view() {
  const seat = (key, name, no, tag) => `<div class="hrt-seat hrt-seat--${key}" data-seat="${no}">
        <div class="hrt-seat__head">
          <span class="hrt-seat__name">${name}</span>${tag ? `<span class="hrt-seat__tag">${tag}</span>` : ''}
          <span class="hrt-seat__meta"><span class="hrt-seat__score"><b class="t-num" data-seat-score="${no}">0</b> pts</span><span class="hrt-seat__count"><b class="t-num" data-count="${no}">13</b> cards</span></span>
        </div>
        <div class="hrt-seat__backs" data-backs="${no}" aria-hidden="true"></div>
      </div>`;
  return `<div class="g-hearts game" data-game="hearts">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Hand</span><span class="stat__v t-num" data-hand>1</span></div>
      <div class="stat"><span class="t-label">You</span><output class="stat__v t-num" data-score="0" aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">West</span><output class="stat__v t-num" data-score="1" aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">North</span><output class="stat__v t-num" data-score="2" aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">East</span><output class="stat__v t-num" data-score="3" aria-live="off">0</output></div>
      <div class="stat hrt-stat--wins"><span class="t-label">Won</span><span class="stat__v t-num" data-wins title="Games won / games played">0/0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>New game</button>
    </div>
  </div>
  <div class="hrt-table" data-table tabindex="-1" role="group" aria-label="Hearts table">
    ${seat('n', 'North', 2, 'AI')}
    ${seat('w', 'West', 1, 'AI')}
    ${seat('e', 'East', 3, 'AI')}
    <div class="hrt-trick" data-trick role="group" aria-label="Current trick"></div>
    <div class="hrt-flags">
      <span class="hrt-flag" data-broken><i class="hrt-flag__pip" aria-hidden="true">♥</i><span data-broken-text>Hearts intact</span></span>
      <span class="hrt-flag" data-passflag>Pass left</span>
    </div>
    <p class="hrt-msg" data-msg role="status" aria-live="polite"></p>
    <div class="hrt-hand" data-hand-cards role="group" aria-label="Your hand"></div>
    <div class="hrt-bar is-off" data-bar aria-hidden="true">
      <span class="hrt-bar__count" data-selcount>0 of 3 selected</span>
      <button class="btn btn--primary hrt-pass" type="button" data-pass data-fk="pass" disabled>Pass 3 cards</button>
    </div>
  </div>
  <div class="hrt-overlay" data-overlay></div>
</div>`;
}
