import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const url = '/fitness/dashboard/';
const latest = '**/public/dashboard';
const saved = JSON.parse(readFileSync('src/data/dashboard.json', 'utf8'));

// Made-up numbers, so no test depends on real training.
const lift = (name: string, best: number, more = {}) => ({
  name, best, unit: 'kg', reps: 3, date: '2026-03-02', first: null, added: false, ...more,
});
const answer = {
  lifts: [
    lift('Test row', 60),
    lift('Test pull', 12.5, { added: true, first: 5, reps: 1 }),
    lift('Test squat', 102.5, { first: 80 }),
    lift('Test hang', 9, { unit: 'reps', reps: null }),
  ],
  workouts: [
    { date: '2026-01-05', focus: 'Day A' },
    { date: '2026-01-31', focus: 'Day B' },
    { date: '2026-03-02', focus: '<img src=x onerror="document.title=1">' },
  ],
};

/** Opens the page with the app answering `body`, or not answering at all. */
async function open(page: Page, body?: unknown, status = 200) {
  await page.route(latest, (route) =>
    body === undefined
      ? route.abort()
      : route.fulfill({ status, json: body, headers: { 'Access-Control-Allow-Origin': '*' } }),
  );
  await page.goto(url);
}

const said = (page: Page) => page.locator('.said');
const month = (page: Page) => page.locator('.month.on b');
const toggle = (page: Page) => page.locator('.toggle');
const rows = (page: Page) => page.locator('.list.show li');

/** Distance in px from the middle of a list to the middle of its chosen item. */
const offCentre = (page: Page, list: string, item: string, axis: 'x' | 'y') =>
  page.evaluate(
    ([list, item, axis]) => {
      const [a, b] = [list, item].map((s) => document.querySelector(s)!.getBoundingClientRect());
      return Math.abs(axis === 'x' ? a.x + a.width / 2 - b.x - b.width / 2 : a.y + a.height / 2 - b.y - b.height / 2);
    },
    [list, item, axis],
  );

test('Fitness leads to the dashboard on this site, from the overview and the sidebar', async ({ page }) => {
  await page.route(latest, (route) => route.abort());
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/fitness/');
  await page.locator('.rows .row', { hasText: 'Dashboard' }).click();
  await expect(page).toHaveURL(url);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard');
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveText('Fitness/Dashboard');
  const link = page.getByRole('navigation', { name: 'Pages' }).getByRole('link', { name: 'Dashboard' });
  await expect(link).toHaveAttribute('aria-current', 'page');
  await expect(link).not.toHaveAttribute('target', '_blank');
});

test('the saved file holds only what the page shows', () => {
  expect(Object.keys(saved)).toEqual(['lifts', 'workouts']);
  for (const one of saved.lifts) {
    expect(Object.keys(one)).toEqual(['name', 'best', 'unit', 'reps', 'date', 'first', 'added']);
  }
  for (const one of saved.workouts) expect(Object.keys(one)).toEqual(['date', 'focus']);
});

test('the saved numbers show when the app cannot be reached', async ({ page }) => {
  await open(page);
  await expect(page.locator('.wheel li')).toHaveCount(saved.lifts.length);
  const third = saved.lifts[2];
  await expect(said(page)).toHaveText(`${third.name} personal record: ${third.added ? '+' : ''}${third.best} ${third.unit}`);
  await expect(toggle(page)).toContainText(/\d+ workouts?/);
});

