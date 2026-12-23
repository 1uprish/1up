// View fragment: the HTML that goes inside `.game__panel` on /games/hangman/.
export default function view() {
  return `<div class="hng game" data-game="hangman">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Streak</span><span class="stat__v t-num" data-streak>0</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>0</span></div>
      <div class="stat"><span class="t-label">Lives</span><span class="stat__v t-num" data-lives>5</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new-word>New word</button>
    </div>
  </div>
  <div class="hng-packs" data-packs role="group" aria-label="Word pack"></div>
  <div class="hng-board">
    <div class="hng-stage" data-stage tabindex="-1">
      <div class="hng-art" data-art>
        <svg class="hng-svg" data-gallows data-stage="0" viewBox="0 0 150 164" role="img" aria-label="Gallows drawing, 0 of 6 strokes">
          <g class="hng-frame" aria-hidden="true">
            <path d="M14 158h72"/>
            <path d="M48 158V16"/>
            <path d="M48 42l26-26"/>
            <path d="M48 16h64"/>
            <path d="M112 16v20"/>
          </g>
          <g class="hng-man" aria-hidden="true">
            <circle data-stroke="1" pathLength="100" cx="112" cy="50" r="14"/>
            <path data-stroke="2" pathLength="100" d="M112 64v40"/>
            <path data-stroke="3" pathLength="100" d="M112 74L90 90"/>
            <path data-stroke="4" pathLength="100" d="M112 74l22 16"/>
            <path data-stroke="5" pathLength="100" d="M112 104l-20 30"/>
            <path data-stroke="6" pathLength="100" d="M112 104l20 30"/>
          </g>
          <g class="hng-face" aria-hidden="true">
            <path d="M105 46l5 5m0-5l-5 5"/>
            <path d="M119 46l5 5m0-5l-5 5"/>
            <path d="M106 58q6-5 12 0"/>
          </g>
        </svg>
      </div>
      <div class="hng-play">
        <p class="hng-clue"><span class="t-label">Clue</span><span data-clue>Loading a word…</span></p>
        <div class="hng-word" data-word role="group" aria-label="Hidden word"></div>
      </div>
    </div>
    <div class="hng-kb" data-kb role="group" aria-label="Letter keyboard, A to Z"></div>
  </div>
  <p class="hng-hint"><span class="t-label">How</span> Type or tap a letter. Five wrong letters allowed.</p>
  <p class="hng-sr" data-status aria-live="polite"></p>
  <div class="hng-overlay" data-overlay></div>
</div>`;
}
