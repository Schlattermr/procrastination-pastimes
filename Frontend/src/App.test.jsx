import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import App from './App';
import { GAMES, ROOMS } from './games/catalog';
import { layOut } from './games/dominoes/layout';
import { changeSettings, DEFAULTS } from './settings';

const solitaire = {
  id: 'game-1', stockCount: 24, discardCount: 0, discard: null, moves: 0, canUndo: false, canFinish: false, won: false,
  foundations: [0, 1, 2, 3].map(() => ({ count: 0, card: null })),
  tableau: [[{ number: 13, suit: 3 }], [null, { number: 12, suit: 2 }], [], [], [], [], []],
};
const standoff = {
  code: 'ABCD', seatId: 'seat-1', solo: true, you: 0, isHost: true,
  players: [
    { name: 'You', computer: false, away: false },
    { name: 'Computer', computer: true, away: false },
  ],
  over: false, winners: [],
  game: {
    hand: [{ number: 9, suit: 0 }, { number: 14, suit: 4 }], deckCount: 5, cardsInPlay: 54, pot: 0, turn: 0,
    table: [{ seat: 1, card: { number: 5, suit: 1 } }], lastRound: null, scores: [0, 0],
  },
};
const lobby = {
  ...standoff, solo: false, game: null,
  players: [{ name: 'casey', computer: false, away: false }, { name: 'sam', computer: false, away: false }],
};

const poker = {
  ...standoff,
  game: {
    handNumber: 1, handOver: false, bigBlind: 20, button: 0, board: [], pot: 30, turn: 0, log: [], yourHand: null,
    toCall: 10, currentBet: 20, canRaise: true, minRaise: 40, maxRaise: 1000,
    seats: [
      { chips: 990, bet: 10, folded: false, dealtIn: true, lastAction: 'Small blind', won: 0, handName: null, cards: [{ number: 1, suit: 3 }, { number: 13, suit: 3 }] },
      { chips: 980, bet: 20, folded: false, dealtIn: true, lastAction: 'Big blind', won: 0, handName: null, cards: null },
    ],
  },
};
const blackjack = {
  id: 'game-2', chips: 500, target: 1000, dealer: [], dealerTotal: null, hands: [], activeHand: null,
  canDouble: false, canSplit: false, won: false, lost: false,
};

const room = { enter: vi.fn(), show: vi.fn(), setStop: vi.fn(), leap: vi.fn(), setLeaders: vi.fn(), hover: vi.fn(), rest: vi.fn(), setQuality: vi.fn(), pick: vi.fn(() => '/solitaire'), dispose: vi.fn() };
const createRoom = vi.hoisted(() => vi.fn());
vi.mock('./arcade/room', () => ({ createRoom }));

// jsdom has no WebGL, so tests get the flat arcade floor unless they call this
const allow3D = () => {
  vi.stubGlobal('WebGL2RenderingContext', class {});
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ getExtension: () => null });
  Element.prototype.scrollTo = vi.fn();
};

let responses;
const reply = (status, data) => ({ ok: status < 400, status, text: async () => JSON.stringify(data), json: async () => data });

beforeEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  changeSettings(DEFAULTS);
  localStorage.clear();
  sessionStorage.clear();
  responses = {
    'auth/me': [200, { username: null }],
    leaderboard: [200, [{ GameName: 'Standoff', Username: 'casey', Wins: 3 }]],
    solitaire: [200, solitaire],
    blackjack: [200, blackjack],
    'poker/solo': [200, poker],
    'standoff/solo': [200, standoff],
    'standoff/host': [200, lobby],
  };
  vi.stubGlobal('fetch', vi.fn(async (url) => reply(...(responses[url.split('/api/')[1] ?? url] ?? [404, 'Not found']))));
});

const open = (path) =>
  render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);

const bodyOf = (path) => {
  const call = fetch.mock.calls.find(([url]) => url.endsWith(path));
  return call && JSON.parse(call[1].body);
};

test('the homepage shows every game and the leaderboard', async () => {
  open('/');
  expect(await screen.findByText('casey')).toBeInTheDocument();
  for (const { name } of GAMES) {
    expect(screen.getByRole('link', { name: `Play ${name}` })).toBeInTheDocument();
  }
});

test('a cabinet opens its game, and the sound setting is remembered', async () => {
  open('/');
  expect(screen.getByRole('button', { name: 'Sound', pressed: true })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Sound' }));
  expect(screen.getByRole('button', { name: 'Sound', pressed: false })).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem('settings')).muted).toBe(true);
  fireEvent.click(screen.getByRole('link', { name: 'Play Solitaire' }));
  expect(await screen.findByText('Moves: 0')).toBeInTheDocument();
});