for (const [name, body, status] of [
  ['an error', {}, 500],
  ['an unknown shape', { lifts: [{ name: 'Test row' }], workouts: [] }, 200],
  ['nothing logged', { lifts: [], workouts: [] }, 200],
] as const) {
  test(`the saved numbers stay when the app answers with ${name}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, body, status);
    await page.waitForTimeout(700);
    await expect(page.locator('.wheel li')).toHaveCount(saved.lifts.length);
  });
}

/** What the page shows before anyone touches it: the third lift with its record, and the newest month. */
async function expectOpened(page: Page) {
  const third = saved.lifts[2];
  await expect(page.locator('.wheel [aria-selected="true"]')).toHaveText(third.name);
  await expect(page.locator('.label')).toHaveText('Personal record');
  const shown = await page.locator('.num').evaluate((num) =>
    [...num.querySelectorAll<HTMLElement>('.digit:not(.off)')]
      .map((digit) => {
        const top = digit.getBoundingClientRect().top;
        return [...digit.querySelectorAll('i')].find((n) => Math.abs(n.getBoundingClientRect().top - top) < 1)?.textContent;
      })
      .join(''),
  );
  expect(shown).toBe(String(third.best));
  await expect(page.locator('.how')).toContainText(/\d{4}$/);
  expect(await offCentre(page, '.wheel', '.wheel [aria-selected="true"]', 'y')).toBeLessThan(1.5);
  expect(await offCentre(page, '.strip', '.month.on', 'x')).toBeLessThan(1.5);
  await expect(page.locator('.month').last()).toHaveClass(/on/);
  await expect(toggle(page)).toContainText(/^\s*\d+ workouts?/);
}

for (const width of [390, 1440]) {
  test(`at ${width}px a lift and its record show before the page's script has run`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    let held = 0;
    await page.route('**/_astro/*.js', (route) => {
      held++;
      return route.abort();
    });
    await open(page);
    await expectOpened(page);
    expect(held).toBeGreaterThan(0);
  });

  test(`at ${width}px the page opens in place and stays there`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    // Every lift the wheel passes and every month the strip passes, from the first moment on.
    await page.addInitScript(() => {
      const seen = ((window as any).seen = new Set<string>());
      const look = () => {
        for (const s of ['.wheel [aria-selected="true"]', '.month.on b', '.count']) {
          const text = document.querySelector(s)?.textContent;
          if (text) seen.add(text);
        }
        requestAnimationFrame(look);
      };
      look();
    });
    await open(page);
    await page.waitForTimeout(1500);
    await expectOpened(page);
    expect(await page.evaluate(() => (window as any).seen.size)).toBe(3);
  });
}

test("the app's numbers replace the saved ones", async ({ page }) => {
  await open(page, answer);
  await expect(page.locator('.wheel li')).toHaveText(answer.lifts.map((one) => one.name));
  await expect(page.locator('.month')).toHaveCount(3);
  await expect(month(page)).toHaveText('March');
  await expect(toggle(page)).toHaveText('1 workout');
});

