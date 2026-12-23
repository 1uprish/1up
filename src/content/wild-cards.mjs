export default {
  slug: 'wild-cards',
  status: 'live',
  category: 'board',
  order: 14,
  name: 'Wild Cards',
  tagline: 'Match colour or symbol, shed your hand, pick a colour on Wilds.',
  blurb: 'A shedding card game against 2 or 3 bots. Match colour or symbol, play actions and pick a colour on Wilds.',
  intro:
    'Wild Cards is a shedding card game for one player against two or three bots. Match the top card by colour or by number or symbol, or play a Wild to choose a new colour. Skip, Reverse and Draw Two change who plays next. The first player to empty their hand wins the round. There are no points to add up, just wins to collect.',
  howTo: [
    'Tap a raised card in your hand, or tab to it and press Enter, to play it on the discard pile. It must match the current colour, or the number or symbol of the top card. A Wild can be played on anything.',
    'If you cannot play, or choose not to, press Draw card. If the card you draw can be played you may play it straight away, otherwise press Pass and your turn ends.',
    'Skip skips the next player, Reverse flips the order of play, Draw Two makes the next player draw two cards and lose their turn, and Wild lets you name the new colour.',
    'Empty your hand first to win the round. Undo returns to the start of your last turn, up to 3 times per game. The bot selector starts a new game with 2 or 3 bots.',
    'Example: the top card is Blue 7. You may play any blue card or any 7, such as Red 7, or a Wild. A Red Skip cannot be played unless red is the current colour.',
  ],
  tips: [
    'Save a Wild for the turn when it wins the game, or when your hand is stuck on one colour.',
    'Hold a Draw Two for when the next player is down to two cards. It costs them a turn and two cards at once.',
    'Count the colours in your hand before choosing a colour on a Wild. Pick the colour you can keep playing.',
  ],
  faq: [
    {
      q: 'What is in the deck?',
      a: '104 cards: four colours (Red, Gold, Teal and Blue), each with one 0, two each of 1 to 9, two Skip, two Reverse and two Draw Two, plus four Wild cards. There is no Draw Four, and Draw Two cards cannot be stacked.',
    },
    {
      q: 'Who plays first, and what can the opening card be?',
      a: 'You always play first against 2 or 3 bots, with 7 cards each. If the opening card is a Skip or Draw Two your first turn is skipped (you draw two for a Draw Two), and if it is a Reverse the order starts in reverse. A Wild is never used as the opening card.',
    },
    {
      q: 'Can I undo a play?',
      a: 'Yes, up to 3 times per game. Undo returns the table to the start of your last turn and cancels any bot moves that followed it. The count resets on a new game, and your remaining undos and undo history survive a reload.',
    },
    {
      q: 'What happens when the draw pile runs out?',
      a: 'The discard pile is shuffled back into the draw pile, keeping its top card in place. If no cards are left anywhere, the turn passes without a draw.',
    },
  ],
  controls: [
    ['Play a card', ['Tab', 'Enter'], 'or tap a raised card in your hand'],
    ['Draw or pass', ['D', 'P'], 'or use the Draw card and Pass buttons'],
    ['Choose a colour on a Wild', ['1', '–', '4'], 'Red, Gold, Teal, Blue; Esc cancels'],
    ['Undo / New game', ['U', 'N'], 'buttons sit on the panel'],
  ],
  meta: { players: '1 player vs 2–3 bots', time: '3–8 min', offline: true },
  stageMax: '560px',
  js: 'games/wild-cards.js',
  css: 'games/wild-cards.css',
};
