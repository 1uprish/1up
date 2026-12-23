// View fragment: the HTML that goes inside `.game__panel` on /games/video-poker/.
const ROWS = [
  ['royal', 'Royal Flush', 250],
  ['sf', 'Straight Flush', 50],
  ['quads', 'Four of a Kind', 25],
  ['full', 'Full House', 9],
  ['flush', 'Flush', 6],
  ['straight', 'Straight', 4],
  ['trips', 'Three of a Kind', 3],
  ['twopair', 'Two Pair', 2],
  ['highpair', 'Jacks or Better', 1],
];
const COLUMNS = [1, 2, 3, 4, 5];

export default function view() {
  const cell = (key, per, bet) => {
    // Royal pays 800 per credit only on the 5-credit max bet; 250 per credit below that.
    const unit = key === 'royal' ? (bet === 5 ? 800 : 250) : per;
    return `<td data-col="${bet}">${(unit * bet).toLocaleString('en-US')}</td>`;
  };
  const rows = ROWS.map(
    ([key, name, per]) =>
      `<tr data-row="${key}"><th scope="row">${name}</th>${COLUMNS.map((b) => cell(key, per, b)).join('')}</tr>`,
  ).join('\n        ');
  const slots = [0, 1, 2, 3, 4]
    .map(
      (i) =>
        `<button class="vp-slot" type="button" data-slot="${i}" disabled aria-pressed="false" aria-label="Empty card slot"><span class="vp-plate" aria-hidden="true"></span><span class="vp-card vp-card--ghost" aria-hidden="true"></span></button>`,
    )
    .join('\n        ');
  return `<div class="g-video-poker game" data-game="video-poker" data-phase="bet" data-last="">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Credits</span><output class="stat__v t-num" data-credits aria-live="off">200</output></div>
      <div class="stat"><span class="t-label">Bet</span><output class="stat__v t-num" data-bet aria-live="off">1</output></div>
      <div class="stat"><span class="t-label">Hands</span><span class="stat__v t-num" data-played>0</span></div>
      <div class="stat"><span class="t-label">Best win</span><span class="stat__v t-num" data-best>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-reset>Reset</button>
    </div>
  </div>
  <div class="vp-machine">
    <div class="vp-play">
      <div class="vp-cards" data-cards role="group" aria-label="Five card slots. Press 1 to 5 to hold or release a card, or click a card.">
        ${slots}
      </div>
      <p class="vp-msg" data-msg role="status" aria-live="polite">Choose your bet, then deal.</p>
      <div class="vp-bar">
        <button class="btn btn--secondary vp-bet" type="button" data-bet-one>Bet One</button>
        <button class="btn btn--secondary vp-bet" type="button" data-bet-max>Bet Max</button>
        <button class="btn btn--primary vp-deal" type="button" data-deal>Deal</button>
      </div>
    </div>
    <div class="vp-ptbox">
      <p class="vp-pt__cap"><span>9/6 Jacks or Better</span><span>Total payout for your bet</span></p>
      <table class="vp-pt" data-paytable aria-label="Jacks or Better paytable, 9/6 full pay. Columns show total credits paid for bets of 1 to 5 credits.">
        <thead><tr><th scope="col">Bet</th>${COLUMNS.map((b) => `<th scope="col" data-col="${b}">${b}</th>`).join('')}</tr></thead>
        <tbody>
        ${rows}
        </tbody>
      </table>
    </div>
  </div>
  <p class="vp-hint"><span class="t-label">Keys</span> <span class="vp-k"><kbd class="kbd">1</kbd>–<kbd class="kbd">5</kbd> hold</span> <span class="vp-k"><kbd class="kbd">Enter</kbd> deal / draw</span> <span class="vp-hint__note">Play money. Payouts include your bet.</span></p>
  <div class="vp-overlay" data-overlay></div>
</div>`;
}
