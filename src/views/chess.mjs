// View fragment: the HTML that goes inside `.game__panel` on /games/chess/.
const seg = (attr, items) =>
  items.map(([v, label, on]) => `<button class="ch-seg__b" type="button" data-${attr}="${v}" aria-pressed="${on}">${label}</button>`).join('');

const promo = (p, glyph, label) =>
  `<button type="button" data-promo-p="${p}" aria-label="Promote to ${label}"><span class="ch-p ch-p--w" aria-hidden="true">${glyph}</span><span class="ch-promo__l">${label[0].toUpperCase()}</span></button>`;

export default function view() {
  return `<div class="game g-chess" data-game="chess">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label" data-lab-w>Wins</span><output class="stat__v t-num" data-w>0</output></div>
      <div class="stat"><span class="t-label">Draws</span><output class="stat__v t-num" data-d>0</output></div>
      <div class="stat"><span class="t-label" data-lab-l>Losses</span><output class="stat__v t-num" data-l>0</output></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo aria-label="Undo last move" title="Undo last move (U)" disabled><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg><span>Undo</span></button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New game</button>
      <button class="ch-iconbtn" type="button" data-flip aria-label="Flip board" aria-pressed="false" title="Flip board"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v16"/><path d="m3 8 4-4 4 4"/><path d="M17 20V4"/><path d="m13 16 4 4 4-4"/></svg></button>
    </div>
  </div>
  <div class="ch-boardwrap">
    <div class="ch-board" data-board role="group" aria-label="Chess board. Use the arrow keys to move between squares and Enter to select or move a piece."></div>
    <div class="ch-promo" data-promo hidden>
      <div class="ch-promo__box" role="group" aria-label="Choose promotion piece">
        <span class="t-label">Promote to</span>
        <div class="ch-promo__opts">${promo(5, '\u265b', 'queen')}${promo(4, '\u265c', 'rook')}${promo(3, '\u265d', 'bishop')}${promo(2, '\u265e', 'knight')}</div>
      </div>
    </div>
    <div class="ch-overlay" data-overlay></div>
  </div>
  <div class="ch-side">
    <div class="ch-ctl">
      <div class="ch-seg" role="group" aria-label="Opponent">${seg('mode', [['cpu', 'vs Computer', 'true'], ['pvp', '2 Players', 'false']])}</div>
      <div class="ch-seg" role="group" aria-label="Computer difficulty" data-levels>${seg('level', [['easy', 'Easy', 'false'], ['medium', 'Medium', 'true'], ['hard', 'Hard', 'false']])}</div>
    </div>
    <div class="ch-side__in">
      <p class="ch-status" data-status aria-live="polite">Your move.</p>
      <div class="ch-cap" data-cap-top><span class="ch-cap__who"></span><span class="ch-cap__ps"></span><span class="ch-cap__adv"></span></div>
      <ol class="ch-moves" data-moves aria-label="Move list"></ol>
      <div class="ch-cap" data-cap-bot><span class="ch-cap__who"></span><span class="ch-cap__ps"></span><span class="ch-cap__adv"></span></div>
    </div>
  </div>
</div>`;
}