test('the 3D arcade shows every machine with its best players, and flies to the one that is clicked', async () => {
  allow3D();
  createRoom.mockResolvedValue(room);
  open('/');
  expect(await screen.findByText('casey')).toBeInTheDocument();
  for (const { name, games } of ROOMS) {
    fireEvent.click(screen.getByRole('button', { name }));
    for (const game of games) expect(screen.getByRole('link', { name: `Play ${game.name}` })).toBeInTheDocument();
  }
  expect(room.enter).toHaveBeenLastCalledWith(3, 1);
  fireEvent.click(screen.getByRole('button', { name: 'Card Room' }));
  await waitFor(() => expect(room.show).toHaveBeenCalledWith({ kind: 'home' }, true));
  room.pick.mockReturnValue('/solitaire');
  fireEvent.click(screen.getByRole('heading', { name: 'Procrastination Pastimes' }));
  expect(await screen.findByText('Moves: 0')).toBeInTheDocument();
  expect(room.show).toHaveBeenLastCalledWith({ kind: 'game', slug: 'solitaire' }, false);
});

test('the flat arcade floor takes over when the 3D room fails to start', async () => {
  allow3D();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  createRoom.mockRejectedValue(new Error('no graphics'));
  open('/');
  expect(await screen.findByRole('heading', { name: 'Most wins' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Play Poker' })).toBeInTheDocument();
});

test('every game has a rules card, which rests the 3D room while it is open', async () => {
  allow3D();
  createRoom.mockResolvedValue(room);
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
  HTMLDialogElement.prototype.close = function close() { this.open = false; this.dispatchEvent(new Event('close')); };
  open('/');
  await waitFor(() => expect(room.show).toHaveBeenCalled());
  for (const { name, slug } of GAMES) {
    fireEvent.click(screen.getByRole('button', { name: ROOMS.find(({ games }) => games.some((game) => game.slug === slug)).name }));
    fireEvent.click(within(document.querySelector(`.stop.${slug}`)).getByRole('button', { name: 'Rules' }));
    expect(screen.getByRole('dialog', { name: `${name} rules` })).toHaveTextContent('Goal');
    expect(room.rest).toHaveBeenLastCalledWith(true);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(room.rest).toHaveBeenLastCalledWith(false);
  }
});

test('the rules can be read during a game', async () => {
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
  open('/solitaire');
  await screen.findByText('Moves: 0');
  fireEvent.click(screen.getByRole('button', { name: 'Rules' }));
  expect(screen.getByRole('dialog', { name: 'Solitaire rules' })).toHaveTextContent('Only a king');
});

test('registering also logs in', async () => {
  responses['auth/register'] = [200, 'ok'];
  responses['auth/login'] = [200, { username: 'casey' }];
  open('/register');
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'casey' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'made-up-pass' } });
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'made-up-pass' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
  expect(await screen.findByRole('button', { name: 'Log out' })).toBeInTheDocument();
});

test('solitaire moves a card by clicking it and then its destination', async () => {
  responses['solitaire/game-1/move'] = [200, { ...solitaire, moves: 1 }];
  open('/solitaire');
  fireEvent.click(await screen.findByRole('button', { name: 'Queen of hearts' }));
  fireEvent.click(screen.getByRole('button', { name: 'King of spades' }));
  expect(await screen.findByText('Moves: 1')).toBeInTheDocument();
  expect(bodyOf('/move')).toEqual({ from: 'tableau1', cardIndex: 1, to: 'tableau0' });
});

test('solitaire explains a rejected move', async () => {
  responses['solitaire/game-1/move'] = [400, 'no'];
  open('/solitaire');
  fireEvent.click(await screen.findByRole('button', { name: 'King of spades' }));
  fireEvent.click(screen.getByRole('button', { name: 'Queen of hearts' }));
  expect(await screen.findByText("That card can't go there.")).toBeInTheDocument();
});

test('solo standoff plays the chosen card and shows the round', async () => {
  responses['standoff/ABCD/seat-1/play'] = [200, {
    ...standoff,
    game: {
      ...standoff.game, table: [], turn: 0,
      lastRound: { number: 1, winner: 0, cardsWon: 2, plays: [{ seat: 1, card: { number: 5, suit: 1 } }, { seat: 0, card: standoff.game.hand[0] }] },
    },
  }];
  open('/standoff');
  fireEvent.click(await screen.findByRole('button', { name: 'Play solo' }));
  expect(await screen.findByText(/Your turn/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '9 of clubs' }));
  expect(await screen.findByText('You take 2 cards.')).toBeInTheDocument();
  expect(bodyOf('/play')).toEqual({ handIndex: 0 });
});

