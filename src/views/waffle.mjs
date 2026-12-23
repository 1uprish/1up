// View fragment: the HTML that goes inside `.game__panel` on /games/waffle/.
export default function view() {
  return `<div class="gwaffle game" data-game="waffle">
  <div class="waffle-wrap">
    <div class="hud">
      <div class="hud__stats">
        <div class="stat"><span class="t-label">Swaps left</span><output class="stat__v t-num" data-left aria-live="off">15</output></div>
        <div class="stat"><span class="t-label">Streak</span><span class="stat__v t-num" data-streak>0</span></div>
      </div>
      <div class="hud__act">
        <div class="waffle-seg" role="group" aria-label="Game mode">
          <button class="waffle-seg__b" type="button" data-mode="daily" aria-pressed="true">Daily</button>
          <button class="waffle-seg__b" type="button" data-mode="practice" aria-pressed="false">Practice</button>
        </div>
        <button class="btn btn--ghost btn--sm" type="button" data-share hidden>Share</button>
        <button class="btn btn--ghost btn--sm" type="button" data-reveal hidden>Solution</button>
        <button class="btn btn--ghost btn--sm" type="button" data-new hidden>New</button>
        <button class="btn btn--ghost btn--sm" type="button" data-reset>Reset</button>
      </div>
    </div>
    <div class="waffle-cap"><span class="t-label" data-cap>Daily</span><span class="t-label" data-best>Best · –</span></div>
    <div class="waffle-body">
      <div class="waffle-main">
        <div class="waffle-board" data-board role="group" aria-label="Waffle board. Swap tiles until three words across and three words down read correctly."></div>
        <p class="waffle-msg" data-msg></p>
      </div>
      <div class="waffle-side">
        <ul class="waffle-legend" aria-label="Tile key">
          <li><span class="waffle-sw waffle-sw--ok" aria-hidden="true">✓</span><span><span class="waffle-legend__t">In place</span><span class="waffle-legend__d">: the letter belongs in this spot.</span></span></li>
          <li><span class="waffle-sw waffle-sw--near" aria-hidden="true">↔</span><span><span class="waffle-legend__t">Needed elsewhere</span><span class="waffle-legend__d">: a word through this tile needs this letter in a different spot.</span></span></li>
          <li><span class="waffle-sw waffle-sw--no" aria-hidden="true">✕</span><span><span class="waffle-legend__t">Not needed</span><span class="waffle-legend__d">: no word through this tile needs this letter.</span></span></li>
        </ul>
        <p class="waffle-note"><span class="t-label">Stars</span> Each swap still unused when you finish is one star, up to five. Ten swaps is enough for any waffle.</p>
      </div>
    </div>
    <div class="waffle-overlay" data-overlay></div>
  </div>
  <p class="waffle-sr" data-status aria-live="polite"></p>
</div>`;
}
