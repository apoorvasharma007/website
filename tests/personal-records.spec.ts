import { readdirSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { countOf, latestRecords, monthsOf, recordOf, recordsIn, toRecords, type Records } from '../src/lib/personal-records';

const url = '/fitness/personal-records/';
const saved: Records = JSON.parse(readFileSync('src/data/personal-records.json', 'utf8'));
const months = monthsOf(saved.workouts);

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

/** The first saved lift that fits, with its place on the wheel. */
function find(fits: (lift: Records['lifts'][number]) => boolean) {
  const at = saved.lifts.findIndex(fits);
  expect(at).toBeGreaterThanOrEqual(0);
  return { at, lift: saved.lifts[at], shown: recordOf(saved.lifts[at]) };
}

const row = (exercise: string, kg: number, reps: number, days = 1) => ({ exercise, kg, reps, date: '2026-03-02', days });

test.describe('records from the database', () => {
  test('leading lifts come first, then the ones trained on most days', () => {
    const { lifts } = toRecords(
      [row('Row (Cable, Seated)', 40, 8, 2), row('Shrug (Cable)', 30, 8, 9), row('Deadlift (Barbell)', 150, 1)],
      [],
    );
    expect(lifts.map((lift) => lift.name)).toEqual(['Deadlift', 'Shrug', 'Row']);
  });

  test('a name is split from its kind, and a bodyweight exercise goes by reps', () => {
    const { lifts } = toRecords(
      [row('Pull-up (Weighted)', 12.5, 3), row('Plank Row', 10, 5), row('Pull-up (Bodyweight, Wide Grip)', 0, 11)],
      [],
    );
    expect(lifts).toEqual([
      { name: 'Weighted pull-up', detail: '', best: 12.5, unit: 'kg', reps: 3, date: '2026-03-02', added: true },
      { name: 'Plank row', detail: '', best: 10, unit: 'kg', reps: 5, date: '2026-03-02', added: false },
      { name: 'Pull-up', detail: 'Bodyweight, wide grip', best: 11, unit: 'reps', reps: null, date: '2026-03-02', added: false },
    ]);
  });

  const good = toRecords([row('Test Row', 60, 5)], [{ date: '2026-03-02', focus: 'Day A' }]);
  const live = toRecords([row('Test Live', 50, 5)], [{ date: '2026-03-01', focus: 'Day B' }]);
  const html = `<p>x</p><script type="application/json" id="records">${JSON.stringify(live)}</script>`;
  const run = async (database: (() => Promise<Records>) | null, published = async () => html) => {
    const log: string[] = [];
    const records = await latestRecords({ database, published, saved, log: (line) => log.push(line) });
    return { records, log: log.join('\n') };
  };

  test('a build with the password uses the fresh numbers', async () => {
    const { records, log } = await run(async () => good);
    expect(records).toEqual(good);
    expect(log).not.toContain('WARNING');
  });

  test('a build without it uses the saved file and asks nobody', async () => {
    const { records } = await run(null, () => Promise.reject(new Error('asked')));
    expect(records).toEqual(saved);
  });

  for (const [name, database] of [
    ['cannot be reached', () => Promise.reject(new Error('ECONNREFUSED'))],
    ['answers with nothing', async () => ({ lifts: [], workouts: [] })],
  ] as const) {
    test(`when the database ${name}, the live numbers stay and the log warns`, async () => {
      const { records, log } = await run(database);
      expect(records).toEqual(live);
      expect(log).toContain('WARNING');
    });

    test(`when the database ${name} and the site does too, the saved file stands in`, async () => {
      for (const published of [async () => '<h1>Not found</h1>', () => Promise.reject(new Error('offline'))]) {
        expect((await run(database, published)).records).toEqual(saved);
      }
    });
  }
});

test('the saved file holds only what the page shows', () => {
  expect(Object.keys(saved)).toEqual(['lifts', 'workouts']);
  for (const one of saved.lifts) {
    expect(Object.keys(one)).toEqual(['name', 'detail', 'best', 'unit', 'reps', 'date', 'added']);
    expect(one.best).toBeGreaterThan(0);
  }
  for (const one of saved.workouts) expect(Object.keys(one)).toEqual(['date', 'focus']);
});

test('the built page carries the numbers, and nothing built names the database', async ({ request }) => {
  expect(recordsIn(await (await request.get(url)).text())).toEqual(saved);
  const built = readdirSync('dist', { recursive: true, encoding: 'utf8' }).filter((file) => /\.(html|js|json|xml|txt)$/.test(file));
  expect(built.length).toBeGreaterThan(10);
  for (const file of built) {
    expect(readFileSync(`dist/${file}`, 'utf8'), file).not.toMatch(/website_reader|WEBSITE_READER|pooler\.supabase/);
  }
});

test('Fitness leads to Personal Records on this site, from the overview and the sidebar', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/fitness/');
  await page.locator('.rows .row', { hasText: 'Personal Records' }).click();
  await expect(page).toHaveURL(url);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Personal Records');
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveText('Fitness/Personal Records');
  const link = page.getByRole('navigation', { name: 'Pages' }).getByRole('link', { name: 'Personal Records' });
  await expect(link).toHaveAttribute('aria-current', 'page');
  await expect(link).not.toHaveAttribute('target', '_blank');
});

