// View fragment: the HTML that goes inside `.game__panel` on /games/spider-solitaire/.
export default function view() {
  return `<div class="sp game g-spider-solitaire" data-game="spider-solitaire">
  <div class="hud sp__hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-score aria-live="off">500</output></div>
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Moves</span><output class="stat__v t-num" data-moves aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Stock</span><output class="stat__v t-num" data-stock aria-live="off">50</output></div>
    </div>
    <div class="hud__act sp__act">
      <div class="sp__seg" role="group" aria-label="Suit mode">
        <button class="sp__segbtn" type="button" data-mode="1" aria-pressed="true">1 suit</button>
        <button class="sp__segbtn" type="button" data-mode="2" aria-pressed="false">2 suits</button>
        <button class="sp__segbtn" type="button" data-mode="4" aria-pressed="false">4 suits</button>
      </div>
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg><span>Undo</span></button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New game</button>
    </div>
  </div>
  <div class="sp__board" data-board role="group" aria-label="Spider Solitaire board. Drag a card or a same-suit run, or click a card and then its destination. Click the stock to deal ten cards. Keys: Space deals, U undoes, N starts a new game." tabindex="0">
    <div class="sp__slots" data-slots aria-hidden="true"></div>
    <div class="sp__cards" data-cards aria-hidden="true"></div>
  </div>
  <p class="sp__status" data-status aria-live="polite"></p>
  <p class="sp__msg" data-msg></p>
  <div class="sp__foot">
    <p class="sp__hint"><kbd class="kbd">Space</kbd> deal <kbd class="kbd">U</kbd> undo <kbd class="kbd">N</kbd> new <span class="sp__sep">·</span> <span class="sp__dbl">drag or click a card, then its destination</span></p>
    <p class="sp__stats" data-stats></p>
  </div>
  <div class="sp__overlay" data-overlay></div>
</div>`;
}
