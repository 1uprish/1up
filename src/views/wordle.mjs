// View fragment: the HTML that goes inside `.game__panel` on /games/wordle/.
export default function view() {
  const tileRows = Array.from({ length: 6 }, (_, r) =>
    `      <div class="wdl__row" data-row="${r}">` +
    Array.from({ length: 5 }, (_, c) => `<div class="wdl-tile" data-tile="${r}-${c}" aria-hidden="true"><span class="wdl-tile__ch"></span></div>`).join('') +
    '</div>'
  ).join('\n');
  const keyRows = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['enter', 'z', 'x', 'c', 'v', 'b', 'n', 'm', 'back'],
  ];
  const backIco = '<svg class="wdl-key__ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1Z"/><path d="m12 9 6 6"/><path d="m18 9-6 6"/></svg>';
  const keys = keyRows.map((row, i) =>
    `      <div class="wdl__krow wdl__krow--${i}">` +
    row.map((k) => {
      if (k === 'enter') return '<button class="wdl-key wdl-key--wide" type="button" data-key="enter" aria-label="Enter guess" disabled><span class="wdl-key__ch">Enter</span></button>';
      if (k === 'back') return `<button class="wdl-key wdl-key--wide" type="button" data-key="back" aria-label="Backspace" disabled>${backIco}</button>`;
      return `<button class="wdl-key" type="button" data-key="${k}" aria-label="${k.toUpperCase()}" disabled><span class="wdl-key__ch">${k.toUpperCase()}</span></button>`;
    }).join('') +
    '</div>'
  ).join('\n');

  return `<div class="wdl game" data-game="wordle" data-mode="daily" data-ready="0" data-done="0">
  <div class="hud wdl__hud">
    <div class="wdl__modes" role="group" aria-label="Game mode">
      <button class="wdl__mode is-on" type="button" data-mode-btn="daily" aria-pressed="true" disabled>Daily</button>
      <button class="wdl__mode" type="button" data-mode-btn="practice" aria-pressed="false" disabled>Practice</button>
    </div>
    <div class="hud__stats wdl__stats" aria-label="Current mode totals">
      <div class="stat"><span class="t-label">Streak</span><span class="stat__v t-num" data-streak>0</span></div>
      <div class="stat"><span class="t-label">Win %</span><span class="stat__v t-num" data-winpct>0%</span></div>
    </div>
    <div class="hud__act wdl__act">
      <button class="btn btn--ghost btn--sm" type="button" data-stats disabled>Stats</button>
      <button class="btn btn--secondary btn--sm" type="button" data-share disabled>Share</button>
    </div>
  </div>
  <p class="wdl__caption" data-caption aria-hidden="true">Loading…</p>
  <div class="wdl__play">
    <div class="wdl__board" data-board role="img" aria-label="Six empty guesses of five letters">
${tileRows}
    </div>
    <div class="wdl__kb" data-kb role="group" aria-label="On-screen keyboard">
${keys}
    </div>
    <div class="wdl__overlay" data-overlay></div>
  </div>
  <p class="wdl__sr" data-status aria-live="polite"></p>
</div>`;
}