test('the page fetches nothing from another site', async ({ page }) => {
  const away: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== new URL(page.url() === 'about:blank' ? request.url() : page.url()).origin) away.push(request.url());
  });
  await page.goto(url);
  await page.waitForLoadState('networkidle');
  expect(away).toEqual([]);
});

/** What the page shows before anyone touches it: the third lift with its record, and the newest month. */
async function expectOpened(page: Page) {
  const third = saved.lifts[2];
  await expect(page.locator('.wheel [aria-selected="true"]')).toHaveText(third.name);
  const shown = await page.locator('.num').evaluate((num) =>
    [...num.querySelectorAll<HTMLElement>('.digit:not(.off)')]
      .map((digit) => {
        const top = digit.getBoundingClientRect().top;
        return [...digit.querySelectorAll('i')].find((n) => Math.abs(n.getBoundingClientRect().top - top) < 1)?.textContent;
      })
      .join(''),
  );
  expect(shown).toBe(String(third.best));
  await expect(page.locator('.detail')).toHaveText(third.detail);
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
    await page.goto(url);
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
    await page.goto(url);
    await page.waitForTimeout(1500);
    await expectOpened(page);
    expect(await page.evaluate(() => (window as any).seen.size)).toBe(3);
  });
}

test('turning the wheel brings up the best for the lift in the middle', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url);
  const wheel = page.getByRole('listbox', { name: 'Exercise' });
  await expect(page.locator('.wheel li')).toHaveCount(saved.lifts.length);

  await wheel.press('Home');
  await expect(page.locator('.said')).toHaveText(recordOf(saved.lifts[0]).said);
  await wheel.press('ArrowDown');
  await expect(page.locator('.said')).toHaveText(recordOf(saved.lifts[1]).said);
  await wheel.press('End');
  await expect(page.locator('.said')).toHaveText(recordOf(saved.lifts.at(-1)!).said);

  for (const { at, lift, shown } of [
    find((lift) => lift.added),
    find((lift) => lift.unit === 'reps'),
    find((lift) => lift.best % 1 > 0),
    find((lift) => lift.best >= 200),
  ]) {
    await page.locator('.wheel').evaluate((el, at) => el.scrollTo(0, at * 44), at);
    await expect(page.locator('.said')).toHaveText(shown.said);
    await expect(page.locator('.wheel li').nth(at)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.how')).toHaveText(shown.how);
    await expect(page.locator('.detail')).toHaveText(shown.detail);
    await expect(page.locator('.part')).toHaveText(shown.part);
    await expect(page.locator('.unit')).toHaveText(lift.unit);
    await expect(page.locator('.plus.on')).toHaveCount(lift.added ? 1 : 0);
    await expect(page.locator('.digit:not(.off)')).toHaveCount(String(Math.floor(lift.best)).length);
  }
});

test('a tap on a lift brings it to the middle', async ({ page }) => {
  await page.goto(url);
  await page.locator('.wheel li').nth(3).click();
  await expect(page.locator('.said')).toHaveText(recordOf(saved.lifts[3]).said);
});

test('the wheel clicks into place when let go between two lifts', async ({ page }) => {
  await page.goto(url);
  await page.locator('.wheel').hover();
  await page.mouse.wheel(0, 60);
  await expect(page.locator('.wheel li').nth(2)).toHaveAttribute('aria-selected', 'false');
  await expect.poll(() => offCentre(page, '.wheel', '.wheel [aria-selected="true"]', 'y')).toBeLessThan(1.5);
});

test('the strip opens on the newest month, and a tap lists its workouts, newest day first', async ({ page }) => {
  // A focus that looks like code is shown as text, never run.
  const code = '<img src=x onerror="document.title=1">';
  const newest = months.at(-1)!;
  await page.route(`**${url}`, async (route) => {
    const response = await route.fetch();
    const records = structuredClone(saved);
    records.workouts.find(({ date }) => date === newest.workouts[0].date)!.focus = code;
    const json = JSON.stringify(records).replaceAll('<', '\\u003c');
    const body = (await response.text()).replace(/(id="records">).*?(<\/script>)/s, (_, a, b) => a + json + b);
    await route.fulfill({ response, body });
  });
  await page.goto(url);
  await expect(month(page)).toHaveText(newest.name);
  await expect(rows(page)).toHaveCount(0);

  await page.locator('.month.on').click();
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(rows(page).locator('time')).toHaveText(newest.workouts.map(({ day }) => String(day)));
  await expect(rows(page).locator('span').first()).toHaveText(code);
  await expect(page.locator('.record .list img')).toHaveCount(0);

  await page.locator('.month.on').click();
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(rows(page)).toHaveCount(0);
});

