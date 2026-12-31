// The machines on the arcade floor, from left to right. "topper" is the pixel art on a machine's roof. "slug" picks a machine's
// colors in app.css. "seats" is the fewest and most players of a game that people can play together.
export const GAMES = [
  {
    name: 'Solitaire', slug: 'solitaire', path: '/solitaire', topper: 'spades',
    blurb: 'Classic Klondike, one card at a time, with undo.',
    cards: [{ number: 13, suit: 3 }, { number: 12, suit: 2 }, { number: 11, suit: 0 }],
  },
  {
    name: 'Crazy Eights', slug: 'crazyeights', path: '/crazyeights', topper: 'eight', seats: [2, 6],
    blurb: 'Match the suit or the number, and change everything with an eight. For 1 to 6 players.',
    cards: [{ number: 8, suit: 1 }, { number: 8, suit: 3 }, { number: 8, suit: 2 }],
  },
  {
    name: 'Standoff', slug: 'standoff', path: '/standoff', topper: 'joker', seats: [2, 6],
    blurb: 'Pick your battles against the computer, or 2 to 6 players on your network.',
    cards: [{ number: 1, suit: 2 }, { number: 14, suit: 4 }, { number: 7, suit: 3 }],
  },
  {
    name: 'Memory Match', slug: 'memory', path: '/memory', topper: 'question', seats: [1, 6],
    blurb: 'Turn over two cards and find the pairs, alone or with up to 6 players.',
    cards: [{ number: 12, suit: 2 }, { number: 12, suit: 1 }],
  },
  {
    name: 'Blackjack', slug: 'blackjack', path: '/blackjack', topper: 'jack', seats: [2, 6],
    blurb: 'Beat the dealer to 21. Turn 500 chips into 1,000 alone, or out-earn up to 5 friends.',
    cards: [{ number: 1, suit: 3 }, { number: 11, suit: 2 }],
  },
  {
    name: 'Hearts', slug: 'hearts', path: '/hearts', topper: 'hearts', seats: [4, 4],
    blurb: 'Dodge the hearts and the queen of spades. Always four players; the computer fills empty seats.',
    cards: [{ number: 13, suit: 2 }, { number: 12, suit: 3 }, { number: 1, suit: 2 }],
  },
  {
    name: 'Poker', slug: 'poker', path: '/poker', topper: 'king', seats: [2, 6],
    blurb: "Texas Hold'em for play chips, against the computer or 2 to 6 players on your network.",
    cards: [{ number: 11, suit: 2 }, { number: 12, suit: 2 }, { number: 13, suit: 2 }, { number: 1, suit: 2 }],
  },
  {
    name: 'Video Poker', slug: 'videopoker', path: '/videopoker', topper: 'bolt', seats: [2, 6],
    blurb: 'Hold your best cards and draw once. Turn 500 chips into 1,000 alone, or out-earn up to 5 friends.',
    cards: [{ number: 10, suit: 3 }, { number: 11, suit: 3 }, { number: 12, suit: 3 }, { number: 13, suit: 3 }],
  },
];
