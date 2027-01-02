import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { expect, test } from './test';

// Every move, with the names of what is sent along
const NEXT = { next: ['afterRound'] };
const TILES = { play: ['handIndex', 'end'], draw: [], ...NEXT };
const CHIPS = { hit: [], stand: [], double: [], split: [] };
const ROOMS = {
  battleship: { place: ['ships'], fire: ['cell'] },
  blackjacktable: { bet: ['bet'], ...CHIPS },
  checkers: { move: ['from', 'to'] },
  connectfour: { drop: ['column'] },
  crazyeights: { play: ['handIndex', 'suit'], draw: [], keep: [] },
  dominoes: TILES,
  allfives: TILES,
  fortytwo: { bid: ['amount'], trump: ['trump'], play: ['handIndex'], ...NEXT },
  hearts: { pass: ['handIndexes'], play: ['handIndex'] },
  andersonuno: { play: ['face', 'color', 'count', 'chosen', 'discard', 'target'], draw: [], ...NEXT },
  memory: { flip: ['index'] },
  controlroom: { repair: ['machine', 'fix'], alarm: ['button'], ...NEXT },
  mexicantrain: { play: ['handIndex', 'train'], draw: [], ...NEXT },
  jury: { go: ['stage'], object: [], vote: ['side', 'firstSaidIt', 'secondSaidIt'], ...NEXT },
  fridge: { other: [], point: ['turn', 'degrees'] },
  scavenger: { begin: ['afterRound'], scan: ['red', 'green', 'blue'], photo: ['photo'], judge: ['approved'], found: ['finder'], ...NEXT },
  volumeknob: { begin: ['afterRound'], speak: ['level'], sneak: [], escape: [], wake: ['turn'] },
  poker: { act: ['action', 'raiseTo'], next: ['afterHand'] },
  standoff: { play: ['handIndex'] },
  videopokertable: { deal: ['bet'], draw: ['held'] },
};
const ALONE = {
  baby: { start: 'baby', './start': ['names', 'needs', 'pace'], soothe: ['number'], finish: [] },
  blackjack: { start: 'blackjack', deal: ['bet'], ...CHIPS },
  minesweeper: { start: 'minesweeper/easy', open: ['cell'], flag: ['cell'] },
  solitaire: { start: 'solitaire', draw: [], move: ['from', 'cardIndex', 'to'], undo: [], finish: [] },
  twentyfortyeight: { start: 'twentyfortyeight', slide: ['direction'] },
  videopoker: { start: 'videopoker', deal: ['bet'], draw: ['held'] },
};
const JUNK = [
  -1, 0, 999, 2147483647, -2147483648, 1e30, 1.5, null, true, '', '-1', "'; DROP TABLE Users;--", 'x'.repeat(5000), {}, [], [-1, -1, -1], [0, 0, 0], [999, 1, 2],
  [null, null, null, null, null], Array(5).fill({ size: -1, cell: 999, across: true }), Array(5).fill({ size: 2147483647, cell: 2147483647, across: false }),
];

const sendJunk = async (api, path, moves) => {
  const broken = [];
  for (const [move, fields] of Object.entries(moves)) {
    for (const value of fields.length ? JUNK : [0]) {
      const response = await api.post(`/api/${path}/${move}`, { data: Object.fromEntries(fields.map((field) => [field, value])) });
      const text = await response.text();
      if (response.status() >= 500 || /Exception|\.cs\b/.test(text)) broken.push(`${move} ${JSON.stringify(value)?.slice(0, 80)}: ${response.status()} ${text.slice(0, 200)}`);
    }
  }
  return broken;
};

for (const [name, moves] of Object.entries(ROOMS)) {
  test(`${name} survives moves that make no sense`, async ({ api }) => {
    const room = await (await api.post(`/api/${name}/host`, { data: { name: 'Ana' } })).json();
    const seat = `${name}/${room.code}/${room.seatId}`;
    expect(await sendJunk(api, seat, moves), 'before the start').toEqual([]);
    const friends = ['jury', 'controlroom', 'fridge', 'scavenger', 'volumeknob'].includes(name) ? ['Ben', 'Cas'] : []; // The computer can't play these
    for (const friend of friends) await api.post(`/api/${name}/join/${room.code}`, { data: { name: friend } });
    const computers = friends.length ? 0 : ['hearts', 'fortytwo'].includes(name) ? 3 : 1;
    expect((await api.post(`/api/${seat}/start`, { data: { computers } })).status()).toBe(200);
    expect(await sendJunk(api, seat, moves), 'during the game').toEqual([]);
    expect((await api.get(`/api/${seat}`)).status()).toBe(200);
  });
}
for (const [name, { start, ...moves }] of Object.entries(ALONE)) {
  test(`${name} survives moves that make no sense`, async ({ api }) => {
    const { id } = await (await api.post(`/api/${start}`)).json();
    expect(await sendJunk(api, `${name}/${id}`, moves)).toEqual([]);
    expect((await api.get(`/api/${name}/${id}`)).status()).toBe(200);
  });
}

test('rooms refuse odd names and numbers of players', async ({ api }) => {
  for (const name of ['', 'x'.repeat(21), null]) expect((await api.post('/api/poker/host', { data: { name } })).status()).toBe(400);
  for (const computers of [-1, 0, 6, 2147483647]) expect((await api.post('/api/poker/solo', { data: { computers } })).status()).toBe(400);
});

test('games and logins survive a crash of the server', async ({ account, page, api }) => {
  test.slow();
  const PORT = 5015;
  const at = `http://localhost:${PORT}`;
  let server;
  const launch = async () => {
    server = spawn('dotnet', [fileURLToPath(new URL('../../Backend/BackendAPI/bin/Debug/net11.0/BackendAPI.dll', import.meta.url))], {
      cwd: fileURLToPath(new URL('../../Backend/BackendAPI', import.meta.url)),
      env: { ...process.env, ASPNETCORE_ENVIRONMENT: 'Development', ASPNETCORE_URLS: at },
      stdio: 'ignore',
    });
    await expect.poll(() => api.get(`${at}/api/auth/me`).then((response) => response.status()).catch(() => 0), { timeout: 30_000 }).toBe(200);
  };
  const crash = () => new Promise((resolve) => { server.once('exit', resolve); server.kill('SIGKILL'); });

  try {
    await launch();
    expect((await page.request.post(`${at}/api/auth/login`, { data: account })).status()).toBe(200);
    const { id } = await (await api.post(`${at}/api/minesweeper/easy`)).json();
    const before = await (await api.post(`${at}/api/minesweeper/${id}/open`, { data: { cell: 40 } })).json();
    const room = await (await api.post(`${at}/api/hearts/solo`, { data: { computers: 3 } })).json();
    await page.waitForTimeout(4500); // Games are saved every 2 seconds
    await crash();
    await launch();
    expect(await (await api.get(`${at}/api/minesweeper/${id}`)).json()).toEqual(before);
    expect((await (await api.get(`${at}/api/hearts/${room.code}/${room.seatId}`)).json()).game.hand).toEqual(room.game.hand);
    expect(await (await page.request.get(`${at}/api/auth/me`)).json()).toEqual({ username: account.username });
  } finally {
    await crash();
  }
});

test('a game can only be reached with its own id', async ({ api }) => {
  for (const name of Object.keys(ALONE)) expect((await api.get(`/api/${name}/${randomUUID()}`)).status()).toBe(404);
});
