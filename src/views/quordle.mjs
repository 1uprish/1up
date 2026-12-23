// View fragment: the HTML that goes inside `.game__panel` on /games/quordle/.
export default function view() {
  const boards = Array.from({ length: 4 }, (_, b) =>
    `      <div class="qdl-board" data-board="${b}">
        <div class="qdl-board__head"><span class="t-label">Board ${b + 1}</span><span class="qdl-board__tag" data-tag></span></div>
        <div class="qdl-board__grid" data-grid role="img" aria-label="Board ${b + 1}: empty"></div>
      </div>`
  ).join('\n');
  const keyRows = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['enter', 'z', 'x', 'c', 'v', 'b', 'n', 'm', 'back'],
  ];
  const backIco = '<svg class="qdl-key__ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1Z"/><path d="m12 9 6 6"/><path d="m18 9-6 6"/></svg>';
  const keys = keyRows.map((row, i) =>
    `      <div class="qdl__krow qdl__krow--${i}">` +
    row.map((k) => {
      if (k === 'enter') return '<button class="qdl-key qdl-key--wide" type="button" data-key="enter" aria-label="Enter guess" disabled><span class="qdl-key__ch">Enter</span></button>';
      if (k === 'back') return `<button class="qdl-key qdl-key--wide" type="button" data-key="back" aria-label="Backspace" disabled>${backIco}</button>`;
      return `<button class="qdl-key" type="button" data-key="${k}" aria-label="${k.toUpperCase()}" disabled><span class="qdl-key__ch">${k.toUpperCase()}</span></button>`;
    }).join('') +
    '</div>'
  ).join('\n');

  return `<div class="qdl game" data-game="quordle" data-mode="daily" data-ready="0" data-done="0">
  <div class="hud qdl__hud">
    <div class="qdl__modes" role="group" aria-label="Game mode">
      <button class="qdl__mode is-on" type="button" data-mode-btn="daily" aria-pressed="true" disabled>Daily</button>
      <button class="qdl__mode" type="button" data-mode-btn="practice" aria-pressed="false" disabled>Practice</button>
    </div>
    <div class="hud__stats qdl__stats" aria-label="Current mode totals">
      <div class="stat"><span class="t-label">Streak</span><span class="stat__v t-num" data-streak>0</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>–</span></div>
    </div>
    <div class="hud__act qdl__act">
      <button class="btn btn--ghost btn--sm" type="button" data-new aria-label="Play a practice round" disabled>Practice</button>
      <button class="btn btn--secondary btn--sm" type="button" data-share disabled>Share</button>
    </div>
  </div>
  <p class="qdl__caption" data-caption aria-hidden="true">Loading…</p>
  <div class="qdl__play" data-play>
    <div class="qdl__boards" data-boards role="group" aria-label="Four five-letter boards">
${boards}
    </div>
    <div class="qdl__kb" data-kb role="group" aria-label="On-screen keyboard">
${keys}
    </div>
    <div class="qdl__overlay" data-overlay></div>
  </div>
  <p class="qdl__sr" data-status aria-live="polite"></p>
</div>`;
}
