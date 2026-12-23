export default function view() {
  return `<div class="game g-letter-box" data-game="letter-box">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Box</span><span class="stat__v t-num" data-lb-box>1/48</span></div>
      <div class="stat"><span class="t-label">Words</span><output class="stat__v t-num" data-lb-words aria-live="off">0/3</output></div>
      <div class="stat"><span class="t-label">Solved</span><span class="stat__v t-num" data-lb-solved>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled>Undo</button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>Next box</button>
    </div>
  </div>
  <div class="lb-slots" data-slots role="list" aria-label="Three words in the chain"></div>
  <div class="lb-ring" data-ring role="group" tabindex="-1" aria-label="Letters around the box. Tap a letter to add it to the current word.">
    <div class="lb-box" data-lb-boxface>
      <span class="lb-box__lab" data-lb-lab>Word 1 of 3</span>
      <span class="lb-box__word" data-lb-word aria-live="polite" aria-atomic="true">· · · · ·</span>
    </div>
  </div>
  <div class="lb-keys">
    <button class="btn btn--ghost btn--sm lb-key" type="button" data-back>Delete</button>
    <button class="btn btn--primary lb-key lb-key--go" type="button" data-enter>Enter word</button>
    <button class="btn btn--ghost btn--sm lb-key" type="button" data-hint>Hint (0)</button>
  </div>
  <p class="status" data-status aria-live="polite"></p>
  <div class="lb-overlay" data-overlay></div>
</div>`;
}
