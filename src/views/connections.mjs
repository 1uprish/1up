// View fragment: the HTML that goes inside `.game__panel` on /games/connections/.
export default function view() {
  return `<div class="gconn game" data-game="connections" data-ready="0">
  <div class="hud conn-hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Solved</span><span class="stat__v t-num" data-solved>0/4</span></div>
      <div class="stat"><span class="t-label">Lives</span><span class="conn-lives" data-lives role="img" aria-label="4 of 4 lives left"><i></i><i></i><i></i><i></i></span></div>
      <div class="stat conn-hud__streak"><span class="t-label">Streak</span><span class="stat__v t-num" data-streak>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-stats>Stats</button>
      <button class="btn btn--secondary btn--sm" type="button" data-archive>Archive</button>
    </div>
  </div>
  <div class="conn-stage" data-stage>
    <div class="conn-bar">
      <span class="conn-mode"><i class="conn-mode__dot" aria-hidden="true"></i><span data-puzzle>Loading</span></span>
      <button class="conn-share" type="button" data-share disabled>Share</button>
    </div>
    <p class="conn-msg" data-msg role="status" aria-live="polite" aria-atomic="true">Loading puzzles\u2026</p>
    <div class="conn-solved" data-solved-list aria-label="Solved groups"></div>
    <div class="conn-grid" data-grid role="group" aria-label="Connections board: select four words that share a theme, then submit."></div>
    <div class="conn-controls">
      <button class="btn btn--primary conn-submit" type="button" data-submit disabled>Submit</button>
      <button class="btn btn--secondary conn-deselect" type="button" data-deselect disabled>Deselect all</button>
      <button class="btn btn--secondary conn-shuffle" type="button" data-shuffle disabled>Shuffle</button>
    </div>
    <div class="conn-overlay" data-overlay></div>
  </div>
  <p class="conn-keys"><span class="t-label">Keys</span> <kbd class="kbd">S</kbd> shuffle <span class="conn-keys__sep" aria-hidden="true">·</span> <kbd class="kbd">D</kbd> deselect <span class="conn-keys__sep" aria-hidden="true">·</span> <kbd class="kbd">Enter</kbd> submit <span class="conn-keys__sep" aria-hidden="true">·</span> four lives, no timer</p>
</div>`;
}
