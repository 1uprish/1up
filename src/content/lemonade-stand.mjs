export default {
  slug: 'lemonade-stand',
  status: 'live',
  category: 'idle',
  order: 2,
  name: 'Lemonade Stand',
  tagline: 'Fourteen days, one stand, a $350 target.',
  blurb: 'Buy stock, set your recipe and price, and ride the weather to a $350 profit in 14 days.',
  intro:
    'Lemonade Stand is a 14-day business sim you can finish in a few minutes. Each morning you buy cups, lemons, sugar and ice, decide what goes into every cup, and set your price. The weather sets demand and what regulars fancy. Open for business, read the daily takings, then plan tomorrow. Finish with at least $350 net profit; Next day moves on with no waiting in real time.',
  howTo: [
    'Read the weather and the regulars line. Hot days call for extra ice and less sugar; rainy days call for no ice and a sweeter cup.',
    'Set the recipe and price with the minus and plus buttons, then buy stock. The open button shows how many customers to expect, and warns you when your stock cannot cover them.',
    'Press Open for business, or hit N, to trade the day. The summary lists cups sold, customers who walked away, revenue, supply cost and day profit.',
    'Press Next day to plan again. After day 14 the campaign ends. Upgrades such as the Painted sign and Bulk buyer cost cash and count against net profit when you buy them.',
    'Example: on a sunny day regulars want 2 lemons, 2 tsp sugar and 2 ice cubes. At $2.00 a cup with stock for 36 cups, all 36 expected customers buy, taking $72.00 against $25.20 of supplies for a $46.80 day profit. Reach $350 net profit over 14 days to beat the target.',
  ],
  tips: [
    'Match the recipe to the weather. The exact mix regulars want is printed under the forecast every morning, and each step away from it costs you customers.',
    'Price near the sweet spot of about $1.65 to $2.00 once the recipe is right. Too high and the crowd thins quickly; too low and you sell out with little to show for it.',
    'Buy upgrades early. Bulk buyer cuts every supply bill by 20%, which is worth more than the sign on a busy day, and the $18 Painted sign usually pays for itself within a few days.',
  ],
  faq: [
    {
      q: 'How long is a campaign?',
      a: 'One campaign is 14 days and takes most players about five minutes, because Next day moves straight on with no waiting in real time. The target is $350 net profit; if you miss it, start a new campaign at any time.',
    },
    {
      q: 'How is profit worked out?',
      a: 'Each day adds revenue minus the cost of the supplies used in the cups you sold. Upgrades come out of profit when you buy them, so the campaign total is your true net profit. Leftover stock is not counted as profit, but it stays in your pantry for the next day.',
    },
    {
      q: 'Do the weather and customers change every campaign?',
      a: 'The first two days are always Sunny then Warm, and the remaining 12 days are shuffled from a fixed pool, so each campaign plays a little differently. Demand is worked out from the weather, the day, your recipe, your price and your upgrades, so the customer count shown before you open is exact.',
    },
    {
      q: 'Is there an endless mode or a second stand?',
      a: 'No. Each campaign is a single 14-day run with one stand, five weather types, four supplies, three upgrades and no endless mode. Your best campaign profit and any day in progress are saved in this browser.',
    },
  ],
  controls: [
    ['Open for business, then next day', ['N'], 'or press the main button'],
    ['Change price or recipe', ['Tab', 'Enter'], 'focus a minus or plus button, then press Enter or Space'],
    ['Buy stock and upgrades', ['Tab', 'Enter'], 'buttons show the cost and disable when cash is short'],
  ],
  meta: { players: '1 player', time: '5–8 min', offline: true },
  stageMax: '560px',
  js: 'games/lemonade-stand.js',
  css: 'games/lemonade-stand.css',
};
