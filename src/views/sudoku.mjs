import { icon } from '../icons.mjs';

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
      <div class="stat"><span class="t-label">Hints</span><output class="stat__v t-num" data-hints>0</output></div>
      <div class="stat"><span class="t-label">Mistakes</span><output class="stat__v t-num" data-mistakes>0</output></div>
      <div class="stat"><span class="t-label">Best</span><output class="stat__v t-num" data-best>–</output></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>New puzzle</button>
    </div>
  </div>
  <div class="gsu__tabs" data-tabs role="group" aria-label="Difficulty">${tabs}</div>
  <div class="gsu__board" data-board role="group" tabindex="0" aria-label="Sudoku grid. Use the arrow keys to move, 1 to 9 to enter a digit, N for notes and U to undo.">
    <div class="gsu__grid" data-grid></div>
  </div>
  <div class="gsu__ctrl">
    <div class="gsu__pad" data-pad role="group" aria-label="Number pad">${keys}</div>
    <div class="gsu__tools" role="group" aria-label="Tools">
      <button class="btn btn--sm gsu__tool" type="button" data-action="erase" aria-label="Erase cell">${icon('erase', 15)}<span>Erase</span></button>
      <button class="btn btn--sm gsu__tool" type="button" data-undo aria-label="Undo" disabled>${icon('undo', 15)}<span>Undo</span></button>
      <button class="btn btn--sm gsu__tool" type="button" data-notes aria-label="Notes" aria-pressed="false">${icon('notes', 15)}<span>Notes</span></button>
      <button class="btn btn--sm gsu__tool" type="button" data-hint aria-label="Hint">${icon('hint', 15)}<span>Hint</span></button>
    </div>
  </div>
  <p class="gsu__sr" data-status aria-live="polite"></p>
  <div class="gsu__overlay" data-overlay></div>
</div>`;
}