test('hosting a standoff game shows the code and lets the host start', async () => {
  responses['standoff/ABCD/seat-1/start'] = [200, { ...standoff, solo: false }];
  open('/standoff');
  fireEvent.change(await screen.findByLabelText('Your name'), { target: { value: 'casey' } });
  fireEvent.click(screen.getByRole('button', { name: 'Host a game' }));
  expect(await screen.findByText('ABCD')).toBeInTheDocument();
  expect(screen.getByText('sam')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Start game' }));
  expect(await screen.findByLabelText('Your hand')).toBeInTheDocument();
  expect(bodyOf('/start')).toEqual({ computers: 0 });
});

test('a window whose standoff game has ended goes back to the menu', async () => {
  sessionStorage.setItem('standoff-seat', 'GONE/old');
  open('/standoff');
  expect(await screen.findByRole('button', { name: 'Play solo' })).toBeInTheDocument();
  expect(sessionStorage.getItem('standoff-seat')).toBeNull();
});

test('poker hides opponents\' cards and sends the chosen raise', async () => {
  responses['poker/ABCD/seat-1/act'] = [200, {
    ...poker,
    game: { ...poker.game, handOver: true, turn: null, seats: [{ ...poker.game.seats[0], won: 60 }, { ...poker.game.seats[1], folded: true }] },
  }];
  open('/poker');
  fireEvent.click(await screen.findByRole('button', { name: 'Play solo' }));
  expect(await screen.findAllByLabelText('Face-down card')).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'Call 10' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Raise amount'), { target: { value: '63' } });
  fireEvent.click(screen.getByRole('button', { name: 'Raise to 60' }));
  expect(await screen.findByText('You win 60.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Deal next hand' })).toBeInTheDocument();
  expect(bodyOf('/act')).toEqual({ action: 'Raise', raiseTo: 60 });
});

test('blackjack deals the chosen bet and shows the result', async () => {
  const hand = { cards: [{ number: 10, suit: 0 }, { number: 9, suit: 0 }], total: 19, bet: 100, result: null };
  const dealt = { ...blackjack, chips: 400, dealer: [{ number: 10, suit: 1 }, null], hands: [hand], activeHand: 0 };
  responses['blackjack/game-2/deal'] = [200, dealt];
  responses['blackjack/game-2/stand'] = [200, {
    ...dealt, chips: 600, dealer: [{ number: 10, suit: 1 }, { number: 8, suit: 1 }], dealerTotal: 18, activeHand: null, hands: [{ ...hand, result: 'win' }],
  }];
  open('/blackjack');
  fireEvent.click(screen.getByRole('button', { name: 'Play solo' }));
  fireEvent.click(await screen.findByRole('button', { name: '100' }));
  fireEvent.click(screen.getByRole('button', { name: 'Deal' }));
  expect(await screen.findByLabelText('Face-down card')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Split' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Stand' }));
  expect(await screen.findByText('Win +100')).toBeInTheDocument();
  expect(screen.getByText('The dealer has 18.')).toBeInTheDocument();
  expect(bodyOf('/deal')).toEqual({ bet: 100 });
});

test('an expired solitaire game is replaced with a new one', async () => {
  localStorage.setItem('solitaire-game', 'old');
  open('/solitaire');
  await screen.findByText('Moves: 0');
  await waitFor(() => expect(localStorage.getItem('solitaire-game')).toBe('game-1'));
});

const stats = {
  dayStreak: 3, bestDayStreak: 5, wonToday: true,
  games: [{ game: 'Solitaire', wins: 4, finished: 4, fewestMoves: 118 }],
  achievements: [
    { name: 'On a roll', description: 'Win on 3 days in a row', progress: 3, goal: 3, isNew: true, isEarned: true },
    { name: 'High roller', description: 'Win 50 games', progress: 4, goal: 50, isNew: false, isEarned: false },
  ],
};

test('an invite link only asks for a name, and joins the lobby', async () => {
  responses['standoff/join/ABCD'] = [200, { ...lobby, isHost: false, you: 1 }];
  open('/standoff?join=ABCD');
  expect(screen.queryByRole('button', { name: 'Play solo' })).not.toBeInTheDocument();
  fireEvent.change(await screen.findByLabelText('Your name'), { target: { value: 'sam' } });
  fireEvent.click(screen.getByRole('button', { name: 'Join game ABCD' }));
  expect(await screen.findByText(/Waiting for the host/)).toBeInTheDocument();
  expect(bodyOf('/join/ABCD')).toEqual({ name: 'sam' });
  expect(localStorage.getItem('player-name')).toBe('sam');
});

test('the lobby shows a QR code only when other devices can reach the arcade', async () => {
  responses['standoff/host'] = [200, lobby];
  localStorage.setItem('player-name', 'casey');
  const { unmount } = open('/standoff');
  fireEvent.click(await screen.findByRole('button', { name: 'Host a game' }));
  expect(await screen.findByText(/only works in another window/)).toBeInTheDocument();
  expect(screen.queryByRole('img', { name: /QR code/ })).not.toBeInTheDocument();
  unmount();

  responses['standoff/ABCD/seat-1'] = [200, lobby];
  responses['/network-address'] = [200, { origin: 'http://192.168.1.20:3000' }];
  open('/standoff');
  expect(await screen.findByRole('img', { name: /QR code/ })).toBeInTheDocument();
  expect(screen.getByLabelText('Invite link')).toHaveValue('http://192.168.1.20:3000/standoff?join=ABCD');
});

