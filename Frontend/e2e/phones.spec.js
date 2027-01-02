import { expect, test } from './test';

// The games that use a phone's camera, microphone and motion sensors. Chrome's pretend camera and microphone stand in for them.
const PHONE = { width: 375, height: 667 };
const host = async (page, path) => {
  await page.setViewportSize(PHONE);
  await page.goto(path);
  await page.getByLabel('Your name').fill('Ana');
  await page.getByRole('button', { name: 'Host a game' }).click();
  return new URL(await page.getByLabel('Invite link').inputValue()).searchParams.get('join');
};
const accept = async (page, path, code, name) => {
  await page.setViewportSize(PHONE);
  await page.goto(`${path}?join=${code}`);
  await page.getByLabel('Your name').fill(name);
  await page.getByRole('button', { name: /^Join game/ }).click();
};
const start = async (ana, ben, path) => {
  await accept(ben, path, await host(ana, path), 'Ben');
  await expect(ana.getByText('Players (2 of 8)')).toBeVisible();
  await ana.getByRole('button', { name: 'Start game' }).click();
};
const fits = async (...pages) => {
  for (const page of pages) expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
};
const look = (page, name) => page.evaluate(async (game) => (await fetch(`/api/${game}/${sessionStorage.getItem(`${game}-seat`)}`)).json(), name);
const scan = (page, [red, green, blue]) => page.evaluate((data) => fetch(`/api/scavenger/${sessionStorage.getItem('scavenger-seat')}/scan`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
}), { red, green, blue });
const PAINT = { Red: [200, 20, 20], Orange: [240, 130, 20], Yellow: [240, 210, 40], Green: [40, 140, 60], Blue: [30, 80, 200], Purple: [120, 50, 180], Pink: [240, 110, 170], Brown: [110, 65, 30] };

test('two friends hunt for colors and photos with their cameras', async ({ page: ana, newPlayer }) => {
  test.slow();
  const ben = await newPlayer();
  await start(ana, ben, '/scavenger');
  for (const page of [ana, ben]) await page.getByRole('button', { name: 'Turn on the camera' }).click();

  // Somebody finds the color, and the other one scans with the real button
  await ana.getByRole('button', { name: /Go!/ }).click();
  await expect(ben.getByText(/^Find something \w+!$/)).toBeVisible();
  await expect(ben.getByLabel('What your camera sees')).toBeVisible();
  await expect.poll(() => ben.evaluate(() => document.querySelector('video').videoWidth)).toBeGreaterThan(0);
  await ben.getByRole('button', { name: 'Scan this color' }).click();
  await expect(ben.getByText(/^That's .+Keep looking|^Found it!/)).toBeVisible();
  await fits(ana, ben);
  const { task } = (await look(ana, 'scavenger')).game;
  for (const page of [ana, ben]) await scan(page, PAINT[task]);
  await expect(ben.getByText('Here are the points.')).toBeVisible();
  await ben.getByRole('button', { name: 'Next round' }).click();

  // Photos can't be seen before the vote, or by anybody without a seat
  await ana.getByRole('button', { name: /Go!/ }).click();
  await ana.getByRole('button', { name: 'Take the photo' }).click();
  await ana.getByRole('button', { name: 'Use this photo' }).click();
  await expect(ana.getByText('Your photo is in!')).toBeVisible();
  const photo = (page, seat) => page.evaluate(async (owner) => (await fetch(`/api/scavenger/${sessionStorage.getItem('scavenger-seat')}/photo/${owner}`)).status, seat);
  expect(await photo(ben, 0)).toBe(404);
  await ben.getByRole('button', { name: 'Take the photo' }).click();
  await ben.getByRole('button', { name: 'Use this photo' }).click();
  const picture = ben.getByRole('img', { name: 'Photo by Ana' });
  await expect(picture).toBeVisible();
  await expect.poll(() => picture.evaluate((image) => image.naturalWidth)).toBeGreaterThan(100);
  expect(await photo(ben, 0)).toBe(200);
  const { code } = await look(ana, 'scavenger');
  expect((await ana.request.get(`/api/scavenger/${code}/00000000-0000-0000-0000-000000000000/photo/0`)).status()).toBe(404);
  await fits(ana, ben);
  await ben.getByLabel("Ana's photo fits").uncheck();
  for (const page of [ana, ben]) await page.getByRole('button', { name: 'Vote' }).click();
  await expect(ana.getByText('You: no points')).toBeVisible();
  await expect(ana.getByText('Ben: +3')).toBeVisible();
  await ana.getByRole('button', { name: 'Next round' }).click();
  await expect.poll(() => photo(ben, 0)).toBe(404);

  // The bank takes a shade only once
  await ana.getByRole('button', { name: /Go!/ }).click();
  await expect(ana.getByText('Scan as many colors')).toBeVisible();
  await scan(ana, PAINT.Red);
  await scan(ben, PAINT.Red);
  await expect(ben.getByText('The bank already has that shade.')).toBeVisible();
  await expect(ben.getByRole('list', { name: 'Colors in the bank' })).toContainText('Ana: 1');
});

test('a camera that is not allowed can be replaced by the camera app', async ({ page: ana, newPlayer }) => {
  await ana.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('No', 'NotAllowedError')); });
  const ben = await newPlayer();
  await start(ana, ben, '/scavenger');
  await ana.getByRole('button', { name: 'Turn on the camera' }).click();
  await expect(ana.getByText("Your browser doesn't allow the camera.")).toBeVisible();
  await ana.getByRole('button', { name: /Go!/ }).click();
  const picture = await ana.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 300;
    Object.assign(canvas.getContext('2d'), { fillStyle: '#808080' }).fillRect(0, 0, 300, 300);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await ana.getByLabel('Use the camera app').setInputFiles({ name: 'gray.png', mimeType: 'image/png', buffer: Buffer.from(picture, 'base64') });
  await expect(ana.getByText(/^That's gray\. Keep looking/)).toBeVisible();
  await ana.getByLabel('Use the camera app').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('nothing') });
  await expect(ana.getByText("That photo can't be read.")).toBeVisible();
});

