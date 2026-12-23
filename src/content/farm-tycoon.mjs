export default {
  slug: 'farm-tycoon',
  status: 'live',
  category: 'tycoon',
  order: 4,
  name: 'Farm Tycoon',
  tagline: 'Plant, wait, harvest and grow the field.',
  blurb: 'Plant six crops, harvest for coins, upgrade the field and let crops grow while you are away.',
  intro:
    'Farm Tycoon is a slow-burn farming game on a grid of plots. Seeds cost coins, crops grow in real time and each harvest pays more than it cost. Six crops run from 15-second radishes to slow, valuable pumpkins. Upgrades add plots, speed up growing and lift sale prices. Crops keep growing while you are away, up to one hour at a time, and your first Pumpkin completes the seed tray.',
  howTo: [
    'Pick a seed from the seed tray, then tap an empty plot to plant it. Planting costs coins and a planted crop stays until it is harvested.',
    'Crops grow in real time. A growing plot shows the time left and a thin bar; when the bar fills, tap the plot or Harvest all to collect the sale price.',
    'Spend coins on three field upgrades: Clear land opens three more plots, Sprinklers make every crop grow 15% faster per level, including crops already planted, and Fertiliser adds 20% to sale prices per level.',
    'Crops keep growing while you are away, for up to 1 hour per absence. Anything longer than an hour does not count until you are back.',
    'Example: Radish seeds cost £5 and sell for £9 after 15 seconds. Four radishes from your starting £20 return £36, enough for a round of Lettuce.',
  ],
  tips: [
    'Plant radishes and lettuce while you are watching. Their short timers turn coins over quickly, so you can afford Clear land sooner.',
    'Plant Strawberries or Pumpkins before you leave. Long timers keep working while you are away, up to the 1 hour offline cap.',
    'Tap Harvest all after a break. It collects every finished plot in one go and reports the total in the status line.',
  ],
  faq: [
    {
      q: 'How long do crops keep growing offline?',
      a: 'Each absence grows crops for up to 1 hour of real time. If you are gone longer, the extra time is not applied and the remaining time waits for your next visit. Timing uses the clock on your device, with no network involved.',
    },
    {
      q: 'Do upgrades apply to crops already planted?',
      a: 'Clear land opens new plots straight away, Sprinklers speed up every crop on the clock, including ones already planted, and Fertiliser raises the sale price of every crop harvested after purchase.',
    },
    {
      q: 'Is my farm saved if I close the page?',
      a: 'Yes. Coins, plots, upgrades and the time of your last visit are stored in this browser, so growth carries on from the saved timestamps.',
    },
    {
      q: 'Can I remove a crop planted by mistake?',
      a: 'No. A planted crop stays until it is harvested. Check the highlighted seed in the seed tray before you tap an empty plot.',
    },
    {
      q: 'Is there a win condition?',
      a: 'Farm Tycoon is open ended. The one milestone is harvesting your first Pumpkin, which marks the seed tray as complete and shows a summary card. You can keep farming afterwards for as long as you like.',
    },
  ],
  controls: [
    ['Pick a seed', ['1', '–', '6'], 'or click / tap a seed button'],
    ['Plant or harvest', ['Enter', 'Space'], 'applies to the focused plot'],
    ['Harvest everything ready', ['H'], 'same as the Harvest all button'],
  ],
  meta: { players: '1 player', time: '3 min check-ins', offline: true },
  stageMax: '620px',
  js: 'games/farm-tycoon.js',
  css: 'games/farm-tycoon.css',
};