test('the daily deal is kept apart from the ordinary game and shows what was earned', async () => {
  responses['auth/me'] = [200, { username: 'casey' }];
  responses['solitaire/daily'] = [200, { ...solitaire, id: 'daily-1', won: true, moves: 118 }];
  responses['solitaire/daily/scores'] = [200, [{ username: 'sam', moves: 101 }]];
  responses.stats = [200, stats];
  open('/solitaire?daily=1');
  expect(await screen.findByText('Daily deal')).toBeInTheDocument();
  expect(await screen.findByText('On a roll')).toBeInTheDocument();
  expect(screen.queryByText('High roller')).not.toBeInTheDocument();
  expect(await screen.findByText('101')).toBeInTheDocument();
  expect(localStorage.getItem('solitaire-daily-game')).toBe('daily-1');
  expect(localStorage.getItem('solitaire-game')).toBeNull();
});

test('players can look up their record', async () => {
  responses['auth/me'] = [200, { username: 'casey' }];
  responses.stats = [200, stats];
  open('/');
  fireEvent.click(await screen.findByRole('link', { name: 'casey' }));
  expect(await screen.findByText('Achievements (1 of 2)')).toBeInTheDocument();
  expect(screen.getByText('5 days')).toBeInTheDocument();
  expect(screen.getByText('4/50')).toBeInTheDocument();
});

const seats = (you, ...others) => ({ ...standoff, players: [{ name: 'You' }, ...others.map((name) => ({ name, computer: true }))], you });

test('crazy eights asks for a suit before playing an eight', async () => {
  const game = {
    hand: [{ card: { number: 8, suit: 2 }, fits: true }, { card: { number: 4, suit: 0 }, fits: false }], top: { number: 5, suit: 3 }, suit: 3,
    stockCount: 30, turn: 0, hasDrawn: false,
    seats: [{ cards: 2, last: null }, { cards: 5, last: { played: { number: 5, suit: 3 }, chosen: null, drew: true } }],
  };
  responses['crazyeights/solo'] = [200, { ...seats(0, 'Computer'), game }];
  responses['crazyeights/ABCD/seat-1/play'] = [200, { ...seats(0, 'Computer'), game: { ...game, turn: 1 } }];
  open('/crazyeights');
  fireEvent.click(await screen.findByRole('button', { name: 'Play solo' }));
  expect(await screen.findByText('Drew, then played the 5 of spades')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '4 of clubs' })); // Doesn't fit
  fireEvent.click(screen.getByRole('button', { name: '8 of hearts' }));
  expect(bodyOf('/play')).toBeUndefined();
  fireEvent.click(screen.getByRole('button', { name: 'diamonds' }));
  await waitFor(() => expect(bodyOf('/play')).toEqual({ handIndex: 0, suit: 1 }));
});

test('hearts passes exactly three cards, and always has three opponents', async () => {
  const hand = [2, 3, 4, 5].map((number) => ({ card: { number, suit: 2 }, allowed: false }));
  const game = {
    hand, handNumber: 1, passTo: 1, hasPassed: false, received: null, heartsBroken: false, turn: null, table: [], lastTrick: null,
    points: [0, 0, 0, 0], scores: [0, 0, 0, 0], lastHand: null, limit: 50,
  };
  responses['hearts/solo'] = [200, { ...seats(0, 'Computer 1', 'Computer 2', 'Computer 3'), game }];
  responses['hearts/ABCD/seat-1/pass'] = [200, { ...seats(0, 'Computer 1', 'Computer 2', 'Computer 3'), game: { ...game, passTo: null, turn: 0 } }];
  open('/hearts');
  fireEvent.click(await screen.findByRole('button', { name: 'Play solo' }));
  expect(bodyOf('/solo')).toEqual({ computers: 3 });
  expect(await screen.findByText('Choose three cards to give to Computer 1.')).toBeInTheDocument();
  for (const number of [2, 3, 4, 5]) fireEvent.click(screen.getByRole('button', { name: `${number} of hearts` }));
  fireEvent.click(screen.getByRole('button', { name: 'Pass 3 of 3' }));
  expect(await screen.findByText('You lead.')).toBeInTheDocument();
  expect(bodyOf('/pass')).toEqual({ handIndexes: [0, 1, 2] });
});

