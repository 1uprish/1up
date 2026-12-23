export default {
  slug: 'bingo', status: 'live', category: 'board', order: 21, name: 'Bingo',
  tagline: 'Call the numbers, daub your card, chase a line.',
  blurb: 'A 75-ball bingo card and a caller. Daub each called number and be the first to complete a line: row, column or diagonal.',
  intro: 'Bingo puts a 75-ball card in your hand and the caller on the button. Each call draws a fresh number from B, I, N, G or O. Find it on your card and daub it. Complete any row, column or diagonal to shout bingo. The fewer calls it takes, the better your score, and the Auto button keeps the numbers coming hands-free.',
  howTo: [
    'Press Call next (or Space) to draw a number, or switch on Auto to call a new number every couple of seconds.',
    'Tap the called number on your card to daub it. The centre square is free from the start.',
    'If the number is not on your card, or has not been called yet, the tap is refused with a message.',
    'Complete any row, column or diagonal to win. Fewer calls means a better result.',
    'Example: if B-12 is called and your card has 12 in the B column, tap it to daub it. Fill a full row, column or diagonal to win.',
  ],
  tips: ['Keep an eye on how many numbers each line still needs. A line with one gap is worth watching closely.', 'Auto-call is handy, but manual calling gives you time to scan the card before the next number.', 'Columns are fixed: B is 1–15, I is 16–30, N is 31–45, G is 46–60 and O is 61–75, which makes scanning faster.'],
  faq: [{ q: 'What counts as a line?', a: 'Any full row, full column, or either diagonal: five squares. The centre square is free and counts for the N column and both diagonals.' }, { q: 'Can I play without pressing Call next?', a: 'Yes. Press Auto and a new number is called every couple of seconds until you switch it off or win.' }, { q: 'Is my card saved?', a: 'Yes. Your card, called numbers, daubs and call count are stored in this browser and restored after a reload.' }],
  controls: [['Call a number', ['Space'], 'or the Call next button'], ['Daub a square', ['Click', 'Tap'], 'on a called number'], ['Auto call', ['Auto'], 'toggle hands-free calling']],
  meta: { players: '1 player', time: '2–6 min', offline: true }, stageMax: '260px', js: 'games/bingo.js', css: 'games/bingo.css',
};
