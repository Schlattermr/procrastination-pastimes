// The machines of the arcade, from left to right. "topper" is the pixel art on a machine's roof. "slug" picks a machine's
// colors in app.css. "seats" is the fewest and most players of a game that people can play together. "cards" are the pictures on
// its screen: playing cards, dominoes, or tiles with pixel art or text. "friendsOnly" games have no computer players and no wins. In those that "listens", no music plays.
const CARD_GAMES = [
  {
    name: 'Anderson UNO', short: 'Anderson', slug: 'anderson', path: '/anderson', topper: 'house', seats: [2, 6],
    blurb: 'A family’s merciless house rules. Pile it on, jump in, swap hands, and don’t be the first to 1,000 points. For 1 to 6 players.',
    cards: [{ text: '+8', color: '#c81d25' }, { sprite: 'skull', color: '#171225' }, { text: '7', color: '#1c5fbd' }],
  },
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
    name: 'Hearts', slug: 'hearts', path: '/hearts', topper: 'hearts', seats: [4, 4],
    blurb: 'Dodge the hearts and the queen of spades. Always four players; the computer fills empty seats.',
    cards: [{ number: 13, suit: 2 }, { number: 12, suit: 3 }, { number: 1, suit: 2 }],
  },
];

const CASINO_GAMES = [
  {
    name: 'Blackjack', slug: 'blackjack', path: '/blackjack', topper: 'jack', seats: [2, 6],
    blurb: 'Beat the dealer to 21. Turn 500 chips into 1,000 alone, or out-earn up to 5 friends.',
    cards: [{ number: 1, suit: 3 }, { number: 11, suit: 2 }],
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

const BOARD_GAMES = [
  {
    name: 'Connect 4', slug: 'connectfour', path: '/connectfour', topper: 'four', seats: [2, 2],
    blurb: 'Drop your discs and line up four of them, against the computer or a friend.',
    cards: [{ sprite: 'disc', color: '#d92b2b' }, { sprite: 'disc', color: '#e59a00' }, { sprite: 'disc', color: '#d92b2b' }],
  },
  {
    name: 'Checkers', slug: 'checkers', path: '/checkers', topper: 'queen', seats: [2, 2],
    blurb: 'Jump over their pieces and get yours crowned, against the computer or a friend.',
    cards: [{ sprite: 'disc', color: '#171225' }, { sprite: 'queen', color: '#c81d25' }],
  },
  {
    name: 'Battleship', slug: 'battleship', path: '/battleship', topper: 'ship', seats: [2, 2],
    blurb: 'Hide your fleet, and find theirs first. Against the computer or a friend.',
    cards: [{ sprite: 'ship', color: '#33507a' }, { sprite: 'blast', color: '#d92b2b' }],
  },
  {
    name: 'Minesweeper', slug: 'minesweeper', path: '/minesweeper', topper: 'mine',
    blurb: 'Clear the field without setting off a mine. Three sizes, and the first try is always safe.',
    cards: [{ text: '1', color: '#1c5fbd' }, { sprite: 'mine', color: '#171225' }, { sprite: 'flag', color: '#c81d25' }],
  },
  {
    name: '2048', slug: 'twenty48', path: '/2048', topper: 'plus',
    blurb: 'Slide the tiles together, and double them all the way up to 2048.',
    cards: [{ text: '20', color: '#b5541c' }, { text: '48', color: '#8a5a00' }],
  },
];

const PARTY_GAMES = [
  {
    name: 'The Jury', short: 'Jury', slug: 'jury', path: '/jury', topper: 'gavel', seats: [3, 8], friendsOnly: true,
    blurb: 'Argue out loud about things that don’t matter, with a secret word to slip in. The rest of the room is the jury. For 3 to 8 friends.',
    cards: [{ sprite: 'gavel', color: '#8a4b1f' }, { sprite: 'question', color: '#2468d6' }, { sprite: 'hearts', color: '#d92b2b' }],
  },
  {
    name: 'Control Room', short: 'Control', slug: 'controlroom', path: '/controlroom', topper: 'jukebox', seats: [2, 8], friendsOnly: true,
    blurb: 'Keep a falling-apart arcade running together. One sees what’s wrong, one has the manual, one has the machine, so start shouting. For 2 to 8 friends.',
    cards: [{ sprite: 'jukebox', color: '#8440c4' }, { sprite: 'boot', color: '#8a4b1f' }, { sprite: 'blast', color: '#d92b2b' }],
  },
  {
    name: 'Scavenger Hunt', short: 'Hunt', slug: 'scavenger', path: '/scavenger', topper: 'camera', seats: [2, 8], friendsOnly: true,
    blurb: 'Run through the house with your camera: find colors, strange things, and what’s in each other’s close-ups. For 2 to 8 friends with phones.',
    cards: [{ sprite: 'camera', color: '#1c5fbd' }, { sprite: 'question', color: '#8440c4' }, { sprite: 'boot', color: '#1d8a4b' }],
  },
  {
    name: 'Volume Knob', short: 'Volume', slug: 'volumeknob', path: '/volumeknob', topper: 'knob', seats: [2, 8], friendsOnly: true, listens: true,
    blurb: 'Say it exactly as loud as you’re told, and steal snacks without waking the phone. For 2 to 8 friends with phones.',
    cards: [{ sprite: 'knob', color: '#b5541c' }, { sprite: 'speaker', color: '#2468d6' }],
  },
  {
    name: "Where's the Fridge?", short: 'Fridge', slug: 'fridge', path: '/fridge', topper: 'fridge', seats: [2, 8], friendsOnly: true,
    blurb: 'Close your eyes, spin around, and point your phone at the fridge. For 2 to 8 friends with phones.',
    cards: [{ sprite: 'fridge', color: '#1f7f95' }, { sprite: 'again', color: '#c4442c' }],
  },
  {
    name: 'The Baby', short: 'Baby', slug: 'thebaby', path: '/thebaby', topper: 'baby', friendsOnly: true, listens: true,
    blurb: 'One phone is a baby that sleeps in the room all evening. When it cries for you, drop everything. For 2 to 10 friends and one phone.',
    cards: [{ sprite: 'baby', color: '#2b6f9e' }, { sprite: 'speaker', color: '#d92b2b' }, { sprite: 'hearts', color: '#c9357f' }],
  },
];

const DOMINO_GAMES = [
  {
    name: 'Dominoes', slug: 'dominoes', path: '/dominoes', topper: 'domino', seats: [2, 4],
    blurb: 'Match the ends and be the first to run out of tiles. For 1 to 4 players.',
    cards: [{ domino: [6, 4] }, { domino: [4, 4] }, { domino: [4, 1] }],
  },
  {
    name: 'All Fives', slug: 'allfives', path: '/allfives', topper: 'five', seats: [2, 4],
    blurb: 'Dominoes in four directions. Score whenever the ends add up to a multiple of five. For 1 to 4 players.',
    cards: [{ domino: [5, 5] }, { domino: [5, 0] }],
  },
  {
    name: 'Mexican Train', slug: 'mexicantrain', path: '/mexicantrain', topper: 'train', seats: [2, 6],
    blurb: 'Build your train from the middle, and hop on everyone else’s when they get stuck. For 1 to 6 players.',
    cards: [{ domino: [9, 9] }, { domino: [9, 7] }, { domino: [7, 2] }],
  },
  {
    name: '42', slug: 'fortytwo', path: '/fortytwo', topper: 'star', seats: [4, 4], teams: true,
    blurb: 'The Texan game of bids, tricks and trumps, in two teams of two. The computer fills empty seats.',
    cards: [{ domino: [6, 4] }, { domino: [5, 5] }],
  },
];

// Every room has its own row of machines
export const ROOMS = [
  { name: 'Card Room', games: CARD_GAMES },
  { name: 'Casino', games: CASINO_GAMES },
  { name: 'Game Room', games: BOARD_GAMES },
  { name: 'Domino Room', games: DOMINO_GAMES },
  { name: 'Party Room', games: PARTY_GAMES },
];
export const GAMES = ROOMS.flatMap(({ games }) => games);

const ROOM_KEY = 'arcade-room';
const roomWith = (path) => ROOMS.findIndex(({ games }) => games.some((game) => game.path === path));
export const enterRoom = (index) => sessionStorage.setItem(ROOM_KEY, index);
// The room a page belongs to: the one with this game, or else the one the player was in last
export const roomOf = (path) => {
  const index = roomWith(path);
  if (index >= 0) return index;
  const last = Number(sessionStorage.getItem(ROOM_KEY));
  return ROOMS[last] ? last : 0;
};
