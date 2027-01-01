import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { GAMES } from '../src/games/catalog';

// All tests together may start or join at most 30 games a minute, which is the API's limit.
const baseURL = 'http://localhost:3000';
// Without the 3D room, which security.spec.js covers: drawing it without a graphics chip is slow
const flat = { cookies: [], origins: [{ origin: baseURL, localStorage: [{ name: 'settings', value: JSON.stringify({ room: 'off' }) }] }] };
test.use({ storageState: flat });

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });

  for (const { name, path } of GAMES.filter((game) => game.seats)) {
    test(`${name} starts against the computer and fits the screen`, async ({ page }) => {
      await page.goto(path);
      await page.getByRole('button', { name: 'Play solo' }).tap();
      await expect(page.getByRole('button', { name: 'Play solo' })).toBeHidden();
      await expect(page.getByRole('button', { name: 'Leave' })).toBeVisible();
      await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    });
  }
});

test('the homepage leads to a game, and its rules open and close', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Play Connect Four' }).click();
  await expect(page).toHaveURL(/connectfour/);
  await page.getByRole('button', { name: /rules/i }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('solitaire draws a card and takes it back', async ({ page }) => {
  await page.goto('/solitaire');
  await page.getByRole('button', { name: 'Draw', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Draw a card, 23 left' })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Draw a card, 24 left' })).toBeVisible();
});

test('2048 moves with the arrow keys and is still there after a reload', async ({ page }) => {
  await page.goto('/2048');
  const board = page.getByRole('img', { name: /^Row 1/ });
  const start = await board.getAttribute('aria-label');
  // One of two opposite directions always moves something
  await page.keyboard.press('ArrowLeft');
  await page.waitForLoadState('networkidle');
  await page.keyboard.press('ArrowRight');
  await expect(board).not.toHaveAttribute('aria-label', start);
  await page.waitForLoadState('networkidle');

  const before = await board.getAttribute('aria-label');
  await page.reload();
  await expect(board).toHaveAttribute('aria-label', before);
});

test('two friends play Connect Four from an invite to the end', async ({ browser }) => {
  const [host, guest] = await Promise.all([1, 2].map(async () => (await browser.newContext({ baseURL, storageState: flat })).newPage()));
  await host.goto('/connectfour');
  await host.getByLabel('Your name').fill('Ana');
  await host.getByRole('button', { name: 'Host a game' }).click();
  const link = new URL(await host.getByLabel('Invite link').inputValue());

  const seenByGuest = [];
  guest.on('response', async (response) => response.url().includes('/api/connectfour/') && seenByGuest.push(await response.text().catch(() => '')));
  await guest.goto(link.pathname + link.search);
  await guest.getByLabel('Your name').fill('Ben');
  const seat = host.waitForResponse((response) => /\/api\/connectfour\/\w{4}\/[\w-]+$/.test(response.url()));
  await guest.getByRole('button', { name: /^Join game/ }).click();
  await expect(host.getByText('Ben')).toBeVisible();
  const { seatId } = await (await seat).json();
  await host.getByRole('button', { name: 'Start game' }).click();

  // Ana fills the first column, and Ben never gets four in a row. Anyone can have the first turn.
  const drop = (page, column) => page.getByRole('button', { name: `Column ${column},` }).click();
  await expect(host.getByRole('status')).toHaveText(/Your turn|Waiting for/);
  let anasTurn = (await host.getByRole('status').textContent()).startsWith('Your turn');
  for (let anas = 0, bens = 0; anas < 4; anasTurn = !anasTurn) {
    if (anasTurn) { await drop(host, 1); anas++; }
    else await drop(guest, 2 + (bens++ % 2));
  }
  await expect(host.getByRole('alert')).toContainText('You won!');
  await expect(guest.getByRole('alert')).toContainText('Ana won.');

  // Whoever knows a seat's id can play for it, so the other player must never get it
  expect(seenByGuest.length).toBeGreaterThan(0);
  expect(seenByGuest.join()).not.toContain(seatId);
  await Promise.all([host, guest].map((page) => page.context().close()));
});

test('a win is saved in the player\'s record', async ({ page }) => {
  const account = { username: `e2e-${randomUUID().slice(0, 8)}`, password: randomUUID() };
  const post = async (path, data) => {
    const response = await page.request.post(`/api/${path}`, { data });
    expect(response.ok(), `${path}: ${response.status()}`).toBe(true);
    return response;
  };
  await post('auth/register', account);
  await post('auth/login', account);

  // Remembering every card takes at most 23 turns, and 26 are allowed
  let room = await (await post('memory/solo', { computers: 0 })).json();
  const seen = new Map(); // The number on each card that was turned over and not taken
  const fresh = Array.from({ length: 24 }, (_, index) => index);
  const flip = async (index) => { room = await (await post(`memory/${room.code}/${room.seatId}/flip`, { index })).json(); };
  const partnerOf = (index) => [...seen.keys()].find((other) => other !== index && seen.get(other) === seen.get(index));

  while (!room.over) {
    const known = [...seen.keys()].find((index) => partnerOf(index) !== undefined);
    const first = known ?? fresh.shift();
    await flip(first);
    seen.set(first, room.game.pick.card.number);
    const second = partnerOf(first) ?? fresh.shift();
    await flip(second);
    const { cards, match } = room.game.turns.at(-1);
    seen.set(second, cards[1].card.number);
    if (match) [first, second].forEach((index) => seen.delete(index));
  }
  expect(room.winners).toEqual([0]);

  await page.goto('/record');
  await expect(page.getByRole('heading', { name: account.username })).toBeVisible();
  await expect(page.getByRole('row', { name: 'Memory Match 1 1' })).toBeVisible();
});
