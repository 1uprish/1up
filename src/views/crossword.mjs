// View fragment: the HTML that goes inside `.game__panel` on /games/crossword/.
export default function view() {
  return `<div class="game g-crossword" data-game="crossword" aria-busy="true">
  <div class="cw-wrap">
    <div class="hud cw-hud">
      <div class="hud__stats">
        <div class="stat"><span class="t-label" data-cw-puzzlelabel>Daily</span><span class="stat__v cw-puzzleno" data-cw-puzzle>–</span></div>
        <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-cw-time aria-live="off">0:00</output></div>
        <div class="stat"><span class="t-label">Solved</span><span class="stat__v t-num" data-cw-solved>0</span></div>
        <div class="stat"><span class="t-label">Streak</span><span class="stat__v t-num" data-cw-streak>0</span></div>
        <div class="stat cw-hud__best"><span class="t-label">Best</span><span class="stat__v t-num" data-cw-best>–</span></div>
      </div>
      <div class="hud__act">
        <div class="cw-seg" role="group" aria-label="Puzzle mode">
          <button class="cw-seg__b" type="button" data-cw-mode="daily" aria-pressed="true">Daily</button>
          <button class="cw-seg__b" type="button" data-cw-mode="archive" aria-pressed="false">Archive</button>
        </div>
        <button class="btn btn--ghost btn--sm cw-archbtn" type="button" data-cw-archive-btn aria-expanded="false" aria-controls="cw-archive" hidden>Puzzles</button>
      </div>
    </div>
    <div class="cw-stage">
      <div class="cw-bar" role="group" aria-label="Current clue">
        <button class="cw-arrow" type="button" data-cw-prev aria-label="Previous clue"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6"/></svg></button>
        <button class="cw-clue" type="button" data-cw-cluebtn aria-label="Current clue. Activate to switch direction">
          <span class="cw-clue__meta"><span data-cw-cluenum>Loading</span><span class="cw-swap" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 8h12l-3-3M17 16H5l3 3"/></svg></span></span>
          <span class="cw-clue__txt" data-cw-clue>Loading the puzzle pool.</span>
        </button>
        <button class="cw-arrow" type="button" data-cw-next aria-label="Next clue"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9.5 6 6 6-6 6"/></svg></button>
      </div>
      <div class="cw-boardwrap">
        <div class="cw-board" data-cw-board role="grid" aria-label="Crossword grid, 11 rows by 11 columns"></div>
        <input class="cw-input" data-cw-input type="text" inputmode="text" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Type letters into the crossword grid" />
      </div>
      <div class="cw-actions">
        <div class="cw-actions__main">
          <button class="btn btn--ghost btn--sm" type="button" data-cw-check>Check</button>
          <button class="btn btn--ghost btn--sm" type="button" data-cw-reveal aria-haspopup="true" aria-expanded="false" aria-controls="cw-revealmenu">Reveal</button>
          <button class="btn btn--ghost btn--sm" type="button" data-cw-clear>Clear</button>
          <button class="btn btn--ghost btn--sm cw-cluesbtn" type="button" data-cw-clues-toggle aria-expanded="false" aria-controls="cw-clues">Clues</button>
        </div>
        <div class="cw-reveal" id="cw-revealmenu" data-cw-revealmenu role="group" aria-label="Reveal answers" hidden>
          <p class="t-label cw-reveal__h">Reveal <span class="cw-reveal__note">Ends the clean solve</span></p>
          <button class="btn btn--secondary btn--sm" type="button" data-cw-rev="cell">Reveal cell</button>
          <button class="btn btn--secondary btn--sm" type="button" data-cw-rev="word">Reveal word</button>
          <button class="btn btn--secondary btn--sm" type="button" data-cw-rev="puzzle">Reveal puzzle</button>
        </div>
      </div>
      <div class="cw-overlay" data-cw-overlay></div>
    </div>
    <div class="cw-clues" id="cw-clues" data-cw-clues hidden>
      <div class="cw-clues__col">
        <h2 class="t-label cw-clues__h">Across</h2>
        <ol class="cw-clues__list" data-cw-clues-a></ol>
      </div>
      <div class="cw-clues__col">
        <h2 class="t-label cw-clues__h">Down</h2>
        <ol class="cw-clues__list" data-cw-clues-d></ol>
      </div>
    </div>
    <div class="cw-archive" id="cw-archive" data-cw-archive hidden>
      <div class="cw-archive__head"><span class="t-label">Choose a puzzle</span><button class="cw-archive__close" type="button" data-cw-archive-close>Close</button></div>
      <div class="cw-archive__grid" data-cw-archive-grid></div>
    </div>
  </div>
  <p class="cw-sr" data-cw-status aria-live="polite"></p>
</div>`;
}
