export default function view() {
  return `<div class="game g-capital-quiz" data-game="capital-quiz">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-cq-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Streak</span><span class="stat__v t-num" data-cq-streak>0</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-cq-best>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-cq-new>New round</button>
    </div>
  </div>
  <div class="cq-chips" role="group" aria-label="Filter countries by region" data-cq-chips></div>
  <div class="cq-stage" data-cq-stage>
    <div class="cq-quiz" data-cq-quiz>
      <div class="cq-card">
        <svg class="cq-card__ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.1 3.3 3.1 14.7 0 18M12 3c-3.1 3.3-3.1 14.7 0 18"/></svg>
        <span class="t-label cq-card__k">Country</span>
        <strong class="cq-card__name" data-cq-country>Japan</strong>
        <span class="cq-card__reg" data-cq-reg>Asia</span>
      </div>
      <div class="cq-ask">
        <p class="cq-ask__meta"><span class="t-label" data-cq-progress>Question 1 of 10</span><span class="cq-ask__pts" data-cq-pts></span></p>
        <p class="cq-ask__q">What is the capital of this country?</p>
        <div class="cq-opts" role="group" aria-label="Answer options" data-cq-opts></div>
        <div class="cq-foot">
          <p class="cq-feed" data-cq-feed></p>
          <button class="btn btn--primary btn--sm cq-next" type="button" data-cq-next hidden>Next</button>
        </div>
      </div>
    </div>
    <div class="cq-review" data-cq-review hidden></div>
    <div class="cq-overlay" data-cq-overlay></div>
  </div>
  <p class="cq-status" data-cq-status aria-live="polite"></p>
  <p class="cq-hint"><span class="t-label">Keys</span> <kbd class="kbd">1</kbd>–<kbd class="kbd">4</kbd> or <kbd class="kbd">A</kbd>–<kbd class="kbd">D</kbd> to answer · <kbd class="kbd">Enter</kbd> next · <kbd class="kbd">N</kbd> new round <span class="cq-hint__note">Best score and progress saved in this browser.</span></p>
</div>`;
}
