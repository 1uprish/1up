// View fragment: the HTML that goes inside `.game__panel` on /games/nerdle/.
export default function view() {
  return `<div class="gnerdle game" data-game="nerdle">
  <div class="nerdle-wrap">
    <div class="hud">
      <div class="hud__stats">
        <div class="stat"><span class="t-label">Streak</span><span class="stat__v t-num" data-streak>0</span></div>
        <div class="stat"><span class="t-label">Win %</span><span class="stat__v t-num" data-winpct>0%</span></div>
      </div>
      <div class="hud__act">
        <div class="nerdle-seg" role="group" aria-label="Game mode">
          <button class="nerdle-seg__b" type="button" data-mode="daily" aria-pressed="true">Daily</button>
          <button class="nerdle-seg__b" type="button" data-mode="practice" aria-pressed="false">Practice</button>
        </div>
        <button class="btn btn--ghost btn--sm" type="button" data-share hidden>Share</button>
        <button class="btn btn--ghost btn--sm" type="button" data-new hidden>New</button>
      </div>
    </div>
    <div class="nerdle-stage">
      <div class="nerdle-cap"><span class="t-label" data-cap>Daily</span><span class="t-label nerdle-cap__r" data-cap-r>6 guesses</span></div>
      <div class="nerdle-body">
        <div class="nerdle-main">
          <div class="nerdle-board" data-board role="group" aria-label="Six rows of eight tiles. Committed guesses appear here."></div>
          <p class="nerdle-msg" data-msg></p>
        </div>
        <div class="nerdle-side">
          <div class="nerdle-keys" data-keys role="group" aria-label="Equation keypad"></div>
          <ul class="nerdle-legend" aria-label="Tile key">
            <li><span class="nerdle-sw nerdle-sw--ok" aria-hidden="true">✓</span> Right spot</li>
            <li><span class="nerdle-sw nerdle-sw--near" aria-hidden="true">↔</span> Wrong spot</li>
            <li><span class="nerdle-sw nerdle-sw--no" aria-hidden="true">✕</span> Not used</li>
          </ul>
        </div>
      </div>
    </div>
    <div class="nerdle-overlay" data-overlay></div>
  </div>
  <p class="nerdle-sr" data-status aria-live="polite"></p>
</div>`;
}
