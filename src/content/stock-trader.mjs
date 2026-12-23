export default {
  slug: 'stock-trader',
  status: 'live',
  category: 'tycoon',
  order: 3,
  name: 'Stock Trader',
  tagline: 'Read the news, buy low, finish ahead.',
  blurb: 'Trade eight stocks across 30 days, follow the headlines and finish on £1,400 or more.',
  intro:
    'Stock Trader is a turn-based market game with eight fictional companies and £1,000 of starting cash. Each day brings a headline naming the company or sector expected to move at tomorrow\'s open. Buy and sell whole shares at today\'s price, advance the day when you are ready, and finish the 30-day run on £1,400 or more to hit the target.',
  howTo: [
    'You start with £1,000 cash and 30 trading days. The news strip shows the headline for tomorrow: it names a company or sector expected to move and the direction analysts expect.',
    'Buy or sell whole shares at today\'s price with the Buy and Sell buttons. Press 1 to 8 to select a stock, then B to buy one share or S to sell one. Cash plus the value of your shares is your portfolio value.',
    'Select Next day, or press N, to move the market. Prices open at the next day\'s level, shaped by the headline, each company\'s usual drift and ordinary market noise, then a fresh headline appears.',
    'On day 30 the button becomes Close market. Finish on £1,400 or more in final value to hit the target, a £400 profit on your £1,000. Your best result is saved in this browser.',
    'Example: a headline says BLU may rise tomorrow and the shares cost £12.80. Buy 10 shares for £128 before advancing, and if they open 6% higher your stake gains about £7.70.',
  ],
  tips: [
    'Headlines point to the next open, not the day after. Buy before you advance the day, then sell once the move has happened.',
    'Sector news moves two or three stocks at once. Check the tickers named in the headline and pick one your cash can buy in useful size.',
    'Keep some cash for quiet days. Market noise can push prices down as well as up, so sitting out a day without news is a valid move.',
  ],
  faq: [
    {
      q: 'Are these real shares?',
      a: 'No. The eight companies are fictional and prices come from a simple random model with news shocks. Nothing here is financial advice.',
    },
    {
      q: 'Can I trade after day 30?',
      a: 'No. Day 30 is the last session. Choose Close market to finish and see your result, then select New game to start a fresh 30-day run.',
    },
    {
      q: 'How reliable is the news?',
      a: 'A headline adds its expected move to the next day\'s price on top of normal market noise, so a strong forecast can still be softened or reversed. Sector news is smaller than company news.',
    },
    {
      q: 'Is progress saved if I reload?',
      a: 'Yes. The current day, prices, cash, shares and best result are kept in this browser. The market only moves when you select Next day, so a reload resumes where you stopped.',
    },
  ],
  controls: [
    ['Select a stock', ['1', '–', '8'], 'or click its Buy / Sell buttons'],
    ['Buy one share', ['B'], 'of the selected stock'],
    ['Sell one share', ['S'], 'of the selected stock'],
    ['Next day / sell all', ['N'], 'N advances the day, A sells every share'],
  ],
  meta: { players: '1 player', time: '5–10 min', offline: true },
  stageMax: '600px',
  js: 'games/stock-trader.js',
  css: 'games/stock-trader.css',
};