test('turning the wheel brings up the best for the lift in the middle', async ({ page }) => {
  await open(page, answer);
  await expect(page.locator('.wheel li')).toHaveCount(4);
  const wheel = page.getByRole('listbox', { name: 'Exercise' });

  await wheel.press('Home');
  await expect(said(page)).toHaveText('Test row personal record: 60 kg');
  await wheel.press('ArrowDown');
  await expect(said(page)).toHaveText('Test pull personal record: +12.5 kg');
  await expect(page.locator('.how')).toHaveText('1 rep, 2 Mar 2026');
  await expect(page.locator('.first')).toHaveText('First logged: +5 kg');
  await expect(page.locator('.plus')).toHaveClass(/on/);
  await expect(page.locator('.part')).toHaveText('.5');

  await page.getByRole('option', { name: 'Test squat' }).click();
  await expect(said(page)).toHaveText('Test squat personal record: 102.5 kg');
  await expect(page.getByRole('option', { name: 'Test squat' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.digit:not(.off)')).toHaveCount(3);

  await wheel.press('End');
  await expect(said(page)).toHaveText('Test hang personal record: 9 reps');
  await expect(page.locator('.how')).toHaveText('Bodyweight, 2 Mar 2026');
  await expect(page.locator('.digit:not(.off)')).toHaveCount(1);
});

test('the wheel clicks into place when let go between two lifts', async ({ page }) => {
  await open(page, answer);
  await expect(page.locator('.wheel li')).toHaveCount(4);
  await page.locator('.wheel').hover();
  await page.mouse.wheel(0, 60);
  await expect.poll(() => offCentre(page, '.wheel', '.wheel [aria-selected="true"]', 'y')).toBeLessThan(1.5);
});

test('the strip opens on the newest month, and a tap lists its workouts', async ({ page }) => {
  await open(page, answer);
  await expect(page.locator('.month')).toHaveCount(3);
  await expect(month(page)).toHaveText('March');
  await expect(rows(page)).toHaveCount(0);

  await page.locator('.month.on').click();
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(rows(page)).toHaveCount(1);
  // Whatever the app sends is shown as text, never run.
  await expect(rows(page).locator('span')).toHaveText(answer.workouts[2].focus);
  await expect(page.locator('.dash img')).toHaveCount(0);

  await page.locator('.month.on').click();
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(rows(page)).toHaveCount(0);
});

test('the open list follows the strip, newest day first, and a month off says so', async ({ page }) => {
  await open(page, answer);
  await expect(page.locator('.month')).toHaveCount(3);
  await toggle(page).click();
  const strip = page.locator('.strip');

  await strip.press('ArrowLeft');
  await expect(month(page)).toHaveText('February');
  await expect(toggle(page)).toHaveText('Nothing logged');
  await expect(toggle(page)).toBeDisabled();
  await expect(rows(page)).toHaveCount(0);

  await strip.press('ArrowLeft');
  await expect(month(page)).toHaveText('January');
  await expect(rows(page)).toHaveText([/31\s*Day B/, /5\s*Day A/]);
  await expect.poll(() => offCentre(page, '.strip', '.month.on', 'x')).toBeLessThan(1.5);
});

test('the ruler has one mark per day, and the days with a workout stand out', async ({ page }) => {
  await open(page, answer);
  await expect(page.locator('.month')).toHaveCount(3);
  const marks = (path: string) =>
    page.locator(`.month svg .${path}`).evaluateAll((all) => all.map((el) => (el.getAttribute('d')!.match(/M/g) ?? []).length));
  expect(await marks('done')).toEqual([2, 0, 1]);
  expect(await marks('rest')).toEqual([29, 28, 30]);
});

test('with reduced motion both lists start where they end up', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const newest = saved.workouts.at(-1).date.slice(0, 7);
  await expect(page.locator('.wheel [aria-selected="true"]')).toHaveText(saved.lifts[2].name);
  const at = await page.locator('.strip').evaluate((el) => [el.scrollLeft, el.scrollWidth - el.clientWidth]);
  expect(Math.abs(at[0] - at[1])).toBeLessThan(2);
  await toggle(page).click();
  await expect(page.locator('.list time').first()).toHaveAttribute('datetime', new RegExp(`^${newest}`));
});

test('the pin and the training days take the Fitness colour in both themes', async ({ page }) => {
  await open(page);
  const colours = () =>
    page.evaluate(() => ['.pin', '.month.on .done'].map((s) => getComputedStyle(document.querySelector(s)!).stroke));
  await expect.poll(colours).toEqual(['rgb(240, 40, 156)', 'rgb(240, 40, 156)']);
  await page.getByRole('button', { name: 'Switch theme' }).click();
  await expect.poll(colours).toEqual(['rgb(200, 23, 128)', 'rgb(200, 23, 128)']);
});

for (const width of [320, 375, 430, 768, 1366]) {
  test(`every best fits its place at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const wide = [lift('Test wide', 288.75, { first: 200 }), lift('Test wide too', 47.5, { added: true })];
    await open(page, { ...answer, lifts: wide });
    await expect(page.locator('.wheel li')).toHaveCount(2);
    for (const key of ['Home', 'End']) {
      await page.locator('.wheel').press(key);
      const over = await page.evaluate(() => {
        const edge = document.querySelector('.unit')!.getBoundingClientRect().right;
        return Math.max(edge, document.documentElement.scrollWidth) - innerWidth;
      });
      expect(over).toBeLessThanOrEqual(0);
    }
  });
}
