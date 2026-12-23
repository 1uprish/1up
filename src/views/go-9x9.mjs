// View fragment: the HTML that goes inside `.game__panel` on /games/go-9x9/.
export default function view() {
  let lines = '';
  for (let k = 0; k < 9; k++) {
    const p = 1 + k * 2;
    lines += `<path d="M${p} 1V17M1 ${p}H17"/>`;
  }
  const hoshi = [[5, 5], [13, 5], [9, 9], [5, 13], [13, 13]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.24"/>`).join('');
  let pts = '';
  for (let i = 0; i < 81; i++) {
    const r = Math.floor(i / 9) + 1, c = (i % 9) + 1;
    pts += `<button class="go-pt" type="button" data-go-pt="${i}" tabindex="${i === 40 ? 0 : -1}" aria-label="Row ${r}, column ${c}, empty"><span class="go-stone" aria-hidden="true"></span></button>`;
  }

  return `<div class="game g-go-9x9" data-game="go-9x9">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Turn</span><span class="stat__v t-num go-turn" data-go-turn>Black</span></div>
      <div class="stat"><span class="t-label">Captures</span><output class="stat__v t-num" data-go-caps aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Wins</span><span class="stat__v t-num" data-go-wins>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled>Undo</button>
      <button class="btn btn--secondary btn--sm" type="button" data-go-pass>Pass</button>
      <button class="btn btn--secondary btn--sm" type="button" data-go-new>New game</button>
    </div>
  </div>
  <div class="go-board" data-go-board role="group" aria-label="Go board, 9 by 9. You play Black. Arrow keys move the cursor and Enter places a stone.">
    <svg class="go-lines" viewBox="0 0 18 18" aria-hidden="true">${lines}${hoshi}</svg>
    <div class="go-pts" data-go-pts>${pts}</div>
  </div>
  <p class="go-foot"><span class="go-foot__msg" data-go-msg aria-live="polite">Your move. You are Black.</span><span class="go-foot__rule">Area scoring · komi 7.5</span></p>
  <div class="go-overlay" data-go-overlay></div>
</div>`;
}
