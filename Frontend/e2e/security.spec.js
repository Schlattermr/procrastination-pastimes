import { randomUUID } from 'node:crypto';
import { GAMES } from '../src/games/catalog';
import { expect, note, test } from './test';

// Needs the API's database. Each run makes one new account.
const username = `e2e-${randomUUID().slice(0, 8)}`;
const password = randomUUID();

test('pages have the security headers', async ({ request }) => {
  const headers = (await request.get('/')).headers();
  expect(headers['content-security-policy']).toContain("default-src 'self'");
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['content-security-policy']).not.toMatch(/script-src|unsafe-eval/);
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('same-origin');
});

test.describe('with the 3D room', () => {
  test.use({ storageState: undefined });
  test('every page opens without errors or blocked content', async ({ context }) => {
    test.slow();
    const paths = ['/homepage', '/login', '/register', ...Object.values(GAMES).map((game) => game.path)];
    const problems = [];

    const openPages = async () => {
      const page = await context.newPage();
      page.on('pageerror', (error) => problems.push(`${page.url()}: ${error}`));
      page.on('console', (message) => message.type() === 'error' && problems.push(`${page.url()}: ${message.text()}`));
      while (paths.length > 0) {
        await page.goto(paths.shift());
        await expect(page.getByRole('heading').first()).toBeAttached();
        await page.waitForLoadState('networkidle');
      }
    };
    await Promise.all([1, 2, 3, 4].map(openPages)); // Four tabs at a time
    expect(problems).toEqual([]);
  });
});

test('registering logs in, and a copied cookie stops working after logging out', async ({ page, context, playwright, baseURL }) => {
  await page.goto('/register');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/homepage/);

  const [cookie, ...others] = await context.cookies();
  expect(others).toEqual([]);
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Strict' });

  const thief = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { Cookie: `${cookie.name}=${cookie.value}` } });
  expect(await (await thief.get('/api/auth/me')).json()).toEqual({ username });
  expect((await thief.get('/api/stats')).status()).toBe(200);
  await page.request.post('/api/auth/logout');
  expect(await (await thief.get('/api/auth/me')).json()).toEqual({ username: null });
  expect((await thief.get('/api/stats')).status()).toBe(401);
  await thief.dispose();
});

test('weak passwords, taken names and SQL in a name are refused', async ({ api: request }) => {
  const register = (data) => request.post('/api/auth/register', { data });
  expect((await register({ username: `${username}-2`, password: `${username}-2` })).status()).toBe(400);
  expect((await register({ username, password })).status()).toBe(400);
  expect((await register({ username: "x' OR 1=1--", password })).status()).toBe(400);
  expect((await request.post('/api/auth/login', { data: { username: `${username}' OR '1'='1`, password } })).status()).toBe(401);
});

test('other sites get no access to the API', async ({ request }) => {
  const response = await request.get('/api/auth/me', { headers: { Origin: 'https://example.com' } });
  expect(response.headers()['access-control-allow-origin']).toBeUndefined();
});

test('broken requests get no technical details', async ({ api: request }) => {
  const response = await request.post('/api/auth/login', { headers: { 'Content-Type': 'application/json' }, data: Buffer.from('{"username":') });
  expect(response.status()).toBe(400);
  expect(await response.text()).not.toMatch(/Exception|\.cs\b|   at /);
});

test('the browser is not told where the mines are', async ({ api: request }) => {
  const game = await (await request.post('/api/minesweeper/easy')).json();
  const { cells } = await (await request.post(`/api/minesweeper/${game.id}/open`, { data: { cell: 0 } })).json();
  expect(cells).toContain('closed');
  expect(cells).not.toContain('mine');
});

test('poker hides the other hands, and nobody can play without a seat', async ({ api: request }) => {
  const room = await (await request.post('/api/poker/solo', { data: { computers: 2 } })).json();
  expect(room.game.seats.map(({ cards }) => cards?.length ?? null)).toEqual([2, null, null]);
  expect((await request.get(`/api/poker/${room.code}/${room.seatId}`)).status()).toBe(200);
  expect((await request.get(`/api/poker/${room.code}/${randomUUID()}`)).status()).toBe(404);
  // A game against the computer can't be joined either
  expect((await request.post(`/api/poker/join/${room.code}`, { data: { name: 'Eve' } })).status()).toBe(404);
});

// Keep this last: nobody can log in from this address for a minute afterwards
test('guessing passwords is slowed down, also with a made-up address', async ({ request }) => {
  note('logins', 21);
  const statuses = [];
  for (let i = 0; i < 21; i++) {
    const response = await request.post('/api/auth/login', { headers: { 'X-Forwarded-For': `203.0.113.${i}` }, data: { username, password: `wrong-${i}` } });
    statuses.push(response.status());
  }
  expect(statuses.at(-1)).toBe(429);
});
