export default {
  slug: 'coffee-shop',
  status: 'live',
  category: 'tycoon',
  order: 2,
  name: 'Coffee Shop',
  tagline: 'Take orders, pour fast, survive the week.',
  blurb: 'Serve eight coffee recipes to a queue of customers, buy upgrades and clear the £320 week.',
  intro:
    'Coffee Shop is a timed order game behind a small counter. Customers queue with one of eight drinks and a patience bar that drains while they wait. Tap the matching recipe before they give up, collect the price plus a tip for speed, and spend your profit on upgrades between days. Seven days, one target: £320 profit.',
  howTo: [
    'Select Open day to start the clock. Customers arrive at the counter with a drink order and a patience bar. The customer at the front is marked Next.',
    'Tap the recipe that matches the front customer, or press its number key from 1 to 8. A wrong drink costs that customer time and pays nothing. If patience reaches zero, they walk out and your streak resets.',
    'Serve quickly for a bigger tip: £2 extra while patience is at 80% or more, £1 above 40%, and nothing below that. Each day lasts 35 seconds and later days bring customers a little faster.',
    'Between days, spend profit on the Grinder, Tip jar, Loyalty card or Pastry case, then open the next day. Finish day 7 with £320 or more profit to clear the week.',
    'Example: the front customer orders a Latte at £5. Press 4 straight away and you earn the £5 price plus a £2 tip, so profit rises by £7.',
  ],
  tips: [
    'Serve the front customer first, every time. A wrong tap drains patience on the person you need to keep.',
    'Buy the Tip jar early. An extra £1 on every order adds up across seven days, and the Grinder makes those tips easier to reach.',
    'When a patience bar drops below half, serve straight away instead of waiting for a full tip. A small tip beats a walkout.',
  ],
  faq: [
    {
      q: 'How long does a week take?',
      a: 'Each day runs for 35 seconds and the week has seven days. After day 7 you can start a new week or keep trading in bonus days until profit reaches £320.',
    },
    {
      q: 'How is profit calculated?',
      a: 'Profit is money taken at the counter minus what you spend on upgrades. Upgrades are paid from profit, so buying one lowers the total until extra sales earn it back.',
    },
    {
      q: 'Does the shop run while the tab is closed?',
      a: 'No. The clock pauses when the tab is hidden and resumes from the same moment. The current day, queue and upgrades are saved in this browser.',
    },
    {
      q: 'What does the streak do?',
      a: 'The streak counts orders served in a row. A wrong drink does not break it, and it resets when a customer walks out or a day closes. Your best streak is shown on the week summary.',
    },
  ],
  controls: [
    ['Serve recipe', ['1', '–', '8'], 'or click / tap a recipe button'],
    ['Open the day', ['O'], 'when the shop is closed'],
    ['New week', ['New week'], 'button above the counter'],
  ],
  meta: { players: '1 player', time: '5–10 min', offline: true },
  stageMax: '600px',
  js: 'games/coffee-shop.js',
  css: 'games/coffee-shop.css',
};
