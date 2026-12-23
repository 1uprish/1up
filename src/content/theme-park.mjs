export default {
  slug: 'theme-park',
  status: 'live',
  category: 'tycoon',
  order: 1,
  name: 'Theme Park',
  tagline: 'Lay paths, open rides and fill the park.',
  blurb: 'Build paths, rides and stalls, connect them to the gate and clear three income goals.',
  intro:
    'Theme Park is a small grid builder with a simple rule: nothing earns until visitors can reach it. Run paths from the entrance gate in the bottom-left corner, then place rides and stalls beside them. Each open attraction adds coins and visitors every second. Upgrade your best earners, clear what no longer fits, and work through three scenarios at your own pace.',
  howTo: [
    'Pick a build tool, then tap or click a tile to place it. Paths cost £10 and must run from the entrance gate in the bottom-left corner.',
    'A ride or stall opens when it sits beside a connected path. Closed tiles are dashed and carry a warning badge. Tap a placed ride with its own tool selected to upgrade it, up to level 3.',
    'Open attractions add coins and visitors every second. Use the Clear tool to remove a ride or stall for a quarter of its build cost back, or a path for no refund.',
    'Meet both numbers in the scenario goal to clear it and unlock the next scenario. Choose Keep building on the result card to carry on without further goal checks.',
    'Example: place a Path beside the gate, a second Path next to it, then a Burger Stall beside that path. The stall opens and earns £2 a second from 2 visitors.',
  ],
  tips: [
    'Connect first, build second. A ride with no path earns nothing, so run a straight path from the gate before spending on big rides.',
    'Coasters and Ferris wheels pay back fastest once upgraded. Lift one busy corner to level 3 before spreading out across the grid.',
    'Use Clear on a cheap stall that blocks a path. A quarter of its cost back is better than a dead corner in a small park.',
  ],
  faq: [
    {
      q: 'Are visitors simulated one by one?',
      a: 'No. Visitors is the combined draw of your open attractions, and income is the sum of their takings. Both are added every second while the page is visible.',
    },
    {
      q: 'Does the park earn while the tab is closed?',
      a: 'No. The park pauses when the tab is hidden and resumes where you left off. Offline progress is only used in Farm Tycoon.',
    },
    {
      q: 'What carries over between scenarios?',
      a: 'Unlocked scenarios and cleared marks are kept in this browser. Each scenario starts a fresh park with its own starting coins.',
    },
    {
      q: 'Can I keep building after clearing a goal?',
      a: 'Yes. Pick Keep building on the result card and the park stays open with no further goal checks until you restart or switch scenario.',
    },
  ],
  controls: [
    ['Select a tool', ['1', '–', '8'], 'or click / tap a tool button'],
    ['Move around the park', ['←', '↑', '→', '↓'], 'when a tile has focus'],
    ['Build, upgrade or clear', ['Enter', 'Space'], 'applies the selected tool to the focused tile'],
    ['Restart scenario', ['New park'], 'button above the park'],
  ],
  meta: { players: '1 player', time: '3–8 min', offline: true },
  stageMax: '640px',
  js: 'games/theme-park.js',
  css: 'games/theme-park.css',
};