test('the open list follows the strip', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url);
  await toggle(page).click();
  for (const one of [...months].reverse().slice(1, 9)) {
    await page.locator('.strip').press('ArrowLeft');
    await expect(month(page)).toHaveText(one.name);
    await expect(toggle(page)).toHaveText(countOf(one));
    await expect(rows(page)).toHaveCount(one.workouts.length);
    if (one.workouts.length === 0) await expect(toggle(page)).toBeDisabled();
  }
  await expect.poll(() => offCentre(page, '.strip', '.month.on', 'x')).toBeLessThan(1.5);
});

test('a month without a workout is kept, and says so', () => {
  const [, off, last] = monthsOf([
    { date: '2026-01-05', focus: 'Day A' },
    { date: '2026-03-02', focus: 'Day B' },
  ]);
  expect([off.name, off.days, countOf(off)]).toEqual(['February', 28, 'Nothing logged']);
  expect(countOf(last)).toBe('1 workout');
});

test('the ruler has one mark per day, and the days with a workout stand out', async ({ page }) => {
  await page.goto(url);
  const marks = (path: string) =>
    page.locator(`.month svg .${path}`).evaluateAll((all) => all.map((el) => (el.getAttribute('d')!.match(/M/g) ?? []).length));
  const done = months.map(({ workouts }) => new Set(workouts.map(({ day }) => day)).size);
  expect(await marks('done')).toEqual(done);
  expect(await marks('rest')).toEqual(months.map(({ days }, i) => days - done[i]));
});

test('with reduced motion both lists start where they end up', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url);
  const newest = saved.workouts.at(-1)!.date.slice(0, 7);
  await expect(page.locator('.wheel [aria-selected="true"]')).toHaveText(saved.lifts[2].name);
  const at = await page.locator('.strip').evaluate((el) => [el.scrollLeft, el.scrollWidth - el.clientWidth]);
  expect(Math.abs(at[0] - at[1])).toBeLessThan(2);
  await toggle(page).click();
  await expect(page.locator('.list time').first()).toHaveAttribute('datetime', new RegExp(`^${newest}`));
});

test('the pin and the training days take the Fitness colour in both themes', async ({ page }) => {
  await page.goto(url);
  const colours = () =>
    page.evaluate(() => ['.pin', '.month.on .done'].map((s) => getComputedStyle(document.querySelector(s)!).stroke));
  await expect.poll(colours).toEqual(['rgb(240, 40, 156)', 'rgb(240, 40, 156)']);
  await page.getByRole('button', { name: 'Switch theme' }).click();
  await expect.poll(colours).toEqual(['rgb(200, 23, 128)', 'rgb(200, 23, 128)']);
});

for (const width of [320, 375, 430, 768, 1366]) {
  test(`every lift and its best fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(url);
    // Turned one by one in the page: the names must stay inside their own column, the bests inside the screen,
    // and whatever is under the wheel must not move as the words get longer.
    const bad = await page.evaluate(async () => {
      const wheel = document.querySelector<HTMLElement>('.wheel')!;
      const under = () => document.querySelector('.months')!.getBoundingClientRect().top + scrollY;
      const top = under();
      const bad: string[] = [];
      for (const [i, item] of [...wheel.children].entries()) {
        wheel.scrollTo(0, i * 44);
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const text = item.querySelector('span')!;
        const range = document.createRange();
        range.selectNodeContents(text);
        const box = range.getBoundingClientRect();
        const edge = Math.max(...['.unit', '.how', '.detail'].map((s) => document.querySelector(s)!.getBoundingClientRect().right));
        if (item.getAttribute('aria-selected') !== 'true') bad.push(`${text.textContent} was not chosen`);
        if (box.right > wheel.getBoundingClientRect().right + 1 || box.height > 45) bad.push(`${text.textContent} spills over`);
        if (Math.max(edge, document.documentElement.scrollWidth) > innerWidth) bad.push(`${text.textContent}: best is cut off`);
        if (Math.abs(under() - top) > 1) bad.push(`${text.textContent} moves the page`);
      }
      return bad;
    });
    expect(bad).toEqual([]);
  });
}
