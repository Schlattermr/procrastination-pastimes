import { randomInt, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test as base } from '@playwright/test';

export { expect } from '@playwright/test';
export const SITE = 'http://localhost:3000';
export const API = 'http://localhost:5013';

// Without the 3D room: drawing it without a graphics chip is slow
export const FLAT = { cookies: [], origins: [{ origin: SITE, localStorage: [{ name: 'settings', value: JSON.stringify({ room: 'off' }) }] }] };

// The API lets one address start 30 games and send 20 logins a minute, and all browsers here share theirs. So each test
// waits until there is room for what it may need. The times are in a file, since a failed test starts a new process.
const LIMITS = {
  games: { perMinute: 30, perTest: 10, url: /\/api\/(\w+\/(solo|host|join\/\w+)|solitaire(\/daily)?|minesweeper\/[a-z]+|blackjack|videopoker|twentyfortyeight)$/ },
  logins: { perMinute: 20, perTest: 6, url: /\/api\/auth\/(login|register|delete)$/ },
};
const FILE = fileURLToPath(new URL('../node_modules/.e2e-requests.json', import.meta.url));
const recent = () => {
  try {
    return JSON.parse(readFileSync(FILE, 'utf8')).filter(({ at }) => at > Date.now() - 61_000);
  } catch {
    return []; // The first run
  }
};
export const note = (kind, count = 1) => writeFileSync(FILE, JSON.stringify([...recent(), ...Array.from({ length: count }, () => ({ kind, at: Date.now() }))]));
const watch = (context) => context.on('request', (request) => {
  const kind = request.method() === 'POST' && Object.keys(LIMITS).find((name) => LIMITS[name].url.test(request.url()));
  if (kind) note(kind);
});

const newAccount = () => ({ username: `e2e-${randomUUID().slice(0, 8)}`, password: randomUUID() });
// Straight to the API, which believes a proxy on this computer about who is asking. So each has its own limits.
const fromElsewhere = () => ({ 'X-Forwarded-For': `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}` });

export const test = base.extend({
  storageState: async ({}, use) => use(FLAT), // eslint-disable-line no-empty-pattern
  pace: [async ({ context }, use) => {
    for (const [name, { perMinute, perTest }] of Object.entries(LIMITS)) {
      while (recent().filter(({ kind }) => kind === name).length > perMinute - perTest) await new Promise((resolve) => setTimeout(resolve, 500));
    }
    watch(context);
    await use();
  }, { auto: true, timeout: 90_000 }],

  // Opens a window for another player, with its own cookies and seat
  newPlayer: async ({ browser }, use) => {
    const contexts = [];
    await use(async () => {
      const context = await browser.newContext({ baseURL: SITE, storageState: FLAT });
      contexts.push(context);
      watch(context);
      return context.newPage();
    });
    await Promise.all(contexts.map((context) => context.close()));
  },

  // For requests without a page
  api: async ({ playwright }, use) => {
    const context = await playwright.request.newContext({ baseURL: API, extraHTTPHeaders: fromElsewhere() });
    await use(context);
    await context.dispose();
  },

  // Makes an account and logs this test's browser in
  account: async ({ page }, use) => {
    const account = newAccount();
    for (const action of ['register', 'login']) {
      const response = await page.request.post(`${API}/api/auth/${action}`, { data: account, headers: fromElsewhere() });
      if (!response.ok()) throw new Error(`${action}: ${response.status()} ${await response.text()}`);
    }
    await use(account);
  },
});

// Plays Memory Match alone. Remembering every card takes at most 23 turns, and 26 are allowed, so this always wins.
export const winMemoryMatch = async (request) => {
  const post = async (path, data) => (await request.post(`${API}/api/memory/${path}`, { data, headers: fromElsewhere() })).json();
  let room = await post('solo', { computers: 0 });
  const seen = new Map(); // The number on each card that was turned over and not taken
  const fresh = Array.from({ length: 24 }, (_, index) => index);
  const flip = async (index) => { room = await post(`${room.code}/${room.seatId}/flip`, { index }); };
  const partnerOf = (index) => [...seen.keys()].find((other) => other !== index && seen.get(other) === seen.get(index));

  while (!room.over) {
    const first = [...seen.keys()].find((index) => partnerOf(index) !== undefined) ?? fresh.shift();
    await flip(first);
    seen.set(first, room.game.pick.card.number);
    const second = partnerOf(first) ?? fresh.shift();
    await flip(second);
    const { cards, match } = room.game.turns.at(-1);
    seen.set(second, cards[1].card.number);
    if (match) [first, second].forEach((index) => seen.delete(index));
  }
  return room;
};
