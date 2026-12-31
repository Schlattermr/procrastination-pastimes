import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import App from './App';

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

const room = { show: vi.fn(), setStop: vi.fn(), setLeaders: vi.fn(), hover: vi.fn(), rest: vi.fn(), pick: vi.fn(() => '/solitaire'), dispose: vi.fn() };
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
  for (const name of ['Solitaire', 'Standoff', 'Blackjack', 'Poker']) {
    expect(screen.getByRole('link', { name: `Play ${name}` })).toBeInTheDocument();
  }
});

test('a cabinet opens its game, and the sound setting is remembered', async () => {
  open('/');
  fireEvent.click(screen.getByRole('button', { name: 'Sound off' }));
  expect(screen.getByRole('button', { name: 'Sound on' })).toBeInTheDocument();
  expect(localStorage.getItem('sound')).toBe('on');
  fireEvent.click(screen.getByRole('link', { name: 'Play Solitaire' }));
  expect(await screen.findByText('Moves: 0')).toBeInTheDocument();
});

test('the 3D arcade shows every machine with its best players, and flies to the one that is clicked', async () => {
  allow3D();
  createRoom.mockResolvedValue(room);
  open('/');
  expect(await screen.findByText('casey')).toBeInTheDocument();
  for (const name of ['Solitaire', 'Standoff', 'Blackjack', 'Poker']) {
    expect(screen.getByRole('link', { name: `Play ${name}` })).toBeInTheDocument();
  }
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
  for (const [i, name] of ['Solitaire', 'Standoff', 'Blackjack', 'Poker'].entries()) {
    fireEvent.click(screen.getAllByRole('button', { name: 'Rules' })[i]);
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
  responses['auth/login'] = [200, 'ok'];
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
