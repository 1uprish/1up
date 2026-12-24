export default {
  slug: 'codenames', status: 'live', category: 'word', order: 17, name: 'Codenames',
  tagline: 'Two teams, one grid of words, one secret key.',
  blurb: 'The party word game for one device. Give clues out loud, tap the codenames and avoid the assassin.',
  intro: 'Codenames is the party word game played in teams on a single screen. Twenty-five codenames are laid out in a 5×5 grid, hiding nine red agents, eight blue agents, seven bystanders and one assassin. The spymaster gives a one-word clue and a number, then the team taps the words they think match. Find all your agents to win, but tap the assassin and your team loses on the spot. Pass the device between teams and spymasters.',
  howTo: [
    'Split into a red team and a blue team. Red starts. Each team picks a spymaster who can look at the key.',
    'The spymaster presses Show key to turn the key on, says one word and a number, for example “sea, two”, then presses Hide key before the guessers tap.',
    'Teammates tap the codenames they think match. A correct card stays revealed and the team may keep guessing, or press Pass turn; a wrong card ends the turn.',
    'Reveal all of your team’s agents to win. Tap the assassin and your team loses immediately.',
    'Example: the spymaster says “sea, two” because two of their agents are CRAB and WAVE. The team taps CRAB, which is correct, then guesses again.',
  ],
  tips: ['Spymasters: look for a clue that links two or more of your cards without also pointing at the assassin or the other team’s cards.', 'Guessers: if a guess is wrong, stop and think before tapping again. One bad tap ends the turn.', 'Keep the assassin in mind at all times. A clue that could mean the assassin is not worth the risk.'],
  faq: [{ q: 'How do we play on one device?', a: 'Keep the device in the middle. The spymaster toggles Show key when it is their turn, says the clue out loud, then turns the key off before the guessers tap.' }, { q: 'What happens on a wrong guess?', a: 'If you tap a bystander or the other team’s card, your turn ends and the other team becomes the active team. A correct card keeps your turn going.' }, { q: 'Can I play solo?', a: 'Codenames is a team game, so you need at least one other person. The game handles the grid, key, turns and scoring for you.' }],
  controls: [['Reveal a codename', ['Click', 'Tap'], 'guessers tap a word to turn it over'], ['Pass turn', ['Pass turn'], 'ends the team’s guessing and switches teams'], ['Show the key', ['Show key'], 'spymasters only; toggle before giving a clue'], ['New game', ['New game'], 'deals a fresh grid and key']],
  meta: { players: '4+ players', time: '10–20 min', offline: true }, stageMax: '460px', js: 'games/codenames.js', css: 'games/codenames.css',
};
