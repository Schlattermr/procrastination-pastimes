import { AxeBuilder } from '@axe-core/playwright';
import { GAMES } from '../src/games/catalog';
import { expect, test } from './test';

test('the homepage leads to a game, and its rules open and close', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Play Four in a Row' }).click();
  await expect(page).toHaveURL(/fourinarow/);
  await page.getByRole('button', { name: /rules/i }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Procrastination Pastimes' })).toBeVisible();
});

test('someone who registers can read the terms without losing what they typed', async ({ page, context }) => {
  await page.goto('/register');
  await page.getByLabel('Username').fill('someone');
  const opened = context.waitForEvent('page');
  await page.getByRole('link', { name: 'terms' }).click();
  await expect((await opened).getByRole('heading', { level: 1, name: 'Terms of use' })).toBeVisible();
  await expect(page.getByLabel('Username')).toHaveValue('someone');
});

test('the policies fit a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/homepage');
  for (const name of ['Privacy', 'Terms', 'Refunds']) {
    await page.getByRole('link', { name, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: new RegExp(name.slice(0, -1)) })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await page.getByRole('button', { name: 'Close' }).click();
  }
});

test('the settings lead to the policies from any page', async ({ page }) => {
  await page.goto('/solitaire');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Privacy' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('an unknown address goes to the homepage', async ({ page }) => {
  await page.goto('/no-such-page');
  await expect(page).toHaveURL(/homepage/);
});

test('settings are still there after a reload', async ({ page }) => {
  await page.goto('/homepage');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('radio', { name: 'Largest' }).check({ force: true });
  await page.getByRole('switch', { name: /Movement/ }).uncheck({ force: true });
  await page.getByRole('button', { name: 'Done' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-text', 'largest');
  await expect(page.locator('html')).toHaveClass(/calm/);
});

test('a device that asks for less motion gets it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/homepage');
  await expect(page.locator('html')).toHaveClass(/calm/);
});

test('a game goes on when the connection comes back', async ({ page }) => {
  await page.route('**/api/solitaire', (route) => route.abort());
  await page.goto('/solitaire');
  await expect(page.getByRole('status')).toHaveText("Can't reach the game server. Trying again…");
  await page.unroute('**/api/solitaire');
  await expect(page.getByRole('button', { name: 'Draw', exact: true })).toBeVisible({ timeout: 10_000 });
});

test('a tablet and a large screen show the homepage without scrolling sideways', async ({ page }) => {
  for (const [width, height] of [[320, 568], [768, 1024], [1920, 1080], [3840, 2160]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/homepage');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${width} wide`).toBeLessThanOrEqual(0);
  }
});

// Checks such as enough contrast, and names for everything a screen reader comes across
for (const path of ['/homepage', '/login', '/register', '/record', '/privacy', '/terms', '/refunds', ...GAMES.map((game) => game.path)]) {
  test(`${path} has no serious accessibility problems`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); // Colors can't be judged while they fade in
    await page.goto(path);
    const solo = page.getByRole('button', { name: 'Play solo' });
    await page.waitForLoadState('networkidle');
    if (await solo.isVisible()) {
      await solo.click();
      await expect(solo).toBeHidden();
    }
    const { violations } = await new AxeBuilder({ page }).analyze();
    const serious = violations.filter(({ impact }) => ['serious', 'critical'].includes(impact));
    expect(serious.map(({ id, nodes }) => `${id}: ${nodes.slice(0, 3).map(({ html, any }) => `${html.slice(0, 160)} ${any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([]);
  });
}
