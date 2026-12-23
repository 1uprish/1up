// View fragment: the HTML that goes inside `.game__panel` on /games/mancala/.
// Ring layout: 0-5 your pits (left to right), 6 your store, 7-12 computer pits (7 is next to your
// store, 12 is next to the computer store), 13 computer store. Top row is drawn 12..7.
const AI_ROW = [12, 11, 10, 9, 8, 7];

export default function view() {
  const aiPits = AI_ROW.map((i, k) =>
    `<button class="mc-pit mc-pit--ai" type="button" data-mc-pit="${i}" style="--c:${k + 2}" disabled aria-label="Computer pit ${k + 1}, 4 stones"><span class="mc-pit__n t-num" data-mc-n="${i}">4</span><span class="mc-pit__lab" aria-hidden="true">${k + 1}</span></button>`
  ).join('');
  const youPits = [0, 1, 2, 3, 4, 5].map((i) =>
    `<button class="mc-pit mc-pit--you" type="button" data-mc-pit="${i}" style="--c:${i + 2}" aria-label="Your pit ${i + 1}, 4 stones"><span class="mc-pit__n t-num" data-mc-n="${i}">4</span><span class="mc-pit__k" aria-hidden="true">${i + 1}</span></button>`
  ).join('');

  return `<div class="game g-mancala" data-game="mancala">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Turn</span><span class="stat__v t-num mc-turn" data-mc-turn aria-live="off">You</span></div>
      <div class="stat"><span class="t-label">You</span><output class="stat__v t-num" data-mc-you aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Computer</span><output class="stat__v t-num" data-mc-ai aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Wins</span><span class="stat__v t-num" data-mc-wins>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled>Undo</button>
      <button class="btn btn--secondary btn--sm" type="button" data-mc-new>New game</button>
    </div>
  </div>
  <div class="mc-board" data-mc-board role="group" aria-label="Mancala board. Your six pits are on the bottom row with your store on the right; the computer pits are on the top row with its store on the left.">
    <div class="mc-store mc-store--ai"><span class="mc-store__lab t-label">Computer</span><output class="mc-store__n t-num" data-mc-n="13" aria-live="off">0</output></div>
    ${aiPits}
    <div class="mc-store mc-store--you"><span class="mc-store__lab t-label">You</span><output class="mc-store__n t-num" data-mc-n="6" aria-live="off">0</output></div>
    ${youPits}
  </div>
  <p class="mc-msg" data-mc-msg aria-live="polite">Your turn. Pick one of your pits.</p>
  <div class="mc-overlay" data-mc-overlay></div>
</div>`;
}
