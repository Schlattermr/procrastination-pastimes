import { expect, test } from './test';

const host = async (page, path, name) => {
  await page.goto(path);
  await page.getByLabel('Your name').fill(name);
  await page.getByRole('button', { name: 'Host a game' }).click();
  const link = new URL(await page.getByLabel('Invite link').inputValue());
  return { invite: link.pathname + link.search, code: link.searchParams.get('join') };
};
const accept = async (page, invite, name) => {
  await page.goto(invite);
  await page.getByLabel('Your name').fill(name);
  await page.getByRole('button', { name: /^Join game/ }).click();
};
const drop = (page, column) => page.getByRole('button', { name: `Column ${column},` }).click();

test('two friends play Four in a Row from an invite to the end, and again', async ({ page: ana, newPlayer }) => {
  const ben = await newPlayer();
  const { invite } = await host(ana, '/fourinarow', 'Ana');

  const seenByBen = [];
  ben.on('response', async (response) => response.url().includes('/api/fourinarow/') && seenByBen.push(await response.text().catch(() => '')));
  await accept(ben, invite, 'Ben');
  await expect(ana.getByText('Ben')).toBeVisible();
  const seatId = await ana.evaluate(() => sessionStorage.getItem('fourinarow-seat').split('/')[1]);
  await ana.getByRole('button', { name: 'Start game' }).click();

  // Ana fills the first column, and Ben never gets four in a row. Anyone can have the first turn.
  await expect(ana.getByRole('status')).toHaveText(/Your turn|Waiting for/);
  let anasTurn = (await ana.getByRole('status').textContent()).startsWith('Your turn');
  for (let anas = 0, bens = 0; anas < 4; anasTurn = !anasTurn) {
    if (anasTurn) { await drop(ana, 1); anas++; }
    else await drop(ben, 2 + (bens++ % 2));
  }
  await expect(ana.getByRole('alert')).toContainText('You won!');
  await expect(ben.getByRole('alert')).toContainText('Ana won.');

  // Whoever knows a seat's id can play for it, so the other player must never get it
  expect(seenByBen.length).toBeGreaterThan(0);
  expect(seenByBen.join()).not.toContain(seatId);

  await ana.getByRole('button', { name: 'Play again' }).click();
  await expect(ben.getByRole('status')).toHaveText(/Your turn|Waiting for/);
  await expect(ben.getByRole('button', { name: /^Column \d, empty/ })).toHaveCount(7);
});

test('a full or started game and a wrong code are refused', async ({ page: ana, newPlayer }) => {
  const [ben, eve] = [await newPlayer(), await newPlayer()];
  const { invite } = await host(ana, '/checkers', 'Ana');
  await accept(ben, invite, 'Ben');
  await expect(ben.getByText('Waiting for the host to start…')).toBeVisible();
  await accept(eve, invite, 'Eve');
  await expect(eve.getByRole('alert')).toHaveText('That game is full or has already started.');

  await eve.goto('/checkers');
  await eve.getByLabel('Game code').fill('0000');
  await eve.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(eve.getByRole('alert')).toHaveText("There's no game with that code.");
});

test('a player who reloads keeps their seat, and one who leaves is replaced', async ({ page: ana, newPlayer }) => {
  const ben = await newPlayer();
  const { invite } = await host(ana, '/standoff', 'Ana');
  await accept(ben, invite, 'Ben');
  await expect(ana.getByText('Ben')).toBeVisible();
  await ana.getByRole('button', { name: 'Start game' }).click();

  const hand = ben.getByRole('group', { name: 'Your hand' }).getByRole('button');
  await expect(hand.first()).toBeVisible();
  const seat = () => ben.evaluate(() => sessionStorage.getItem('standoff-seat'));
  const before = await seat();
  await ben.reload();
  await expect(hand.first()).toBeVisible();
  expect(await seat()).toBe(before);

  await ben.getByRole('button', { name: 'Leave game' }).click();
  await expect(ben.getByRole('button', { name: 'Host a game' })).toBeVisible();
  await expect(ana.getByRole('region', { name: 'Ben' })).toContainText('Away: computer is playing');
  // The computer plays for Ben, so Ana's card gets an answer. Both can still have captured nothing after a tie.
  const answer = ana.waitForResponse((response) => response.url().endsWith('/play'));
  await ana.getByRole('group', { name: 'Your hand' }).getByRole('button').first().click();
  expect((await (await answer).json()).game.lastRound).not.toBeNull();
});

test('two windows of one browser have their own seats', async ({ page: ana, context }) => {
  const { invite } = await host(ana, '/hiddenfleet', 'Ana');
  const ben = await context.newPage();
  await accept(ben, invite, 'Ben');
  await expect(ben.getByText('Ben (you)')).toBeVisible();
  await expect(ana.getByText('Ana (you)')).toBeVisible();
  await ana.getByRole('button', { name: 'Start game' }).click();

  // Ana's ships are ready and Ben's aren't, and neither hears where the other's are
  await ana.getByRole('button', { name: 'Ready' }).click();
  await expect(ana.getByText('Your fleet is ready. Waiting for Ben…')).toBeVisible();
  await ben.getByRole('button', { name: 'Ready' }).click();
  await expect(ana.getByRole('heading', { name: "Ben's waters" })).toBeVisible();
  await expect(ana.getByRole('group', { name: "Ben's waters" }).getByLabel(/ship/i)).toHaveCount(0);
});

test('four friends sit down for 42, two against two', async ({ page: ana, newPlayer }) => {
  const friends = await Promise.all([1, 2, 3].map(newPlayer));
  const { invite } = await host(ana, '/fortytwo', 'Ana');
  for (const [i, friend] of friends.entries()) await accept(friend, invite, ['Ben', 'Cas', 'Dee'][i]);
  await expect(ana.getByRole('heading', { name: 'Players (4 of 4)' })).toBeVisible();
  await ana.getByRole('button', { name: 'Start game' }).click();
  for (const page of [ana, ...friends]) await expect(page.getByRole('group', { name: 'Your tiles' }).locator('.domino')).toHaveCount(7);
});

