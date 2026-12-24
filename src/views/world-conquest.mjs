// View fragment: the HTML that goes inside `.game__panel` on /games/world-conquest/.
// Voronoi cells of 12 seeded points clipped to a 420x300 rectangle; neighbours are the cells
// that share an edge. Shared with the game script through data attributes only.
const T = [
  { n: 'Frostbay', p: [[0, 0], [94.7, 0], [106, 97.7], [0, 106.2]], x: 49.6, y: 52, a: [1, 4] },
  { n: 'North Ridge', p: [[94.7, 0], [216.6, 0], [204.6, 87], [108.3, 99.7], [106, 97.7]], x: 154.1, y: 45.1, a: [0, 2, 4, 5] },
  { n: 'Highland', p: [[216.6, 0], [315.1, 0], [324.6, 98.9], [320.8, 103.2], [216.9, 100.9], [204.6, 87]], x: 265.5, y: 52.4, a: [1, 3, 5, 6, 7] },
  { n: 'Eastwood', p: [[315.1, 0], [420, 0], [420, 97.1], [324.6, 98.9]], x: 369.7, y: 48.2, a: [2, 7] },
  { n: 'Westmarch', p: [[0, 193.6], [0, 106.2], [106, 97.7], [108.3, 99.7], [113.5, 195.3], [104.4, 204.7]], x: 57.3, y: 150.9, a: [0, 1, 5, 8, 9] },
  { n: 'Greenvale', p: [[113.5, 195.3], [108.3, 99.7], [204.6, 87], [216.9, 100.9], [215, 197.1], [209.7, 202.6]], x: 164.8, y: 145.5, a: [1, 2, 4, 6, 9, 10] },
  { n: 'Mistvale', p: [[215, 197.1], [216.9, 100.9], [320.8, 103.2], [319.2, 194.8], [319.1, 194.9]], x: 267.6, y: 149, a: [2, 5, 7, 10] },
  { n: 'Redstone', p: [[420, 97.1], [420, 203.1], [319.2, 194.8], [320.8, 103.2], [324.6, 98.9]], x: 370.9, y: 148.7, a: [2, 3, 6, 11] },
  { n: 'Dune Sea', p: [[99.3, 300], [0, 300], [0, 193.6], [104.4, 204.7]], x: 50, y: 249.1, a: [4, 9] },
  { n: 'Goldplain', p: [[216.8, 300], [99.3, 300], [104.4, 204.7], [113.5, 195.3], [209.7, 202.6]], x: 157.1, y: 250.5, a: [4, 5, 8, 10] },
  { n: 'Emberfield', p: [[314.8, 300], [216.8, 300], [209.7, 202.6], [215, 197.1], [319.1, 194.9]], x: 265.2, y: 247.1, a: [5, 6, 9, 11] },
  { n: 'Southcape', p: [[420, 203.1], [420, 300], [314.8, 300], [319.1, 194.9], [319.2, 194.8]], x: 367.7, y: 249.8, a: [7, 10] },
];
const d = (pts) => 'M' + pts.map(([x, y]) => `${x} ${y}`).join('L') + 'Z';

export default function view() {
  const paths = T.map((t, i) =>
    `<path class="wc-ter" data-wc-ter="${i}" data-name="${t.n}" data-nb="${t.a.join(' ')}" data-x="${t.x}" data-y="${t.y}" d="${d(t.p)}" tabindex="0" role="button" aria-label="${t.n}"><title>${t.n}</title></path>`
  ).join('');
  const hatch = T.map((t) => `<path class="wc-hatch" data-wc-hatch d="${d(t.p)}"/>`).join('');
  const badges = T.map((t, i) =>
    `<g class="wc-badge" data-wc-badge="${i}" transform="translate(${t.x} ${t.y})"><circle r="12.5"/><text text-anchor="middle" dy="0.36em">1</text></g>`
  ).join('');
  const labels = T.map((t) =>
    `<text class="wc-label" x="${t.x}" y="${t.y - 19}" text-anchor="middle">${t.n}</text>`
  ).join('');

  return `<div class="game g-world-conquest" data-game="world-conquest">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Territories</span><output class="stat__v t-num" data-wc-count aria-live="off">6/12</output></div>
      <div class="stat"><span class="t-label">Troops</span><output class="stat__v t-num" data-wc-troops aria-live="off">6</output></div>
      <div class="stat"><span class="t-label">Wins</span><span class="stat__v t-num" data-wc-wins>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-wc-new>New game</button>
    </div>
  </div>
  <div class="wc-stage">
    <svg class="wc-map" viewBox="0 0 420 300" role="group" aria-label="Conquest map of 12 territories. Blue flat areas are yours, hatched rust areas belong to the computer.">
      <defs>
        <pattern id="wc-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="wc-hatch-line" x1="1" y1="0" x2="1" y2="6"/></pattern>
        <clipPath id="wc-clip"><rect x="0" y="0" width="420" height="300" rx="12"/></clipPath>
      </defs>
      <g clip-path="url(#wc-clip)">
        <rect class="wc-paper" width="420" height="300"/>
        <g class="wc-land">${paths}</g>
        <g class="wc-hatches" aria-hidden="true">${hatch}</g>
        <g class="wc-labels" aria-hidden="true">${labels}</g>
        <g class="wc-badges" aria-hidden="true">${badges}</g>
      </g>
      <rect class="wc-frame" x="0.5" y="0.5" width="419" height="299" rx="11.5"/>
    </svg>
    <div class="wc-dice" data-wc-dice><span class="wc-dice__idle">Battle dice appear here</span></div>
    <div class="wc-bar">
      <p class="wc-msg" data-wc-msg aria-live="polite">Your turn. You have 3 troops to place.</p>
      <button class="btn btn--primary btn--sm" type="button" data-wc-act>Place 3 troops</button>
    </div>
  </div>
  <div class="wc-overlay" data-wc-overlay></div>
</div>`;
}
