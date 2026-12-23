export default {
  slug: 'memory-match', status: 'live', category: 'arcade', order: 11, name: 'Memory Match',
  tagline: 'Flip two, remember where they live.',
  blurb: 'Turn over pairs of cards and clear the board in as few moves as you can. A 4×4 warm-up or a 6×6 memory test.',
  intro: 'Memory Match is the card-flipping classic. Every card hides a symbol, and every symbol appears exactly twice. Turn over two cards at a time: a matching pair stays face up, a mismatch flips back. Clear the board in the fewest moves you can, on a quick 4×4 grid or a bigger 6×6 test.',
  howTo: [
    'Tap or click a card to turn it face up.',
    'Turn over a second card. If it matches the first, the pair stays face up; if not, both flip back after a moment.',
    'Remember where each symbol is and clear every pair to win.',
    'Switch between 4×4 and 6×6 from the size buttons. Each size keeps its own best score.',
    'Example: if you flip a star and then a moon, both turn back down. On your next turn, flip the matching star you remember.',
  ],
  tips: ['Start by flipping cards you have not seen yet rather than guessing at random.', 'When you find a pair you already know, clear it straight away so those squares stop cluttering your memory.', 'On 6×6, work in blocks of four cards so you always have a shortlist of known matches.'],
  faq: [{ q: 'Does the timer start straight away?', a: 'No. The clock starts on your first card flip and stops when the last pair is matched.' }, { q: 'Is my best score saved?', a: 'Yes. Best moves for each board size and any game in progress are saved in this browser.' }, { q: 'Can I play with a keyboard?', a: 'Yes. Tab to a card and press Enter or Space to flip it.' }],
  controls: [['Flip a card', ['Click', 'Tap'], 'or Tab to a card and press Enter / Space'], ['Change size', ['4×4', '6×6'], 'buttons above the board']],
  meta: { players: '1 player', time: '2–8 min', offline: true }, stageMax: '340px', js: 'games/memory-match.js', css: 'games/memory-match.css',
};