const fits = async (pages) => {
  for (const page of pages) expect(await page.evaluate(() => document.documentElement.clientWidth - document.documentElement.scrollWidth)).toBeGreaterThanOrEqual(0);
};

test('three friends argue in Pointless Court, and the secret words stay secret', async ({ page: ana, newPlayer }) => {
  test.slow();
  const [ben, cas] = [await newPlayer(), await newPlayer()];
  const everyone = [ana, ben, cas];
  for (const page of everyone) await page.setViewportSize({ width: 375, height: 667 });
  const { invite } = await host(ana, '/pointlesscourt', 'Ana');
  await accept(ben, invite, 'Ben');
  await expect(ana.getByText('One more player has to join.')).toBeVisible();
  await expect(ana.getByRole('button', { name: 'Start game' })).toBeDisabled();
  await accept(cas, invite, 'Cas');
  await ana.getByRole('button', { name: 'Start game' }).click();

  for (let number = 1; number <= 6; number++) {
    const first = everyone[(number - 1) % 3];
    const second = everyone[(number + Math.floor((number - 1) / 3)) % 3];
    const juror = everyone.find((page) => page !== first && page !== second);
    await expect(juror.getByText(`Case ${number} of 6`)).toBeVisible();
    await expect(first.getByText('Your secret word')).toBeVisible();
    await expect(juror.getByText(/secret word/i)).toHaveCount(0);
    if (number === 1) {
      const views = await juror.evaluate(async () => (await fetch(`/api/pointlesscourt/${sessionStorage.getItem('pointlesscourt-seat')}`)).json());
      expect(views.game.sides.map(({ word }) => word)).toEqual([null, null]);
      await fits(everyone);
    }
    for (const speaker of [first, second]) {
      await speaker.getByRole('button', { name: 'Start my plea' }).click();
      await speaker.getByRole('button', { name: 'I rest my case' }).click();
    }
    // Ben gets every vote he can, and the others only from him
    await expect(juror.getByRole('button', { name: 'Vote', exact: true })).toBeDisabled();
    const vote = juror.getByRole('group', { name: 'Your vote' }).getByRole('button');
    await (juror === ben ? vote.first() : vote.filter({ hasText: 'Ben' })).click();
    if (juror !== ben) await juror.getByLabel(/^Ben said/).check();
    await juror.getByRole('button', { name: 'Vote', exact: true }).click();
    await expect(first.getByText('The jury has spoken.')).toBeVisible();
    if (number === 1) await fits(everyone);
    await juror.getByRole('button', { name: /Next case|Finish/ }).click();
  }
  await expect(ana.getByRole('alert').filter({ hasText: 'Ben won the most arguments!' })).toBeVisible();
  await expect(ben.getByRole('list', { name: 'Points' })).toContainText('You: 8');
  await ana.getByRole('button', { name: 'Play again' }).click();
  await expect(cas.getByText('Case 1 of 6')).toBeVisible();
});

test('three friends finish a shift of Kick the Jukebox, and then lose the power', async ({ page: ana, newPlayer }) => {
  test.slow();
  const everyone = [ana, await newPlayer(), await newPlayer()];
  for (const page of everyone) await page.setViewportSize({ width: 375, height: 667 });
  const { invite } = await host(ana, '/kickthejukebox', 'Ana');
  await accept(everyone[1], invite, 'Ben');
  await accept(everyone[2], invite, 'Cas');
  await expect(ana.getByRole('heading', { name: 'Players (3 of 8)' })).toBeVisible();
  await ana.getByRole('button', { name: 'Start game' }).click();
  await everyone[1].getByRole('button', { name: 'Start shift 1' }).click();
  for (const page of everyone) await expect(page.locator('.repairs li')).toHaveCount(3);

  // What the friends tell each other
  const manual = {};
  const owners = {};
  for (const page of everyone) {
    for (const line of await page.locator('.manual li').all()) {
      manual[(await line.locator('span').textContent()).replace("If it's ", '')] = (await line.locator('strong').textContent()).replace(' it', '');
    }
    for (const name of await page.locator('.repairs p').allTextContents()) owners[name] = page;
  }
  expect(Object.keys(owners)).toHaveLength(9);
  await expect(ana.locator('.breakdown.broken')).toBeVisible();
  await fits(everyone);

  const finished = ana.getByRole('heading', { name: 'Shift 1 is done!' });
  await expect(async () => {
    for (const page of everyone) {
      const [machine, symptom] = await page.locator('.breakdown.broken strong').allTextContents();
      if (!machine) continue;
      await owners[machine].getByRole('button', { name: `${manual[symptom]} the ${machine}` }).click({ timeout: 2000 }).catch(() => {});
      await expect(page.locator('.breakdown.broken', { hasText: machine })).toHaveCount(0);
    }
    await expect(finished).toBeVisible({ timeout: 100 });
  }).toPass({ timeout: 50_000, intervals: [100] });

  await ana.getByRole('button', { name: 'Start shift 2' }).click();
  const lost = (page) => page.getByRole('alert').filter({ hasText: 'Lights out!' });
  while (!await lost(ana).isVisible()) await ana.locator('.repairs .button').first().click({ timeout: 1000 }).catch(() => {});
  for (const page of everyone) await expect(lost(page)).toBeVisible();
  await ana.getByRole('button', { name: 'Play again' }).click();
  await expect(everyone[2].getByRole('heading', { name: 'Before you open' })).toBeVisible();
});
