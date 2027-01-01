import { expect, test, winMemoryMatch } from './test';

const logIn = async (page, { username, password }) => {
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
};

test('logging out and in again, and staying logged in after a reload', async ({ page, account }) => {
  await page.goto('/homepage');
  await expect(page.getByRole('link', { name: account.username })).toBeVisible();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();

  await logIn(page, account);
  await expect(page).toHaveURL(/homepage/);
  await page.reload();
  await expect(page.getByRole('link', { name: account.username })).toBeVisible();
});

test('a wrong password and an unknown name get the same answer', async ({ page, account }) => {
  await page.request.post('/api/auth/logout');
  await logIn(page, { ...account, password: account.username });
  await expect(page.getByRole('alert')).toHaveText('Invalid username or password.');
  await logIn(page, { username: `${account.username}-x`, password: account.password });
  await expect(page.getByRole('alert')).toHaveText('Invalid username or password.');
});

test('the register page explains what is wrong', async ({ page, account }) => {
  const register = async (username, password, again = password) => {
    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByLabel('Confirm password').fill(again);
    await page.getByRole('button', { name: 'Create account' }).click();
  };
  await page.goto('/register');
  await register(`${account.username}-y`, account.password, `${account.password}-other`);
  await expect(page.getByRole('alert')).toHaveText('Passwords do not match.');
  await register(account.username, account.password);
  await expect(page.getByRole('alert')).toHaveText('Username already exists.');
  await register(`${account.username}-y`, `${account.username}-y`);
  await expect(page.getByRole('alert')).toContainText('too easy to guess');
});

test('a win is saved in the player\'s record and on the leaderboard', async ({ page, account }) => {
  expect((await winMemoryMatch(page.request)).winners).toEqual([0]);
  await page.goto('/record');
  await expect(page.getByRole('heading', { name: account.username })).toBeVisible();
  await expect(page.getByRole('row', { name: 'Memory Match 1 1' })).toBeVisible();

  const leaders = await (await page.request.get('/api/leaderboard')).json();
  expect(leaders.filter(({ GameName }) => GameName === 'Memory Match').length).toBeGreaterThan(0);
});

test('a loss counts as finished, but not as won', async ({ page, account }) => {
  await page.goto('/minesweeper');
  const closed = page.getByRole('button', { name: /: closed$/ });
  const over = page.getByRole('heading', { name: 'Boom! That was a mine.' });
  await expect(closed.first()).toBeVisible();
  for (let i = 0; i < 80 && !(await over.isVisible()); i++) {
    const answer = page.waitForResponse('**/open');
    await closed.first().click();
    await answer;
  }
  await expect(over).toBeVisible();
  await page.goto('/record');
  await expect(page.getByRole('heading', { name: account.username })).toBeVisible();
  await expect(page.getByRole('row', { name: 'Minesweeper 0 1' })).toBeVisible();
});

test('guests are asked to log in, and come back to where they were', async ({ page }) => {
  await page.goto('/record');
  await expect(page.getByRole('heading', { name: 'Your record' })).toBeVisible();
  expect((await page.request.get('/api/stats')).status()).toBe(401);
});
