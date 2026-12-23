// View fragment for Melody Repeat. Game logic lives in assets/js/games/melody-repeat.js.
const KEYS = [
  ['C', 'A', 'C, key A'],
  ['D', 'S', 'D, key S'],
  ['E', 'D', 'E, key D'],
  ['F', 'F', 'F, key F'],
  ['G', 'G', 'G, key G'],
  ['A', 'H', 'A, key H'],
  ['B', 'J', 'B, key J'],
  ['C5', 'K', 'C five, key K'],
];
export default function view() {
  return `<div class="game g-melody-repeat" data-game="melody-repeat">
  <div class="hud mr-hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Round</span><output class="stat__v t-num" data-mr-round aria-live="off">–</output></div>
      <div class="stat"><span class="t-label">Notes</span><output class="stat__v t-num" data-mr-len aria-live="off">–</output></div>
      <div class="stat"><span class="t-label">Best streak</span><span class="stat__v t-num" data-mr-best>0</span></div>
    </div>
    <div class="hud__act"><button class="btn btn--primary btn--sm" type="button" data-mr-start>Start</button></div>
  </div>
  <div class="mr-bar">
    <div class="mr-levels" role="group" aria-label="Difficulty">
      <button class="mr-lvl" type="button" data-mr-level="0" aria-pressed="true">Easy</button>
      <button class="mr-lvl" type="button" data-mr-level="1" aria-pressed="false">Normal</button>
      <button class="mr-lvl" type="button" data-mr-level="2" aria-pressed="false">Hard</button>
    </div>
    <div class="mr-pips" data-mr-pips aria-hidden="true"></div>
  </div>
  <div class="mr-keys" role="group" aria-label="Melody keys from C to high C">
    ${KEYS.map(([note, key, label], i) => `<button class="mr-key" type="button" data-mr-key="${i}" aria-label="${label}"><span class="mr-key__d" aria-hidden="true">○</span><span class="mr-key__n">${note}</span><kbd class="kbd" aria-hidden="true">${key}</kbd></button>`).join('')}
  </div>
  <p class="status mr-status" data-mr-status aria-live="polite"></p>
  <p class="mr-hint"><span class="t-label">Keys</span> <kbd class="kbd">A</kbd> <kbd class="kbd">S</kbd> <kbd class="kbd">D</kbd> <kbd class="kbd">F</kbd> <kbd class="kbd">G</kbd> <kbd class="kbd">H</kbd> <kbd class="kbd">J</kbd> <kbd class="kbd">K</kbd> play the notes · <kbd class="kbd">Space</kbd> start</p>
  <div class="mr-overlay" data-mr-overlay></div>
</div>`;
}
