// The machines on the arcade floor. "topper" is the pixel art on a machine's roof. "slug" picks a machine's colors in app.css.
export const GAMES = [
  {
    name: 'Solitaire', slug: 'solitaire', path: '/solitaire', topper: 'spades',
    blurb: 'Classic Klondike, one card at a time, with undo.',
    cards: [{ number: 13, suit: 3 }, { number: 12, suit: 2 }, { number: 11, suit: 0 }],
  },
  {
    name: 'Standoff', slug: 'standoff', path: '/standoff', topper: 'joker', players: true,
    blurb: 'Pick your battles against the computer, or 2 to 6 players on your network.',
    cards: [{ number: 1, suit: 2 }, { number: 14, suit: 4 }, { number: 7, suit: 3 }],
  },
  {
    name: 'Blackjack', slug: 'blackjack', path: '/blackjack', topper: 'jack',
    blurb: 'Beat the dealer to 21, and turn 500 chips into 1,000.',
    cards: [{ number: 1, suit: 3 }, { number: 11, suit: 2 }],
  },
  {
    name: 'Poker', slug: 'poker', path: '/poker', topper: 'king', players: true,
    blurb: "Texas Hold'em for play chips, against the computer or 2 to 6 players on your network.",
    cards: [{ number: 11, suit: 2 }, { number: 12, suit: 2 }, { number: 13, suit: 2 }, { number: 1, suit: 2 }],
  },
];
