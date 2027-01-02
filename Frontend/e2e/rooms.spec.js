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

test('three friends play Scribble Gossip on their phones, and only see what they should', async ({ page: ana, newPlayer }) => {
  test.slow();
  const friends = { Ana: ana, Ben: await newPlayer(), Cas: await newPlayer() };
  const everyone = Object.values(friends);
  for (const page of everyone) await page.setViewportSize({ width: 375, height: 667 });
  const fits = async () => {
    for (const page of everyone) expect(await page.evaluate(() => document.documentElement.clientWidth - document.documentElement.scrollWidth)).toBeGreaterThanOrEqual(0);
  };
  const { invite, code } = await host(ana, '/scribblegossip', 'Ana');
  await accept(friends.Ben, invite, 'Ben');
  await expect(ana.getByText('One more player has to join.')).toBeVisible();
  await expect(ana.getByRole('button', { name: 'Start game' })).toBeDisabled();
  await accept(friends.Cas, invite, 'Cas');
  await ana.getByRole('button', { name: 'Start game' }).click();

  for (const [name, page] of Object.entries(friends)) {
    await page.getByLabel('Write something fun to draw').fill(`${name} on a horse`);
    if (name === 'Ana') {
      await page.reload(); // What she wrote is still there
      await expect(page.getByLabel('Write something fun to draw')).toHaveValue('Ana on a horse');
    }
    await page.getByRole('button', { name: 'Done' }).click();
    if (name !== 'Cas') await expect(page.getByRole('status')).toContainText('Waiting for');
  }
  // Everyone draws what the player before them wrote, and can't look at the other books
  await expect(friends.Ben.getByRole('heading', { name: 'Ana on a horse' })).toBeVisible();
  const look = (page, book, number) => page.evaluate(async ([room, path]) => {
    const seat = sessionStorage.getItem('scribblegossip-seat').split('/')[1];
    return (await fetch(`/api/scribblegossip/${room}/${seat}/drawing/${path}`)).status;
  }, [code, `${book}/${number}`]);
  await fits();
  for (const page of everyone) {
    await page.getByRole('button', { name: 'Red' }).click();
    const paper = page.getByRole('img', { name: 'Your drawing' });
    await paper.evaluate((element) => element.scrollIntoView({ block: 'start' }));
    const { x, y, width, height } = await paper.boundingBox();
    await page.mouse.move(x + width * 0.2, y + height * 0.3);
    await page.mouse.down();
    await page.mouse.move(x + width * 0.8, y + height * 0.7, { steps: 8 });
    await page.mouse.up();
    await expect(page.locator('.pad path')).toHaveCount(1);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(page.getByRole('button', { name: 'Done' })).toBeDisabled();
    await paper.evaluate((element) => element.scrollIntoView({ block: 'start' }));
    const now = await paper.boundingBox();
    await page.mouse.click(now.x + width / 2, now.y + height / 2); // A dot
    await page.getByRole('button', { name: 'Done' }).click();
  }
  for (const page of everyone) await expect(page.getByRole('img', { name: 'The drawing to describe' }).locator('path')).toHaveCount(1);
  expect([await look(friends.Cas, 0, 1), await look(friends.Cas, 1, 1), await look(friends.Cas, 2, 1)]).toEqual([200, 404, 404]);
  await fits();
  for (const page of everyone) {
    await page.getByLabel('Write down what you see').fill('A red dot');
    await page.getByRole('button', { name: 'Done' }).click();
  }

  // Each of them opens their own book
  await expect(friends.Ben.getByRole('status').first()).toHaveText('Ana turns the pages.');
  await expect(friends.Ben.getByText('Ana on a horse')).toBeVisible();
  await expect(friends.Ben.getByText('A red dot')).toHaveCount(0);
  await ana.getByRole('button', { name: 'Next page' }).click();
  await friends.Cas.getByRole('button', { name: "Heart for Ben's page, 0 so far" }).click();
  await expect(ana.getByRole('button', { name: "Heart for Ben's page, 1 so far" })).toBeVisible();
  await ana.getByRole('button', { name: 'Next page' }).click();
  await ana.getByRole('button', { name: 'Next book' }).click();
  for (const page of [friends.Ben, friends.Cas]) {
    await page.getByRole('button', { name: 'Next page' }).click();
    await page.getByRole('button', { name: 'Next page' }).click();
    await page.getByRole('button', { name: /Next book|Finish/ }).click();
  }
  await expect(ana.getByRole('alert').filter({ hasText: 'Ben got the most hearts!' })).toBeVisible();
  await expect(friends.Ben.getByRole('alert').filter({ hasText: 'You got the most hearts!' })).toBeVisible();
  await ana.getByLabel('Look through the books again').selectOption("Cas's book");
  await expect(ana.getByText('Cas on a horse')).toBeVisible();
  await fits();

  await ana.getByRole('button', { name: 'Play again' }).click();
  await expect(friends.Cas.getByLabel('Write something fun to draw')).toHaveValue('');
});