test('memory match shows what the computer turned over before the next turn', async () => {
  const queen = { number: 12, suit: 2 };
  const game = { taken: Array(24).fill(null), pick: null, turns: [], turnCount: 0, limit: null, scores: [0, 0], turn: 0 };
  responses['memory/solo'] = [200, { ...seats(0, 'Computer'), game: { ...game, pick: { index: 0, card: queen } } }];
  responses['memory/ABCD/seat-1/flip'] = [200, { ...seats(0, 'Computer'), game: {
    ...game, turnCount: 2, turns: [
      { number: 1, seat: 0, match: false, cards: [{ index: 0, card: queen }, { index: 1, card: { number: 3, suit: 0 } }] },
      { number: 2, seat: 1, match: false, cards: [{ index: 2, card: { number: 7, suit: 1 } }, { index: 3, card: { number: 9, suit: 1 } }] },
    ],
  } }];
  open('/memory');
  fireEvent.click(await screen.findByRole('button', { name: 'Play solo' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Card 2, face down' }));
  expect(await screen.findByText('You have no match.')).toBeInTheDocument();
  expect(screen.getByLabelText('3 of clubs')).toBeInTheDocument();
  expect(await screen.findByLabelText('7 of diamonds', {}, { timeout: 2000 })).toBeInTheDocument();
  expect(screen.queryByLabelText('9 of diamonds')).not.toBeInTheDocument();
  expect(await screen.findByLabelText('9 of diamonds', {}, { timeout: 2000 })).toBeInTheDocument();
  expect(await screen.findByText('Your turn. Turn over two cards.', {}, { timeout: 2000 })).toBeInTheDocument();
});

test('video poker replaces the cards that are not held', async () => {
  const hand = [{ number: 11, suit: 0 }, { number: 11, suit: 1 }, { number: 3, suit: 0 }, { number: 4, suit: 0 }, { number: 9, suit: 3 }];
  const game = { id: 'vp', chips: 450, target: 1000, bet: 50, hand, holding: true, handName: 'Jacks or better', paid: 0, prizes: [{ name: 'Jacks or better', pays: 1 }], won: false, lost: false };
  responses.videopoker = [200, { ...game, hand: [], holding: false, handName: null, chips: 500 }];
  responses['videopoker/vp/deal'] = [200, game];
  responses['videopoker/vp/draw'] = [200, { ...game, holding: false, paid: 50, chips: 500 }];
  open('/videopoker');
  fireEvent.click(screen.getByRole('button', { name: 'Play solo' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Deal' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Jack of clubs' }));
  fireEvent.click(screen.getByRole('button', { name: 'Jack of diamonds' }));
  fireEvent.click(screen.getByRole('button', { name: 'Draw 3' }));
  expect(await screen.findByText('Jacks or better! You win 50.')).toBeInTheDocument();
  expect(bodyOf('/draw')).toEqual({ held: [0, 1] });
});

test('the register page ticks off the password rules', async () => {
  open('/register');
  expect(screen.queryAllByText('(done)', { exact: false })).toHaveLength(0);
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'longname' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'LongName' } });
  expect(screen.getByText('At least 8 characters')).toHaveClass('met');
  expect(screen.getByText('Not your username')).not.toHaveClass('met');
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'green otter lamp' } });
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'green otter lamp' } });
  expect(screen.getByText('Not your username')).toHaveClass('met');
  expect(screen.getByText('The same in both boxes')).toHaveClass('met');
});

test('settings apply at once, are remembered, and can be reset', async () => {
  HTMLDialogElement.prototype.showModal ??= function showModal() { this.open = true; };
  open('/homepage');
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  fireEvent.click(screen.getByRole('switch', { name: /Four colors/ }));
  fireEvent.click(screen.getByRole('radio', { name: 'Largest' }));
  fireEvent.click(screen.getByRole('switch', { name: /Movement/ }));
  const page = document.documentElement;
  expect(page).toHaveClass('four-colors', 'calm');
  expect(page.dataset.text).toBe('largest');
  expect(JSON.parse(localStorage.getItem('settings'))).toMatchObject({ fourColors: true, text: 'largest', motion: false });
  fireEvent.click(screen.getByRole('button', { name: 'Reset all settings' }));
  expect(page).not.toHaveClass('four-colors');
  expect(page.dataset.text).toBe('normal');
});

test('the arrows in the 3D arcade go round at both ends', async () => {
  allow3D();
  createRoom.mockResolvedValue(room);
  open('/homepage');
  const previous = await screen.findByRole('button', { name: 'Previous' });
  const track = document.querySelector('.track');
  Object.defineProperty(track, 'clientWidth', { value: 100 });
  track.scrollTo = vi.fn();
  fireEvent.click(previous);
  expect(track.scrollTo).toHaveBeenLastCalledWith({ left: ROOMS[0].games.length * 100, behavior: 'instant' });
  expect(room.leap).toHaveBeenLastCalledWith(ROOMS[0].games.length);
  track.scrollLeft = ROOMS[0].games.length * 100;
  fireEvent.scroll(track);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(track.scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'instant' });
});

