export default function view() {
  return `<div class="game g-flag-quiz" data-game="flag-quiz">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-fq-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Streak</span><span class="stat__v t-num" data-fq-streak>0</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-fq-best>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-fq-new>New round</button>
    </div>
  </div>
  <div class="fq-chips" role="group" aria-label="Filter flags by region" data-fq-chips></div>
  <div class="fq-stage" data-fq-stage>
    <div class="fq-quiz" data-fq-quiz>
      <div class="fq-flag">
        <div class="fq-flag__card" data-fq-flag role="img" aria-label="Flag to identify"></div>
      </div>
      <div class="fq-ask">
        <p class="fq-ask__meta"><span class="t-label" data-fq-progress>Question 1 of 10</span><span class="fq-ask__pts" data-fq-pts></span></p>
        <p class="fq-ask__q">Which country does this flag belong to?</p>
        <div class="fq-opts" role="group" aria-label="Answer options" data-fq-opts></div>
        <div class="fq-foot">
          <p class="fq-feed" data-fq-feed></p>
          <button class="btn btn--primary btn--sm fq-next" type="button" data-fq-next hidden>Next question</button>
        </div>
      </div>
    </div>
    <div class="fq-review" data-fq-review hidden></div>
    <div class="fq-overlay" data-fq-overlay></div>
  </div>
  <p class="fq-status" data-fq-status aria-live="polite"></p>
  <p class="fq-hint"><span class="t-label">Keys</span> <kbd class="kbd">1</kbd>–<kbd class="kbd">4</kbd> or <kbd class="kbd">A</kbd>–<kbd class="kbd">D</kbd> to answer · <kbd class="kbd">Enter</kbd> next · <kbd class="kbd">N</kbd> new round <span class="fq-hint__note">Best score and progress saved in this browser.</span></p>
</div>`;
}
