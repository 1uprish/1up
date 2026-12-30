import { icon } from '../icons.mjs';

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
  <div class="gki__tabs" data-tabs role="group" aria-label="Difficulty">${tabs}</div>
  <div class="gki__board" data-board role="group" tabindex="0" aria-label="Killer Sudoku grid. Use the arrow keys to move, 1 to 9 to enter a digit, N for notes and U to undo.">
    <div class="gki__grid" data-grid></div>
  </div>
  <div class="gki__ctrl">
    <div class="gki__pad" data-pad role="group" aria-label="Number pad">${keys}</div>
    <div class="gki__tools" role="group" aria-label="Tools">
      <button class="btn btn--sm gki__tool" type="button" data-action="erase" aria-label="Erase cell">${icon('erase', 15)}<span>Erase</span></button>
      <button class="btn btn--sm gki__tool" type="button" data-undo aria-label="Undo" disabled>${icon('undo', 15)}<span>Undo</span></button>
      <button class="btn btn--sm gki__tool" type="button" data-notes aria-label="Notes" aria-pressed="false">${icon('notes', 15)}<span>Notes</span></button>
      <button class="btn btn--sm gki__tool" type="button" data-check aria-label="Check">${icon('check', 15)}<span>Check</span></button>
    </div>
  </div>
  <p class="gki__sr" data-status aria-live="polite"></p>
  <div class="gki__overlay" data-overlay></div>
</div>`;
}
