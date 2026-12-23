// View fragment: the HTML that goes inside `.game__panel` on /games/killer-sudoku/.
const ICON = {
  undo: '<svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
  notes: '<svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>',
  check: '<svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  erase: '<svg class="ico" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6H9l-5 6 5 6h11a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1Z"/><path d="m11.5 10 4 4m0-4-4 4"/></svg>'
};

export default function view() {
  const tabs = [
    ['easy', 'Easy', 'true'],
    ['medium', 'Medium', 'false'],
    ['hard', 'Hard', 'false'],
  ]
    .map(([d, name, on]) => `<button class="gki__tab" type="button" data-diff="${d}" aria-pressed="${on}">${name}</button>`)
    .join('');
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    .map((n) => `<button class="gki__key" type="button" data-key="${n}" aria-label="Enter ${n}">${n}</button>`)
    .join('');
  return `<div class="gki game" data-game="killer-sudoku">
  <div class="hud gki__hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Filled</span><output class="stat__v t-num" data-filled>0/81</output></div>
      <div class="stat"><span class="t-label">Cages</span><output class="stat__v t-num" data-cages>0/–</output></div>
      <div class="stat"><span class="t-label">Best</span><output class="stat__v t-num" data-best>–</output></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>New puzzle</button>
    </div>
  </div>
  <div class="gki__board" data-board role="group" tabindex="0" aria-label="Killer Sudoku grid. Use the arrow keys to move, 1 to 9 to enter a digit, N for notes and U to undo.">
    <div class="gki__grid" data-grid></div>
  </div>
  <div class="gki__ctrl">
    <div class="gki__tabs" data-tabs role="group" aria-label="Difficulty">${tabs}</div>
    <div class="gki__pad" data-pad role="group" aria-label="Number pad">${keys}<button class="gki__key gki__key--erase" type="button" data-action="erase" aria-label="Erase cell">${ICON.erase}</button></div>
    <div class="gki__tools" role="group" aria-label="Tools">
      <button class="btn btn--sm gki__tool" type="button" data-undo disabled>${ICON.undo}<span>Undo</span></button>
      <button class="btn btn--sm gki__tool" type="button" data-notes aria-pressed="false">${ICON.notes}<span>Notes</span></button>
      <button class="btn btn--sm gki__tool" type="button" data-check>${ICON.check}<span>Check</span></button>
    </div>
    <p class="gki__hint"><span class="t-label">Keys</span> Arrows move · <kbd class="kbd">1</kbd>–<kbd class="kbd">9</kbd> enter · <kbd class="kbd">N</kbd> notes · <kbd class="kbd">U</kbd> undo · <kbd class="kbd">⌫</kbd> erase</p>
  </div>
  <p class="gki__sr" data-status aria-live="polite"></p>
  <div class="gki__overlay" data-overlay></div>
</div>`;
}