test('blackjack with friends has rounds instead of a goal, and plays at the same time', async () => {
  const seat = { chips: 1200, playing: true, bet: 0, hands: [], activeHand: null };
  const game = { round: 3, rounds: 10, betting: true, dealer: [], dealerTotal: null, canDouble: false, canSplit: false, seats: [seat, { ...seat, chips: 700, bet: 20 }] };
  const table = { ...lobby, game };
  const hand = { cards: [{ number: 10, suit: 0 }, { number: 6, suit: 1 }], total: 16, bet: 50, result: null };
  responses['blackjacktable/join/ABCD'] = [200, table];
  responses['blackjacktable/ABCD/seat-1'] = [200, table];
  responses['blackjacktable/ABCD/seat-1/bet'] = [200, { ...table, game: { ...game, betting: false, dealer: [{ number: 9, suit: 0 }, null], seats: [{ ...seat, chips: 1150, hands: [hand], activeHand: 0 }, { ...seat, hands: [{ ...hand, bet: 20 }] }] } }];
  open('/blackjack?join=ABCD');
  fireEvent.change(await screen.findByLabelText('Your name'), { target: { value: 'casey' } });
  fireEvent.click(screen.getByRole('button', { name: 'Join game ABCD' }));
  expect(await screen.findByText('Round 3 of 10')).toBeInTheDocument();
  expect(screen.queryByText(/Goal/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Bet' }));
  expect(await screen.findByText('Hit or stand?')).toBeInTheDocument();
  expect(screen.getByLabelText('Face-down card')).toBeInTheDocument();
  expect(bodyOf('/bet')).toEqual({ bet: 50 });
});

test('video poker with friends shows how they did, and waits for them', async () => {
  const hand = [1, 2, 3, 4, 5].map((number) => ({ number, suit: number % 4 }));
  const seat = { chips: 450, playing: true, finished: false, bet: 50, hand, holding: true, handName: null, paid: 0 };
  const table = { ...lobby, game: { round: 1, rounds: 10, prizes: [], seats: [seat, { ...seat, finished: true, holding: false, handName: 'Flush', paid: 300 }] } };
  responses['videopokertable/ABCD/seat-1'] = [200, table];
  responses['videopokertable/ABCD/seat-1/draw'] = [200, { ...table, game: { ...table.game, seats: [{ ...seat, finished: true, holding: false }, { ...seat }] } }];
  sessionStorage.setItem('videopokertable-seat', 'ABCD/seat-1');
  open('/videopoker');
  expect(await screen.findByText('Flush: +300')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Draw 5' }));
  expect(await screen.findByText('No prize this time. Waiting for sam…')).toBeInTheDocument();
});

test('finished games show who won, although nobody is next', async () => {
  const card = { number: 9, suit: 0 };
  const ended = { ...standoff, over: true, winners: [1] };
  responses['memory/ABCD/seat-1'] = [200, {
    ...ended, game: { taken: [{ turn: 1, seat: 1, card }, { turn: 1, seat: 1, card }], pick: null, turns: [], turnCount: 1, limit: null, scores: [0, 1], turn: null },
  }];
  responses['crazyeights/ABCD/seat-1'] = [200, {
    ...ended, game: { hand: [{ card, fits: false }], top: card, suit: 0, stockCount: 3, turn: null, hasDrawn: false, seats: [{ cards: 1, last: null }, { cards: 0, last: null }] },
  }];
  for (const game of ['memory', 'crazyeights']) {
    sessionStorage.setItem(`${game}-seat`, 'ABCD/seat-1');
    const { unmount } = open(`/${game}`);
    expect(await screen.findByRole('heading', { name: 'Computer won.' })).toBeInTheDocument();
    unmount();
  }
});

test('a page that breaks says so, and the rest of the arcade still works', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  responses.solitaire = [200, { ...solitaire, tableau: null }];
  open('/solitaire');
  expect(await screen.findByRole('heading', { name: 'Out of order' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Back to the arcade' }));
  expect(await screen.findByRole('link', { name: 'Play Solitaire' })).toBeInTheDocument();
});

test('the login closes with its button or Escape, and goes back to the game', async () => {
  open('/blackjack');
  for (const close of [() => fireEvent.click(screen.getByRole('button', { name: 'Close' })), () => fireEvent.keyDown(window, { key: 'Escape' })]) {
    fireEvent.click(screen.getByRole('link', { name: 'Log in' }));
    fireEvent.click(await screen.findByRole('link', { name: 'Create an account' }));
    expect(await screen.findByRole('heading', { name: 'Register' })).toBeInTheDocument();
    close();
    expect(await screen.findByRole('heading', { name: 'Blackjack' })).toBeInTheDocument();
  }
});

test('an invite replaces the game this window was still in', async () => {
  sessionStorage.setItem('standoff-seat', 'ABCD/seat-1');
  responses['standoff/ABCD/seat-1'] = [200, { ...standoff, over: true, winners: [0] }];
  responses['standoff/ABCD/seat-1/leave'] = [200, {}];
  responses['standoff/join/WXYZ'] = [200, { ...lobby, code: 'WXYZ', isHost: false, you: 1 }];
  open('/standoff?join=WXYZ');
  fireEvent.change(await screen.findByLabelText('Your name'), { target: { value: 'sam' } });
  fireEvent.click(screen.getByRole('button', { name: 'Join game WXYZ' }));
  expect(await screen.findByText(/Waiting for the host/)).toBeInTheDocument();
  expect(fetch.mock.calls.some(([url]) => url.endsWith('ABCD/seat-1/leave'))).toBe(true);
});

test('playing again fills the seats of people who left', async () => {
  sessionStorage.setItem('standoff-seat', 'ABCD/seat-1');
  responses['standoff/ABCD/seat-1'] = [200, { ...standoff, solo: false, over: true, winners: [0], players: [{ name: 'casey', computer: false, away: false }, { name: 'sam', computer: false, away: true }] }];
  open('/standoff');
  fireEvent.click(await screen.findByRole('button', { name: 'Play again' }));
  await waitFor(() => expect(bodyOf('/start')).toEqual({ computers: 1 }));
});

test('the doorway in the 3D arcade leads to the next room, and leaving a game goes back to its own', async () => {
  allow3D();
  createRoom.mockResolvedValue(room);
  open('/homepage');
  await waitFor(() => expect(room.show).toHaveBeenCalled());
  room.pick.mockReturnValue('room:1');
  fireEvent.click(screen.getByRole('heading', { name: 'Procrastination Pastimes' }));
  expect(room.enter).toHaveBeenLastCalledWith(1, 1);
  expect(screen.getByRole('link', { name: 'Play Blackjack' })).toBeInTheDocument();
  room.pick.mockReturnValue('room:2');
  fireEvent.click(screen.getByRole('heading', { name: 'Procrastination Pastimes' }));
  responses['minesweeper/easy'] = [200, minefield];
  fireEvent.click(await screen.findByRole('link', { name: 'Play Minesweeper' }));
  expect(await screen.findByText('Mines left: 1')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Arcade' }));
  expect(await screen.findByRole('button', { name: 'Game Room', pressed: true })).toBeInTheDocument();
});

const minefield = { id: 'mines-1', level: 'easy', columns: 2, cells: ['closed', 1, 'closed', 'closed'], minesLeft: 1, won: false, lost: false };
test('minesweeper opens cells, and flags them in flag mode', async () => {
  responses['minesweeper/easy'] = [200, minefield];
  responses['minesweeper/mines-1/flag'] = [200, { ...minefield, cells: ['flag', 1, 'closed', 'closed'], minesLeft: 0 }];
  responses['minesweeper/mines-1/open'] = [200, { ...minefield, cells: ['exploded', 1, 'closed', 'closed'], lost: true }];
  open('/minesweeper');
  fireEvent.click(await screen.findByRole('button', { name: 'Flag mode off' }));
  fireEvent.click(screen.getByRole('button', { name: 'Row 1, column 1: closed' }));
  expect(await screen.findByText('Mines left: 0')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Flag mode on' }));
  fireEvent.click(screen.getByRole('button', { name: 'Row 2, column 1: closed' }));
  expect(await screen.findByRole('heading', { name: 'Boom! That was a mine.' })).toBeInTheDocument();
  expect(bodyOf('/open')).toEqual({ cell: 2 });
});

test('2048 slides with the arrow keys and goes on after winning', async () => {
  const tiles = [{ id: 1, value: 1024, cell: 0 }, { id: 2, value: 1024, cell: 1 }];
  const start = { id: 'n-1', tiles, joined: [], score: 0, moves: 0, won: false, stuck: false };
  responses.twentyfortyeight = [200, start];
  responses['twentyfortyeight/n-1/slide'] = [200, { ...start, tiles: [{ id: 1, value: 2048, cell: 0 }], joined: [{ id: 2, value: 1024, cell: 0 }], score: 2048, won: true }];
  open('/2048');
  await screen.findByText('Best tile: 1024');
  fireEvent.keyDown(window, { key: 'ArrowLeft' });
  expect(await screen.findByRole('heading', { name: 'You made 2048!' })).toBeInTheDocument();
  expect(bodyOf('/slide')).toEqual({ direction: 'Left' });
  fireEvent.click(screen.getByRole('button', { name: 'Keep going' }));
  expect(screen.queryByRole('heading', { name: 'You made 2048!' })).not.toBeInTheDocument();
});

test('a domino that fits on both ends asks where to put it', async () => {
  const seat = { score: 0, tiles: 2, left: null, last: null };
  const game = {
    hand: [{ tile: [6, 4], ends: ['Left', 'Right'] }, { tile: [1, 0], ends: [] }], line: [[6, 5], [5, 4]], up: [], down: [], center: 0,
    round: 1, goal: 100, boneyard: 3, endTotal: 10, turn: 0, roundOver: false, lastRound: null, seats: [seat, seat],
  };
  responses['dominoes/solo'] = [200, { ...standoff, game }];
  responses['dominoes/ABCD/seat-1/play'] = [200, { ...standoff, game: { ...game, turn: 1 } }];
  open('/dominoes');
  fireEvent.click(await screen.findByRole('button', { name: 'Play solo' }));
  fireEvent.click(await screen.findByRole('button', { name: '6-4' }));
  fireEvent.click(screen.getByRole('button', { name: 'Play on the left' }));
  expect(await screen.findByText('Waiting for Computer…')).toBeInTheDocument();
  expect(bodyOf('/play')).toEqual({ handIndex: 0, end: 'Left' });
});

test('dominoes never lie on top of each other, however long the line gets', () => {
  let seed = 7;
  const random = (most) => { seed = (seed * 16807) % 2147483647; return seed % most; };
  for (let i = 0; i < 400; i++) {
    const arm = (length, from) => Array.from({ length }, () => { const tile = [from, random(3) ? (from + 1) % 7 : from]; [, from] = tile; return tile; });
    const fourWays = i % 2 === 0;
    const right = arm(random(14), 3);
    const left = arm(random(14), 3).map(([a, b]) => [b, a]).reverse();
    const game = { line: [...left, [3, 3], ...right], center: left.length, up: fourWays ? arm(random(8), 3) : [], down: fourWays ? arm(random(8), 3) : [] };
    const { tiles } = layOut(game, { narrow: i % 3 === 0, fourWays });
    expect(tiles).toHaveLength(game.line.length + game.up.length + game.down.length);
    tiles.forEach((a, n) => tiles.slice(n + 1).forEach((b) => {
      expect(a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01, `${i}: ${a.key} and ${b.key}`).toBe(true);
    }));
  }
});

test('house of anderson asks what a card needs, and warns about two reversing draw cards', async () => {
  sessionStorage.setItem('houseofanderson-seat', 'ABCD/seat-1');
  const seat = { cards: 3, isOut: false, total: 0, points: 0 };
  const red = { face: 'DrawFour', color: 'Red' };
  const wild = { face: 'WildDiscardAll', color: null };
  const reverse = { face: 'WildReverseDrawFour', color: null };
  const game = {
    live: true, round: 1, limit: 1000, top: { face: 'Five', color: 'Red' }, color: 'Red', pending: 0, stock: 90, clockwise: true, turn: 0, pickColor: false,
    hand: [{ card: red, count: 2, fits: true, jumps: false }, { card: wild, count: 1, fits: true, jumps: false }, { card: reverse, count: 2, fits: true, jumps: false }],
    roundOver: false, roundWinner: null, losers: [], seats: [seat, seat], events: [],
  };
  responses['houseofanderson/ABCD/seat-1'] = [200, { ...standoff, game }];
  responses['houseofanderson/ABCD/seat-1/play'] = [200, { ...standoff, game: { ...game, turn: 1 } }];
  open('/anderson');
  fireEvent.click(await screen.findByRole('button', { name: 'red draw 4, 2 of them' }));
  expect(screen.getByRole('button', { name: 'Play two' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'wild reverse draw 4, 2 of them' }));
  expect(screen.getByText(/two of these come back to you/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'wild discard all' }));
  expect(screen.getByText('Which color do you throw away?')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Blue' }));
  expect(screen.getByText('Which color comes next?')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Gold' }));
  await waitFor(() => expect(bodyOf('/play')).toEqual({ face: 'WildDiscardAll', color: null, count: 1, chosen: 'Gold', discard: 'Blue', target: null }));
});

test('house of anderson announces the last card', async () => {
  sessionStorage.setItem('houseofanderson-seat', 'ABCD/seat-1');
  const seat = { cards: 1, isOut: false, total: 0, points: 0 };
  responses['houseofanderson/ABCD/seat-1'] = [200, { ...standoff, game: {
    live: true, round: 1, limit: 1000, top: { face: 'WildReverseDrawFour', color: null }, color: 'Red', pending: 8, stock: 90, clockwise: true, turn: 0, pickColor: false,
    hand: [{ card: { face: 'Two', color: 'Blue' }, count: 1, fits: false, jumps: false }, { card: { face: 'Two', color: 'Gold' }, count: 1, fits: false, jumps: false }],
    roundOver: false, roundWinner: null, losers: [], seats: [{ ...seat, cards: 2 }, seat], events: [{ number: 4, seat: 1, kind: 'OneLeft', card: null, count: 0, other: null, color: null }],
  } }];
  open('/anderson');
  expect(await screen.findByText('Computer has one card left!')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Take 8' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Rules' }));
  expect(within(screen.getByRole('table')).getByText('15')).toBeInTheDocument();
});

test('partners win 42 together', async () => {
  sessionStorage.setItem('fortytwo-seat', 'ABCD/seat-1');
  const play = (seat, tile) => ({ seat, tile });
  responses['fortytwo/ABCD/seat-1'] = [200, {
    ...standoff, over: true, winners: [0, 2], players: ['You', 'Computer 1', 'Computer 2', 'Computer 3'].map((name, i) => ({ name, computer: i > 0, away: false })),
    game: {
      hand: [], handNumber: 9, dealer: 3, bids: [30, 0, 0, 0], highBid: 30, bidder: 0, bidding: false, mustBid: false, trump: 6, led: null, turn: null, table: [],
      lastTrick: { number: 40, plays: [play(0, [6, 6]), play(1, [6, 0]), play(2, [6, 1]), play(3, [5, 0])], winner: 0, points: 6 },
      points: [31, 2], marks: [7, 3], goal: 7, handOver: true, lastHand: { bidder: 0, bid: 30, made: true, team: 0, marks: 1 },
    },
  }];
  open('/fortytwo');
  expect(await screen.findByRole('heading', { name: 'You and Computer 2 won!' })).toBeInTheDocument();
});
