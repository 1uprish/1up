export default {
  slug: 'idle-foundry',
  status: 'live',
  category: 'idle',
  order: 1,
  name: 'Idle Foundry',
  tagline: 'Mine ore, smelt bars, keep the furnaces burning.',
  blurb: 'Mine ore, smelt it into bars and hire a crew that keeps pouring metal while you are away.',
  intro:
    'Idle Foundry is a small incremental game about turning ore into bars. Strike the seam by hand, smelt ore into bars, then spend bars on handcarts, furnaces and upgrades that work on their own. The crew keeps smelting for up to 8 hours while the page is closed. Fulfil the 5,000 bar contract, then rebuild for ingots that speed up every run.',
  howTo: [
    'Press Mine ore, or hit M or Space, to dig ore. Smelt all turns every 2 ore into 1 bar the moment you press it.',
    'Spend bars on Handcarts to mine automatically and Furnaces to smelt without you. Both keep working while the page stays open.',
    'Open the Upgrades tab to sharpen your pick, speed up smelting and raise ore output. Every building and upgrade costs more each time you buy it.',
    'Close the page and the foundry keeps running for up to 8 hours. Come back to collect what the crew smelted while you were away.',
    'Example: a Handcart (10 bars) adds 1 ore/s and a Furnace (12 bars) smelts 1 ore/s, so the pair earns 0.5 bars every second with no clicking. Reach 5,000 bars in one run to fulfil the foundry contract, then use Rebuild to trade the run for ingots.',
  ],
  tips: [
    'Keep mining and smelting balanced. Bars per second are set by whichever side is slower, and the strip above the buttons names the bottleneck for you.',
    'Smelt all before you buy anything. Two ore become a bar instantly, so there is no reason to wait for the furnaces.',
    'Rebuild once you have at least 1,000 bars in the current run. Each ingot adds 10% to ore output and smelt speed, so the next run climbs faster.',
  ],
  faq: [
    {
      q: 'How does offline income work?',
      a: 'The foundry keeps mining and smelting at your current rates while the page is closed, using your device clock, for a maximum of 8 hours. When you return it shows the ore smelted and the bars earned, and you collect them with one press.',
    },
    {
      q: 'What does Rebuild reset?',
      a: 'Rebuild resets your bars, ore, buildings and upgrades. You keep every ingot and your lifetime totals, and the contract stays fulfilled. The ingots you gain are based on the bars you smelted in that run: 1,000 bars gives 1, 4,000 gives 2, 9,000 gives 3.',
    },
    {
      q: 'How many buildings and upgrades are there?',
      a: 'Six buildings (three that mine ore and three that smelt it) and three upgrades with up to twelve levels each. The contract target is 5,000 bars in a single run.',
    },
    {
      q: 'Can I lose progress?',
      a: 'There is no way to lose. Progress saves in this browser after every purchase, every few seconds and whenever you leave the page. Rebuild is the only reset, and it never touches your ingots.',
    },
  ],
  controls: [
    ['Mine ore', ['M', 'Space'], 'or click Mine ore'],
    ['Smelt all ore', ['S'], 'every 2 ore becomes 1 bar'],
    ['Buy an item', ['1', '–', '6'], 'on the open tab'],
    ['Tabs and rebuild', ['B', 'U', 'R'], 'B buildings, U upgrades, R rebuild'],
  ],
  meta: { players: '1 player', time: '5–20 min', offline: true },
  stageMax: '560px',
  js: 'games/idle-foundry.js',
  css: 'games/idle-foundry.css',
};
