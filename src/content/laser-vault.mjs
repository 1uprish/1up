// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'laser-vault',
  status: 'live',
  category: 'escape',
  order: 13,
  name: 'Laser Vault',
  tagline: 'Turn the mirrors. Light the crystal.',
  blurb: 'Rotate mirrors to steer a laser into the crystal across 40 vaults, with blockers and splitters later on.',
  intro:
    'Laser Vault is a light-routing puzzle with 40 hand-checked vaults. Each vault hides mirrors that turn in quarter circles, and a laser that leaves its emitter in a straight line until a mirror bends it. Turn the mirrors until the beam reaches the crystal. Early vaults need two or three turns, then blockers and fixed beam splitters arrive, and the last vaults split the light into two racing beams. Progress and fewest-rotation records are saved in this browser.',
  howTo: [
    'Click or tap a mirror to turn it a quarter circle. Press Enter or Space on a focused mirror to do the same from the keyboard.',
    'Follow the orange beam. A mirror bends it at a right angle, and the beam stops when it leaves the board, meets a blocker, or reaches the crystal.',
    'Light the crystal to open the vault. Reset puts every mirror back to its starting angle, and solving a vault unlocks the next one, so all 40 can be reached in order from the vault menu.',
    'From vault 19 a flat dashed beam splitter appears: it bends one beam and lets a second beam continue straight through. Blockers stop a beam dead.',
    'Example: in vault 1 the laser enters from the right and meets one mirror. Turn it so the beam bends down into the crystal below.',
  ],
  tips: [
    'Work backwards from the crystal. Ask which direction the beam must arrive from, then place the last mirror before it in your head.',
    'A beam splays into two at every splitter. If one branch misses, look at the other branch before you change a mirror.',
    'If you lose track of a long path, press Reset. Fresh eyes on the starting angles usually spot the right mirror faster than another random turn.',
  ],
  faq: [
    {
      q: 'How many vaults are there?',
      a: '40 vaults, numbered 1 to 40. Each one was checked by a solver to have exactly one mirror arrangement that lights the crystal, so there is no guessing.',
    },
    {
      q: 'What do the beam splitters and blockers do?',
      a: 'A splitter is the flat dashed tile. It works like a mirror and also lets a second beam continue straight through, so the light branches into two beams. A blocker is the dark square: any beam that hits it stops.',
    },
    {
      q: 'Is my progress saved?',
      a: 'Yes. Your current vault, mirror angles, opened vaults and fewest-rotation record for every vault are stored in this browser, so a reload drops you back on the same board.',
    },
    {
      q: 'Do I have to solve vaults in order?',
      a: 'Vault 1 is open from the start, and each vault unlocks the next when you light its crystal. The vault menu lists everything you have unlocked so you can jump back at any time.',
    },
  ],
  controls: [
    ['Turn a mirror', ['Click', 'Tap'], 'or focus it and press Enter or Space'],
    ['Reset the vault', ['Reset'], 'puts every mirror back to its starting angle'],
    ['Change vault', ['Vault menu'], 'lists opened vaults and the next unlocked one'],
  ],
  meta: { players: '1 player', time: '5–20 min', offline: true },
  stageMax: '520px',
  js: 'games/laser-vault.js',
  css: 'games/laser-vault.css',
};
