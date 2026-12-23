// View fragment: the HTML that goes inside `.game__panel` on /games/sudoku/.
const ICON = {
  undo: '<svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
  notes: '<svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>',
  hint: '<svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3Z"/></svg>',
  erase: '<svg class="ico" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6H9l-5 6 5 6h11a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1Z"/><path d="m11.5 10 4 4m0-4-4 4"/></svg>'
};

export default function view() {
  const tabs = [
    ['easy', 'Easy', 'true'],
    ['medium', 'Medium', 'false'],
    ['hard', 'Hard', 'false'],
    ['expert', 'Expert', 'false'],
  ]
    .map(([d, name, on]) => `<button class="gsu__tab" type="button" data-diff="${d}" aria-pressed="${on}">${name}</button>`)
    .join('');
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    .map((n) => `<button class="gsu__key" type="button" data-key="${n}" aria-label="Enter ${n}">${n}</button>`)
    .join('');
  return `<div class="gsu game" data-game="sudoku">
  <div class="hud gsu__hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Mistakes</span><output class="stat__v t-num" data-mistakes>0</output></div>
      <div class="stat"><span class="t-label">Hints</span><output class="stat__v t-num" data-hints>0</output></div>
      <div class="stat"><span class="t-label">Best</span><output class="stat__v t-num" data-best>–</output></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>New puzzle</button>
    </div>
  </div>
  <div class="gsu__board" data-board role="group" tabindex="0" aria-label="Sudoku grid. Use the arrow keys to move, 1 to 9 to enter a digit, N for notes and U to undo.">
    <div class="gsu__grid" data-grid></div>
  </div>
  <div class="gsu__ctrl">
    <div class="gsu__tabs" data-tabs role="group" aria-label="Difficulty">${tabs}</div>
    <div class="gsu__pad" data-pad role="group" aria-label="Number pad">${keys}<button class="gsu__key gsu__key--erase" type="button" data-action="erase" aria-label="Erase cell">${ICON.erase}</button></div>
    <div class="gsu__tools" role="group" aria-label="Tools">
      <button class="btn btn--sm gsu__tool" type="button" data-undo disabled>${ICON.undo}<span>Undo</span></button>
      <button class="btn btn--sm gsu__tool" type="button" data-notes aria-pressed="false">${ICON.notes}<span>Notes</span></button>
      <button class="btn btn--sm gsu__tool" type="button" data-hint>${ICON.hint}<span>Hint</span></button>
    </div>
    <p class="gsu__hint"><span class="t-label">Keys</span> Arrows move · <kbd class="kbd">1</kbd>–<kbd class="kbd">9</kbd> enter · <kbd class="kbd">N</kbd> notes · <kbd class="kbd">U</kbd> undo · <kbd class="kbd">⌫</kbd> erase</p>
  </div>
  <p class="gsu__sr" data-status aria-live="polite"></p>
  <div class="gsu__overlay" data-overlay></div>
</div>`;
}