test('two friends speak and sneak in Volume Knob', async ({ page: ana, newPlayer }) => {
  test.slow();
  const ben = await newPlayer();
  await start(ana, ben, '/volumeknob');
  await ana.getByRole('button', { name: 'Start round 1' }).click();

  // The pretend microphone beeps, which is as good as shouting. Ben's phone already knows his voice.
  await ana.getByRole('button', { name: 'Turn on the microphone' }).click();
  await ana.getByRole('button', { name: 'Tune my phone' }).click();
  await expect(ana.getByText('Now shout PIZZA')).toBeVisible();
  await expect(ana.getByRole('button', { name: /I'm ready|Tune my phone/ }).first()).toBeVisible({ timeout: 10_000 });
  await ben.evaluate(() => sessionStorage.setItem('voice-range', JSON.stringify({ quiet: -90, loud: -10 })));
  await fits(ana, ben);
  await ana.evaluate(() => fetch(`/api/volumeknob/${sessionStorage.getItem('volumeknob-seat')}/speak`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"level":50}' }));
  await expect(ben.getByText(/^Ana: 50, and the target was/)).toBeVisible();
  await ben.getByRole('button', { name: 'Turn on the microphone' }).click();
  await ben.getByRole('button', { name: "I'm ready" }).click();
  await expect(ana.getByText(/^Ben: \d+, and the target was/)).toBeVisible({ timeout: 10_000 });

  await ana.getByRole('button', { name: 'Start round 2' }).click();
  const anaGuards = (await look(ana, 'volumeknob')).game.guard === 0;
  const [guard, thief] = anaGuards ? [ana, ben] : [ben, ana];
  await expect(guard.getByText('Put this phone in the middle of the table.')).toBeVisible();
  await guard.getByRole('button', { name: 'Light sleeper' }).click();
  await thief.getByRole('button', { name: 'Start sneaking' }).click();
  await expect(guard.getByText('woke it up!')).toBeVisible({ timeout: 15_000 });
  await fits(ana, ben);
});

test('someone spins around and points at the fridge', async ({ page: ana, newPlayer }) => {
  const ben = await newPlayer();
  for (const page of [ana, ben]) await page.context().grantPermissions(['accelerometer', 'gyroscope', 'magnetometer']);
  const sensors = await ana.context().newCDPSession(ana);
  const face = (alpha) => sensors.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: ((alpha % 360) + 360) % 360, beta: 0, gamma: 0 });
  await start(ana, ben, '/fridge');
  await face(40);
  await ana.getByRole('button', { name: 'Turn on the motion sensor' }).click();
  await ana.getByRole('button', { name: "We don't have that" }).click();
  await ana.getByRole('button', { name: "It's right there" }).click();
  await expect(ana.getByRole('button', { name: 'Keep spinning…' })).toBeDisabled();
  await fits(ana, ben);
  for (let turned = 30; turned <= 375; turned += 30) {
    await face(40 - Math.min(turned, 375));
    await ana.waitForTimeout(60);
  }
  await face(40 - 375);
  await ana.waitForTimeout(150);
  await ana.getByRole('button', { name: 'There!' }).click();
  await expect(ben.getByText(/^Ana and .+: 15° too far right, \+3$/)).toBeVisible();
  await expect(ben.getByText(/^Your turn!/)).toBeVisible();
  await ben.getByRole('button', { name: 'Turn on the motion sensor' }).click();
  await expect(ben.getByText('This device has no motion sensor')).toBeVisible();
  await fits(ana, ben);
});

test('the baby wakes up, wants something, and survives a reload', async ({ page, api }) => {
  test.slow();
  await page.setViewportSize(PHONE);
  await page.goto('/thebaby');
  await page.getByLabel(/^Who is here/).fill('Ana, Ben');
  await page.getByLabel('How often it wakes up').selectOption('Wild');
  await page.getByRole('button', { name: 'Put the baby to bed' }).click();
  await expect(page.getByText(/it’s asleep/)).toBeVisible();
  const id = await page.evaluate(() => localStorage.getItem('baby-game'));
  const game = await (await api.get(`/api/baby/${id}`)).json();
  expect(game.secondsLeft).toBeNull(); // Nobody is told when it wakes up
  await page.reload();
  await page.getByRole('button', { name: 'Continue the night' }).click();

  await expect(page.getByText(/the baby wants you!/)).toBeVisible({ timeout: 70_000 });
  await fits(page);
  for (let i = 0; i < 3 && await page.getByText(/the baby wants you!/).isVisible(); i++) {
    const text = await page.locator('.line').textContent();
    const baby = page.locator('.baby.awake');
    const wants = await page.getByText(/^This is the last thing|^It wants \d/).textContent();
    const box = await baby.boundingBox();
    for (let j = 0; j < 60 && await page.locator('.line').textContent({ timeout: 500 }).catch(() => '') === text; j++) {
      if (/Pat/.test(text)) {
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await page.waitForTimeout(130);
      } else {
        await page.mouse.move(box.x + 20, box.y + 40);
        await page.mouse.move(box.x + box.width - 20, box.y + 60, { steps: 4 });
      }
    }
    if (/last/.test(wants)) break;
  }
  await expect(page.getByText(/^Good job, (Ana|Ben)!/)).toBeVisible();
  await page.getByRole('button', { name: 'End the night' }).click();
  await expect(page.getByText(/^Good night! Best with babies: Ana and Ben/)).toBeVisible();
});
