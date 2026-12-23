export default function view() {
  const pads = [['Kick', 'Q', '●'], ['Snare', 'W', '◆'], ['Hi-hat', 'E', '▬'], ['Open hat', 'R', '▭'], ['Clap', 'A', '✳'], ['Tom', 'S', '▲'], ['Rim', 'D', '◇'], ['Crash', 'F', '✦']];
  return `<div class="game g-drum-kit" data-game="drum-kit">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-dk-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-dk-best>0</span></div>
      <div class="stat"><span class="t-label">Step</span><span class="stat__v t-num" data-dk-step>–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--primary btn--sm" type="button" data-dk-start>Start challenge</button>
      <button class="btn btn--secondary btn--sm" type="button" data-dk-stop hidden>Stop</button>
    </div>
  </div>
  <div class="dk-stage">
    <div class="dk-pads" data-dk-pads role="group" aria-label="Drum pads">
      ${pads.map(([name, key, glyph], i) => `<button class="dk-pad" type="button" data-pad="${i}" aria-label="${name} (${key})"><span class="dk-pad__glyph" aria-hidden="true">${glyph}</span><span class="dk-pad__name">${name}</span><kbd class="kbd">${key}</kbd></button>`).join('')}
    </div>
    <div class="dk-overlay" data-dk-overlay></div>
  </div>
  <p class="status" data-dk-status aria-live="polite"></p>
</div>`;
}
