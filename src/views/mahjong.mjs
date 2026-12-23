// View fragment: the HTML that goes inside `.game__panel` on /games/mahjong/.
export default function view() {
  return `<div class="game g-mahjong" data-game="mahjong">
  <div class="mj-top">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Tiles</span><output class="stat__v t-num" data-left aria-live="off">144</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>–</span></div>
    </div>
    <div class="mj-acts">
      <button class="btn btn--ghost btn--sm mj-act" type="button" data-hint title="Show a matching pair (H)"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 18h5"/><path d="M10.2 21h3.6"/><path d="M12 3a6 6 0 0 0-3.7 10.7c.7.6 1.1 1.3 1.2 2.3h5c.1-1 .5-1.7 1.2-2.3A6 6 0 0 0 12 3Z"/></svg><span>Hint</span></button>
      <button class="btn btn--ghost btn--sm mj-act mj-shuffle" type="button" data-shuffle title="Redeal the remaining tiles (S)"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h3.2c2 0 3.6 1 4.6 2.8l2.4 4.4c1 1.8 2.6 2.8 4.6 2.8H21"/><path d="m18 14 3 3-3 3"/><path d="M3 17h3.2c2 0 3.6-1 4.6-2.8l.6-1"/><path d="M14.6 9.2c.9-1.4 2.2-2.2 3.8-2.2H21"/><path d="m18 4 3 3-3 3"/></svg><span>Shuffle</span><span class="mj-badge t-num" data-shufleft aria-label="Shuffles left">3</span></button>
      <button class="btn btn--ghost btn--sm mj-ico" type="button" data-undo aria-label="Undo last move" title="Undo last move (U)" disabled><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg></button>
      <button class="btn btn--secondary btn--sm mj-ico" type="button" data-new aria-label="New game" title="New game (N)"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
    </div>
  </div>
  <div class="mj-wrap" data-wrap>
    <div class="mj-board" data-board role="group" tabindex="0" aria-label="Mahjong solitaire, Turtle layout. Arrow keys move between free tiles, Enter selects, H hints, S shuffles, U undoes."></div>
  </div>
  <div class="mj-overlay" data-overlay></div>
  <p class="mj-hint"><span class="mj-hint__keys"><span class="t-label">Keys</span> Arrows pick a free tile · <kbd class="kbd">Enter</kbd> select · <kbd class="kbd">H</kbd> hint · <kbd class="kbd">S</kbd> shuffle · <kbd class="kbd">U</kbd> undo · <kbd class="kbd">N</kbd> new</span><span class="mj-hint__touch"><span class="t-label">Touch</span> Tap two matching free tiles · drag sideways to pan the board</span><span class="mj-record" data-record>Won 0 · Streak 0</span></p>
  <p class="mj-sr" data-status aria-live="polite"></p>
</div>`;
}
