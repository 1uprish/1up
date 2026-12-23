// View fragment: the HTML that goes inside `.game__panel` on /games/falling-blocks/.
const svg = (paths) =>
  `<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export default function view() {
  const ic = {
    hold: svg('<path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/><path d="M12 4v11"/><path d="m8 11 4 4 4-4"/>'),
    pause: svg('<rect x="7" y="5" width="3.5" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="13.5" y="5" width="3.5" height="14" rx="1" fill="currentColor" stroke="none"/>'),
    play: svg('<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>'),
    ccw: svg('<path d="M5 11.5A7.5 7.5 0 1 0 7.6 5.6"/><path d="M4.5 4.5v4.5H9"/>'),
    cw: svg('<path d="M19 11.5A7.5 7.5 0 1 1 16.4 5.6"/><path d="M19.5 4.5v4.5H15"/>'),
    left: svg('<path d="m14 6-6 6 6 6"/>'),
    right: svg('<path d="m10 6 6 6-6 6"/>'),
    soft: svg('<path d="m6 9 6 6 6-6"/>'),
    drop: svg('<path d="m7 5 5 4 5-4"/><path d="m7 12 5 7 5-7"/>'),
  };
  return `<div class="game g-falling-blocks" data-game="falling-blocks">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>0</span></div>
      <div class="stat"><span class="t-label">Level</span><span class="stat__v t-num" data-level>1</span></div>
      <div class="stat"><span class="t-label">Lines</span><span class="stat__v t-num" data-lines>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>New game</button>
    </div>
  </div>
  <div class="fblk-wrap">
    <div class="fblk-stage">
      <canvas class="fblk-canvas" data-canvas role="img" aria-label="Falling Blocks well, 10 columns by 20 rows."></canvas>
      <div class="fblk-veil" data-veil hidden>
        <span class="t-label">Paused</span>
        <button class="btn btn--secondary btn--sm" type="button" data-resume>Resume</button>
      </div>
      <div class="fblk-overlay" data-overlay></div>
    </div>
    <aside class="fblk-side" aria-label="Piece previews and controls">
      <div class="fblk-box">
        <span class="t-label">Hold</span>
        <canvas class="fblk-mini fblk-hold" data-hold aria-hidden="true"></canvas>
      </div>
      <div class="fblk-box">
        <span class="t-label">Next</span>
        <canvas class="fblk-mini fblk-next" data-next aria-hidden="true"></canvas>
      </div>
      <div class="fblk-pad" role="group" aria-label="On-screen game controls">
        <button class="fblk-btn" type="button" data-act="hold" aria-label="Hold piece" title="Hold piece (C)">${ic.hold}</button>
        <button class="fblk-btn" type="button" data-act="pause" aria-label="Pause" aria-pressed="false" title="Pause (P)"><span class="fblk-ic-pause">${ic.pause}</span><span class="fblk-ic-play">${ic.play}</span></button>
        <button class="fblk-btn" type="button" data-act="ccw" aria-label="Rotate counter-clockwise" title="Rotate counter-clockwise (Z)">${ic.ccw}</button>
        <button class="fblk-btn" type="button" data-act="cw" aria-label="Rotate clockwise" title="Rotate clockwise (↑ or X)">${ic.cw}</button>
        <button class="fblk-btn" type="button" data-act="left" aria-label="Move left" title="Move left (←)">${ic.left}</button>
        <button class="fblk-btn" type="button" data-act="right" aria-label="Move right" title="Move right (→)">${ic.right}</button>
        <button class="fblk-btn" type="button" data-act="soft" aria-label="Soft drop" title="Soft drop (↓)">${ic.soft}</button>
        <button class="fblk-btn fblk-btn--drop" type="button" data-act="drop" aria-label="Hard drop" title="Hard drop (Space)">${ic.drop}</button>
      </div>
    </aside>
  </div>
  <p class="fblk-sr" data-status aria-live="polite"></p>
  <p class="fblk-hint"><span class="fblk-hint__k">Keys</span> <kbd class="kbd">←</kbd> <kbd class="kbd">→</kbd> move · <kbd class="kbd">↓</kbd> soft drop · <kbd class="kbd">Space</kbd> hard drop · <kbd class="kbd">↑</kbd>/<kbd class="kbd">X</kbd> rotate · <kbd class="kbd">Z</kbd> reverse · <kbd class="kbd">C</kbd> hold · <kbd class="kbd">P</kbd> pause</p>
</div>`;
}
