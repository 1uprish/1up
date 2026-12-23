// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'hidden-object',
  status: 'live',
  category: 'escape',
  order: 11,
  name: 'Hidden Object',
  tagline: 'Ten scenes, ten things to spot in each.',
  blurb: 'Find ten tucked-away items in each of ten drawn scenes. Hints ring one item, best times are saved.',
  intro:
    'Hidden Object is a calm spotting game across ten original scenes, from a cluttered study to a winter cabin. Each scene hides ten items drawn in the same colours as the furniture around them, so you have to look at shapes as well as colours. A count-up timer tracks each scene, hints ring one missing item for a small time penalty, and your best time for every scene is saved in this browser.',
  howTo: [
    'Pick a scene with the arrows or the scene menu. Every scene hides the same ten items listed under the picture.',
    'Tap an item in the scene when you spot it. A correct find is ringed and ticked off the list under the picture. On a keyboard, focus the scene, move the search ring with the arrow keys and press Enter or Space.',
    'Click Hint if you are stuck. It rings one missing item for a few seconds and adds 5 seconds to your time.',
    'Clear all ten items to finish the scene. Your best time for each scene is saved, and the next scene is one click away.',
    'Example: spot the brass key hidden along the bookshelf in the study, then tap it. Its row in the list is struck off.',
  ],
  tips: [
    'Work the edges first. Corners and shelf ends are where small items hide, and your eyes sweep them faster than the busy centre.',
    'Look for a familiar silhouette rather than a splash of colour. Each item shares its colour with the scene, so outline and size give it away.',
    'Hints cost 5 seconds each. One early hint on a stubborn scene is cheaper than two minutes of staring.',
  ],
  faq: [
    {
      q: 'How many scenes does Hidden Object have?',
      a: 'Ten, each with ten different items to find. Scenes are hand-built in SVG, so there are no photos or external images to load.',
    },
    {
      q: 'How do hints work?',
      a: 'Hint rings one item you have not found yet for about three seconds and adds 5 seconds to the scene timer. The number of hints you used appears on the result card.',
    },
    {
      q: 'Can I play with a keyboard?',
      a: 'Yes. Focus the scene and use the arrow keys to move the search ring, then press Enter or Space to search at the ring. Tab reaches the scene menu, Hint and Restart.',
    },
    {
      q: 'Is my progress saved?',
      a: 'Yes. Found items, timers, hints and your best time for every scene are stored in this browser, so you can close the page and pick the scene up later.',
    },
  ],
  controls: [
    ['Find an item', ['Click', 'Tap'], 'on the item in the scene'],
    ['Search with keyboard', ['←', '↑', '→', '↓', 'Enter', 'Space'], 'move the ring, then search'],
    ['Hint', ['Hint'], 'rings one missing item and adds 5 seconds'],
    ['Change scene', ['Scene menu'], 'arrow buttons either side of the menu'],
  ],
  meta: { players: '1 player', time: '1–3 min per scene', offline: true },
  stageMax: '560px',
  js: 'games/hidden-object.js',
  css: 'games/hidden-object.css',
};
