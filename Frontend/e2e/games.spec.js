import { GAMES as ALL } from '../src/games/catalog';
import { expect, test } from './test';

const GAMES = ALL.filter(({ friendsOnly }) => !friendsOnly); // rooms.spec.js plays those

const widthToSpare = (page) => page.evaluate(() => document.documentElement.clientWidth - document.documentElement.scrollWidth);
const start = async (page, { path, seats }) => {
  await page.goto(path);
  if (seats) await page.getByRole('button', { name: 'Play solo' }).click();
  await expect(page.getByRole('button', { name: seats ? 'Leave' : /New game|Undo/ }).first()).toBeVisible();
};

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });

  for (const game of GAMES) {
    test(`${game.name} starts and fits the screen, also sideways`, async ({ page }) => {
      await start(page, game);
      await expect(page.getByRole('heading', { level: 1, name: game.name })).toBeVisible();
      expect(await widthToSpare(page)).toBeGreaterThanOrEqual(0);
      await page.setViewportSize({ width: 667, height: 375 });
      expect(await widthToSpare(page)).toBeGreaterThanOrEqual(0);
    });
  }
});

// A robot that presses any button it may press. It plays badly, but nothing may break.
for (const game of GAMES) {
  test(`${game.name} can be played`, async ({ page }) => {
    test.slow();
    const problems = [];
    let moves = 0;
    page.on('pageerror', (error) => problems.push(String(error)));
    await start(page, game);
    page.on('response', (response) => {
      if (response.status() >= 500) problems.push(`${response.status()} ${response.url()}`);
      if (response.request().method() === 'POST' && response.ok()) moves++;
    });

    for (let step = 0; moves < 12 && step < (moves ? 60 : 400); step++) {
      const over = await page.evaluate(([random, labelled]) => {
        if (document.querySelector('.panel.result')) return true;
        const buttons = [...document.querySelectorAll('.machine .deck :is(button, [role=button]), .machine .screen :is(button, [role=button])')]
          .filter((button) => !button.disabled && button.getAttribute('aria-disabled') !== 'true');
        // Half the time one with a text, such as Ready or Draw, which would get lost among all the squares of a board
        const choices = labelled && buttons.some((button) => button.matches('.button')) ? buttons.filter((button) => button.matches('.button')) : buttons;
        choices[Math.floor(random * choices.length)]?.click();
        return false;
      }, [Math.random(), step % 2 === 0]);
      if (over) break;
      await page.waitForTimeout(150);
    }
    expect(moves).toBeGreaterThan(0);
    await expect(page.getByRole('heading', { level: 1, name: game.name })).toBeVisible();
    expect(problems).toEqual([]);
  });
}

test('solitaire draws a card and takes it back', async ({ page }) => {
  await page.goto('/solitaire');
  await page.getByRole('button', { name: 'Draw', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Draw a card, 23 left' })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Draw a card, 24 left' })).toBeVisible();
});

test('everyone gets the same solitaire deal of the day', async ({ page, newPlayer }) => {
  const other = await newPlayer();
  const deals = await Promise.all([page, other].map(async (window) => {
    const response = window.waitForResponse('**/api/solitaire/daily');
    await window.goto('/solitaire?daily=1');
    return (await (await response).json()).tableau;
  }));
  expect(deals[0]).toEqual(deals[1]);
});

test('2048 moves with the arrow keys and is still there after a reload', async ({ page }) => {
  await page.goto('/2048');
  const board = page.getByRole('img', { name: /^Row 1/ });
  const before = await board.getAttribute('aria-label');
  // One of two opposite directions always moves something
  await page.keyboard.press('ArrowLeft');
  await page.waitForLoadState('networkidle');
  await page.keyboard.press('ArrowRight');
  await expect(board).not.toHaveAttribute('aria-label', before);
  await page.waitForLoadState('networkidle');

  const after = await board.getAttribute('aria-label');
  await page.reload();
  await expect(board).toHaveAttribute('aria-label', after);
});

test('minesweeper keeps a game for each level', async ({ page }) => {
  await page.goto('/minesweeper');
  await page.getByRole('button', { name: 'Row 1, column 1: closed' }).click({ button: 'right' });
  await expect(page.getByRole('button', { name: 'Row 1, column 1: flag' })).toBeVisible();
  await page.getByLabel('Level').selectOption('hard');
  await expect(page.getByRole('button', { name: 'Row 1, column 1: closed' })).toBeVisible();
  await page.getByLabel('Level').selectOption('easy');
  await expect(page.getByRole('button', { name: 'Row 1, column 1: flag' })).toBeVisible();
});

for (const [path, api] of [['/anderson', 'houseofanderson'], ['/crazyeights', 'crazyeights']]) {
  test(`${path} has room for players with many cards and points`, async ({ page }) => {
    let roundOver = false;
    await page.route(`**/api/${api}/**`, async (route) => {
      const response = await route.fetch();
      const room = await response.json();
      room.game?.seats?.forEach((seat) => Object.assign(seat, { cards: 25, total: 1234, points: 310 }));
      if (api === 'houseofanderson' && room.game) room.game.pending = 11;
      if (roundOver) Object.assign(room.game, { roundOver, roundWinner: 0, turn: null });
      await route.fulfill({ response, json: room });
    });
    await page.goto(path);
    const opponents = page.getByLabel('Computer opponents');
    await opponents.selectOption(await opponents.locator('option').last().getAttribute('value'));
    await page.getByRole('button', { name: 'Play solo' }).click();
    await expect(page.getByText('25 cards').first()).toBeVisible();

    for (roundOver of api === 'houseofanderson' ? [false, true] : [false]) {
      if (roundOver) await expect(page.getByText('1234 pts (+310)').first()).toBeVisible();
      for (const [width, size] of [[1280, 'normal'], [1280, 'largest'], [700, 'normal'], [375, 'normal'], [375, 'largest'], [320, 'normal']]) {
        await page.setViewportSize({ width, height: 800 });
        await page.evaluate((text) => { document.documentElement.dataset.text = text; }, size);
        const tooWide = await page.locator('.seat').evaluateAll((seats) => seats.flatMap((seat) => {
          const { left, right } = seat.getBoundingClientRect();
          return [...seat.children].filter((child) => child.getBoundingClientRect().left < left || child.getBoundingClientRect().right > right).map((child) => child.textContent);
        }));
        expect(tooWide, `${width} wide, ${size} text`).toEqual([]);
        // On narrow screens, the number of cards to draw is right above what happened
        const badge = width < 600 && await page.locator('.house-pending').boundingBox({ timeout: 100 }).catch(() => null);
        if (badge) expect(badge.y + badge.height, `${width} wide, ${size} text`).toBeLessThanOrEqual((await page.locator('.house-news').boundingBox()).y);
      }
    }
  });
}
