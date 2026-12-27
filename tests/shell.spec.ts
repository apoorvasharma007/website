import { expect, test } from '@playwright/test';

// Pages under system-design, training, building-traininglogs and projects/traininglogs are samples from
// tests/pages. They exist only in the test build.

const chapter = '/tech/knowledge-base/system-design/caching/';
const book = '/tech/knowledge-base/system-design/';
const article = '/blog/building-traininglogs/';
const bareArticle = '/tech/projects/website/';
const project = '/tech/projects/traininglogs/';
const fitChapter = '/fitness/knowledge-base/training/foundations/principles/';

const everyPage = [chapter, book, article, bareArticle, project, fitChapter];

for (const path of everyPage) {
  test(`${path} has the footer and no sideways scroll at 390`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await expect(page.locator('footer')).toContainText('All Rights Reserved.');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
}

test('chapter shows breadcrumb, callout, table, code, and only a Previous link', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(chapter);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Caching Strategies');
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveText(
    'Tech/System Design/Caching Strategies',
  );
  await expect(page.locator('.note b')).toHaveText('Note');
  await expect(page.locator('.tbl table').first()).toBeVisible();
  await expect(page.locator('.code-h span').first()).toHaveText('python');
  const pager = page.getByRole('navigation', { name: 'Previous and Next' });
  await expect(pager.getByRole('link')).toHaveText(['Previous']);
  await expect(pager.getByRole('link')).toHaveAttribute('aria-label', 'Previous: Databases');
});

test('middle chapter links to both neighbours', async ({ page }) => {
  await page.goto('/tech/knowledge-base/system-design/databases/');
  await expect(
    page.getByRole('navigation', { name: 'Previous and Next' }).getByRole('link'),
  ).toHaveText(['Previous', 'Next']);
});

test('Copy puts the code on the clipboard and says so', async ({ page, context, browserName }) => {
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(chapter);
  const copy = page.locator('.copy').first();
  await copy.click();
  await expect(copy).toHaveText('Copied');
  if (browserName === 'chromium') {
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('def get_user');
  }
  await expect(copy).toHaveText('Copy');
});

test('book page lists its chapters and section headings, with no outline or pager', async ({ page }) => {
  await page.goto(book);
  await expect(page.locator('.items .entry strong')).toHaveText([
    'Scalability',
    'Databases',
    'Caching Strategies',
  ]);
  await expect(page.locator('[data-ol]')).toHaveCount(0);

  await page.goto('/fitness/knowledge-base/training/');
  await expect(page.locator('.items .entry')).toHaveCount(3);
  await expect(page.locator('.section h2')).toHaveText('Foundations');
  await expect(page.locator('.items .entry strong')).toHaveText([
    'Core Training Principles',
    'Session Structure',
    'Progression Models',
  ]);
});

test('a lone article has an outline from its headings and no pager', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(article);
  await expect(page.getByRole('navigation', { name: 'Previous and Next' })).toHaveCount(0);
  const outline = page.getByRole('navigation', { name: 'On This Page' }).last();
  await expect(outline).toBeVisible();
  await expect(outline.getByRole('link')).toHaveCount(4);
});

test('a page with fewer than two headings has no outline', async ({ page }) => {
  await page.goto(bareArticle);
  await expect(page.locator('[data-ol]')).toHaveCount(0);
});

test('outline sits beside the text on a laptop and above it on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(chapter);
  const above = page.locator('nav[data-ol].inline');
  const beside = page.locator('nav[data-ol]:not(.inline)');
  await expect(above).toBeHidden();
  await expect(beside).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(above).toBeVisible();
  await expect(beside).toBeHidden();
});

test('outline follows the section in view', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(chapter);
  const outline = page.getByRole('navigation', { name: 'On This Page' }).last();
  await expect(outline.getByRole('link', { name: 'Cache-Aside (Lazy Loading)' })).toHaveClass(/on/);
  await outline.getByRole('link', { name: 'Write-Through' }).click();
  await expect(outline.getByRole('link', { name: 'Write-Through' })).toHaveClass(/on/);
  await expect(outline.getByRole('link', { name: 'Cache-Aside (Lazy Loading)' })).not.toHaveClass(/on/);
});

test('project shows only the links that are filled in', async ({ page }) => {
  await page.goto(project);
  const links = page.locator('.card');
  await expect(links).toHaveText([/^Source/, /^Docs/, /^Live/]);
  await expect(links.first()).toHaveAttribute('href', 'https://github.com/apoorvasharma007/traininglogs');
});

test('a Fitness page takes the Fitness colour', async ({ page }) => {
  await page.goto(fitChapter);
  const accent = await page
    .locator('.app')
    .evaluate((el) => getComputedStyle(el).getPropertyValue('--accent').trim());
  expect(accent).toBe('#f0289c');
});

test('only the group holding the current page is open', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(chapter);
  const tree = page.getByRole('navigation', { name: 'Pages' });
  await expect(tree.getByRole('button', { name: 'Expand Tech' })).toHaveAttribute('aria-expanded', 'true');
  await expect(tree.getByRole('button', { name: 'Expand Fitness' })).toHaveAttribute('aria-expanded', 'false');
  await expect(tree.getByRole('link', { name: 'Caching Strategies' })).toHaveAttribute('aria-current', 'page');
  await expect(tree.getByRole('link', { name: 'Training', exact: true })).toBeHidden();
  await tree.getByRole('button', { name: 'Expand Fitness' }).click();
  await expect(tree.getByRole('link', { name: 'Personal Records' })).toBeVisible();
});

test('phone menu slides in, and Escape closes it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(chapter);
  const side = page.locator('#side');
  await expect(side).toBeHidden();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(side).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(side).toBeHidden();
});

test('breadcrumb shortens to parent and current on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(fitChapter);
  const crumb = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(crumb.locator('a:visible, span:visible')).toHaveText(['Foundations', 'Core Training Principles']);
});

test('theme toggle works in the shell and the choice persists', async ({ page }) => {
  await page.goto(chapter);
  await page.getByRole('button', { name: 'Switch theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.goto(book);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('Tech on Home opens straight onto its pages, and each one opens', async ({ page }) => {
  await page.goto('/');
  await page.locator('.row[data-side="tech"]').click();
  await expect(page).toHaveURL('/tech/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tech');
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveText('Tech');
  // The last two are sample pages.
  await expect(page.locator('.items a.entry strong')).toHaveText([
    'The traininglogs Journey',
    'This Website',
    'traininglogs',
    'System Design',
  ]);
  await expect(page.locator('.items .soon')).toHaveCount(0);
  await page.locator('.items .entry', { hasText: 'The traininglogs Journey' }).click();
  await expect(page).toHaveURL('/tech/knowledge-base/traininglogs/');
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Tech' }).click();
  await expect(page).toHaveURL('/tech/');
});

test('Fitness lists its articles, then Personal Records, then the coming ones greyed and unlinked', async ({ page }) => {
  await page.goto('/');
  await page.locator('.row[data-side="fit"]').click();
  await expect(page).toHaveURL('/fitness/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fitness');
  await expect(page.locator('.items .entry strong')).toHaveText([
    'Skinny Fat Solution',
    'Training', // a sample page
    'Personal Records',
    'Get Strong ASAP',
    'Get Muscular ASAP',
    'Touch My... Toe',
    'I Kill You!',
    'Death by Hanging',
    'Calisthenics',
  ]);
  await expect(page.locator('.items a.entry')).toHaveCount(3);
  await expect(page.locator('.items .entry.soon')).toHaveCount(6);
  await expect(page.locator('.items .entry.soon').first()).toHaveText(/^Get Strong ASAP\s*Soon$/);
});

test('a list title has the weight of the big Home words at the size of a tile', async ({ page }) => {
  await page.goto('/');
  const word = await page.locator('.rows .display').first().evaluate((el) => {
    const css = getComputedStyle(el);
    return { family: css.fontFamily, weight: css.fontWeight };
  });
  for (const path of ['/tech/', '/fitness/', '/blog/']) {
    await page.goto(path);
    const title = await page.locator('.items .entry strong').first().evaluate((el) => {
      const css = getComputedStyle(el);
      return { family: css.fontFamily, weight: css.fontWeight, size: css.fontSize };
    });
    expect(title, path).toEqual({ ...word, size: '19px' });
  }
});

test('the sidebar has Tech, Fitness and Blog, whose names open the section and whose arrows only fold it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/tech/knowledge-base/traininglogs/');
  const tree = page.getByRole('navigation', { name: 'Pages' });
  await expect(tree.locator('.section > .sgrow > a, a.section')).toHaveText(['Tech', 'Fitness', 'Blog']);
  for (const gone of ['Overview', 'Knowledge Base', 'Projects', 'Demos', 'Tutorials', 'Programs']) {
    await expect(tree.getByText(gone, { exact: true })).toHaveCount(0);
  }
  await tree.getByRole('button', { name: 'Expand Tech' }).click();
  await expect(tree.getByRole('link', { name: 'The traininglogs Journey' })).toBeHidden();
  await expect(page).toHaveURL('/tech/knowledge-base/traininglogs/');
  await tree.getByRole('link', { name: 'Tech', exact: true }).click();
  await expect(page).toHaveURL('/tech/');
  await expect(tree.getByRole('link', { name: 'Tech', exact: true })).toHaveAttribute('aria-current', 'page');
  await tree.getByRole('link', { name: 'Blog' }).click();
  await expect(page).toHaveURL('/blog/');
  await expect(tree.getByRole('link', { name: 'Blog' })).toHaveAttribute('aria-current', 'page');
});

test('a numbered list shows one plain number per item', async ({ page }) => {
  await page.goto('/fitness/knowledge-base/skinny-fat-solution/');
  const list = page.locator('.prose ol').first();
  expect(await list.evaluate((el) => getComputedStyle(el).listStyleType)).toBe('decimal');
  expect(await list.locator('li').first().evaluate((el) => getComputedStyle(el, '::before').content)).toMatch(/none|normal/);
});

test('Fitness lists the written chapter as a link and the coming ones as plain titles', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/fitness/knowledge-base/skinny-fat-solution/');
  const tree = page.getByRole('navigation', { name: 'Pages' });
  await expect(tree.getByRole('link', { name: 'Skinny Fat Solution' })).toHaveAttribute('aria-current', 'page');
  await expect(tree.locator('.nl.soon', { hasText: 'Get Strong ASAP' })).toBeVisible();
  await expect(tree.getByRole('link', { name: 'Get Strong ASAP' })).toHaveCount(0);
  await expect(page.locator('.prose ol li')).toHaveCount(9);
});

test('Blog lists posts with their dates, and a post leads back to it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/blog/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Blog');
  await expect(page.locator('.items .entry strong')).toHaveText([
    'Building traininglogs: A Python Pipeline for My Gym Data',
  ]);
  await expect(page.locator('.items .entry').first()).toContainText('2 Apr 2026');
  await expect(page.locator('.empty')).toHaveCount(0);
  await page.locator('.items .entry').first().click();
  await expect(page).toHaveURL(article);
  const tree = page.getByRole('navigation', { name: 'Pages' });
  await expect(tree.getByRole('link', { name: 'Home' })).toHaveCount(0);
  await expect(tree.getByRole('link', { name: 'Building traininglogs' })).toHaveCount(0);
  await expect(tree.getByRole('link', { name: 'Blog' })).toHaveAttribute('aria-current', 'true');
  await expect(page.getByRole('link', { name: 'Apoorva Sharma' })).toHaveAttribute('href', '/');
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Blog' }).click();
  await expect(page).toHaveURL('/blog/');
});

test('sidebar never scrolls sideways', async ({ page }) => {
  for (const path of [chapter, article, fitChapter]) {
    await page.goto(path);
    const over = await page.locator('.side-nav').evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(over).toBe(0);
  }
});

test('Home footer has About and Contact, other pages add Home', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Footer' }).getByRole('link')).toHaveText(['About', 'Contact']);
  await page.goto('/404.html');
  await expect(page.getByRole('navigation', { name: 'Footer' }).getByRole('link')).toHaveText([
    'Home',
    'About',
    'Contact',
  ]);
});

test('cards stay small on a phone however long the text is', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/blog/', '/tech/', '/fitness/', '/tech/knowledge-base/system-design/']) {
    await page.goto(path);
    for (const height of await page.locator('.items .entry').evaluateAll((all) => all.map((c) => c.getBoundingClientRect().height))) {
      expect(height).toBeLessThan(230);
    }
  }
});

test('a section heading is bigger than the chapter cards under it', async ({ page }) => {
  await page.goto('/fitness/knowledge-base/training/');
  const section = await page.locator('.section h2').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const card = await page.locator('.items .entry strong').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(section).toBeGreaterThan(card * 1.2);
});

test('the top bar stays on screen while scrolling Blog and a content page', async ({ page }) => {
  for (const path of ['/blog/', '/tech/knowledge-base/system-design/caching/']) {
    await page.goto(path);
    await page.evaluate(() => scrollTo(0, 1e6));
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const top = await page.locator('header').first().evaluate((el) => el.getBoundingClientRect().top);
    expect(top).toBe(0);
  }
});

test('on a short page the footer sits at the bottom of the screen', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ['/blog/', '/404.html', '/fitness/knowledge-base/training/foundations/']) {
    await page.goto(path);
    const bottom = await page.locator('footer').evaluate((el) => el.getBoundingClientRect().bottom);
    expect(Math.round(bottom)).toBe(900);
  }
});

test('the footer rule is as wide as the text above it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/about/');
  const [rule, title] = await Promise.all([
    page.locator('footer .inner').evaluate((el) => el.getBoundingClientRect().left),
    page.locator('h1').evaluate((el) => el.getBoundingClientRect().left),
  ]);
  expect(Math.round(rule)).toBe(Math.round(title));
});

test('phone header on About is one row with the full name, Tech, Fitness, Blog and the theme button', async ({ page }) => {
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/about/');
    await expect(page.getByRole('link', { name: 'Apoorva Sharma' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link')).toHaveText(['Tech', 'Fitness', 'Blog']);
    await expect(page.getByRole('button', { name: 'Switch theme' })).toBeVisible();
    expect(await page.locator('header').evaluate((el) => el.getBoundingClientRect().height)).toBe(64);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  }
});

test('About and Contact leave the phone header but stay reachable from the footer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Footer' }).getByRole('link')).toHaveText(['About', 'Contact']);
});

test('Home rows, Say Hello and the 404 heading share one display size; only the name is bigger', async ({ page }) => {
  const size = (selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).fontSize);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const [row, hello, name] = [await size('.rows .display'), await size('.hello .display'), await size('h1')];
  await page.goto('/404.html');
  const missing = await size('h1');
  expect(new Set([row, hello, missing]).size).toBe(1);
  expect(parseFloat(name)).toBeGreaterThan(parseFloat(row));
});

test('phone nav links are spaced evenly between the name and the theme button', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await page.goto('/about/');
  const gaps = await page.evaluate(() => {
    const edges = [document.querySelector('.brand'), ...document.querySelectorAll('header .link:not(.secondary)'), document.querySelector('.theme-toggle')].map((e) => e!.getBoundingClientRect());
    return edges.slice(1).map((r, i) => r.left - edges[i].right);
  });
  expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(4);
});

test('on a phone each Home row shows its word above its description', async ({ page }) => {
  for (const width of [360, 390, 600]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    for (const row of await page.locator('.rows .row').all()) {
      const [word, text] = await Promise.all([
        row.locator('.display').evaluate((el) => el.getBoundingClientRect().bottom),
        row.locator('.row-text').evaluate((el) => el.getBoundingClientRect().top),
      ]);
      expect(text).toBeGreaterThanOrEqual(word - 1);
    }
  }
});

test('page content starts close under the top bar on every page type', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [path, selector] of [['/tech/knowledge-base/system-design/caching/', 'h1'], ['/blog/', 'h1'], ['/tech/', 'h1']] as const) {
    await page.goto(path);
    const gap = await page.locator(selector).first().evaluate((el) => el.getBoundingClientRect().top - 64);
    expect(gap).toBeLessThanOrEqual(40);
  }
});

test('a row glows when hovered with a mouse', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const row = page.locator('.rows .row').nth(1);
  const glow = () => row.evaluate((el) => getComputedStyle(el, '::before').opacity);
  expect(await glow()).toBe('0');
  await row.hover();
  await expect.poll(glow).toBe('1');
});

test('list rows light in the colour of their section and lift, and Soon rows never light', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const [path, colour] of [['/tech/', '59, 130, 255'], ['/fitness/', '240, 40, 156'], ['/blog/', '255, 230, 0']] as const) {
    await page.goto(path);
    const row = page.locator('.items a.entry').first();
    const look = () => row.evaluate((el) => {
      const light = getComputedStyle(el, '::before');
      const lifted = (css: CSSStyleDeclaration) => (css.transform === 'none' ? 0 : new DOMMatrix(css.transform).m42);
      return { light: light.opacity, up: lifted(light), words: lifted(getComputedStyle(el.querySelector('strong')!)) };
    });
    expect(await look(), path).toEqual({ light: '0', up: 0, words: 0 });
    const before = await row.boundingBox();
    await row.hover();
    await expect.poll(look, path).toEqual({ light: '1', up: -3, words: -3 });
    expect(await row.boundingBox(), path).toEqual(before);
    expect(await row.evaluate((el) => getComputedStyle(el, '::before').boxShadow), path).toContain(colour);
  }
  await page.goto('/fitness/');
  expect(await page.locator('.entry.soon').first().evaluate((el) => getComputedStyle(el, '::before').content)).toBe('none');
});

test('with reduced motion a row still lights but does not lift', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/tech/');
  const row = page.locator('.items a.entry').first();
  await row.hover();
  const look = await row.evaluate((el) => {
    const css = getComputedStyle(el, '::before');
    return { opacity: css.opacity, transform: css.transform };
  });
  expect(look).toEqual({ opacity: '1', transform: 'none' });
});

test('on a touch screen a row lifts as it scrolls past the reading spot, then settles', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 750 } });
  const page = await context.newPage();
  await page.goto('/');
  expect(await page.evaluate(() => [matchMedia('(hover: none)').matches, CSS.supports('animation-timeline: view()')])).toEqual([true, true]);
  const row = page.locator('.rows .row').nth(1);
  // Puts the middle of the row this far down the screen, as a share of its height.
  const at = async (share: number) => {
    await row.evaluate((el, s) => {
      const box = el.getBoundingClientRect();
      scrollTo({ top: scrollY + box.top + box.height / 2 - innerHeight * s, behavior: 'instant' });
    }, share);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    return row.evaluate((el) => {
      const light = getComputedStyle(el, '::before');
      const words = getComputedStyle(el.firstElementChild!).transform;
      return { light: Number(light.opacity), up: words === 'none' ? 0 : new DOMMatrix(words).m42 };
    });
  };
  expect(await at(0.8)).toEqual({ light: 0, up: 0 });
  const spot = await at(1 / 3);
  expect(spot.light).toBeCloseTo(0.7, 1);
  expect(spot.up).toBeCloseTo(-3, 1);
  expect(await at(0.02)).toEqual({ light: 0, up: 0 });
  await context.close();
});

test('the Blog dot is the yellow of the Résumé button in both themes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/blog/');
  const dot = () => page.locator('.dot.blog').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await dot()).toBe('rgb(255, 230, 0)');
  await page.getByRole('button', { name: 'Switch theme' }).click();
  expect(await dot()).toBe('rgb(255, 230, 0)');
});

test('a row has a pressed glow for touch and a mouse user sees no row lit by scrolling', async ({ page }) => {
  await page.goto('/');
  const pressed = await page.evaluate(() =>
    [...document.styleSheets].some((sheet) => {
      try {
        return [...sheet.cssRules].some((rule) => rule instanceof CSSStyleRule && rule.selectorText.includes('.row:active::before'));
      } catch {
        return false;
      }
    }),
  );
  expect(pressed).toBe(true);
  await expect(page.locator('.rows .row.on')).toHaveCount(0);
});

test('every description on the site is one size, and no text is smaller than 14px', async ({ page }) => {
  const sizes = async (selector: string) => page.locator(selector).evaluateAll((all) => [...new Set(all.map((el) => getComputedStyle(el).fontSize))]);
  await page.setViewportSize({ width: 390, height: 844 });
  const found: string[] = [];
  await page.goto('/tech/knowledge-base/system-design/');
  found.push(...(await sizes('.intro')), ...(await sizes('.entry .desc')));
  await page.goto('/fitness/knowledge-base/training/');
  found.push(...(await sizes('.section p')));
  await page.goto('/tech/');
  found.push(...(await sizes('.intro')), ...(await sizes('.entry .desc')));
  await page.goto('/');
  found.push(...(await sizes('.row-desc')), ...(await sizes('.caption')), ...(await sizes('.hello p')));
  await page.goto('/blog/');
  found.push(...(await sizes('.entry .desc')));
  expect([...new Set(found)]).toEqual(['17px']);

  for (const path of ['/', '/tech/', '/blog/', '/tech/knowledge-base/system-design/caching/', '/fitness/knowledge-base/training/']) {
    await page.goto(path);
    const smallest = await page.evaluate(() => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let min = 99;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const el = node.parentElement!;
        if (!node.textContent!.trim() || getComputedStyle(el).display === 'none' || el.closest('.sr-only, script, style')) continue;
        min = Math.min(min, parseFloat(getComputedStyle(el).fontSize));
      }
      return min;
    });
    expect(smallest, path).toBeGreaterThanOrEqual(13.9);
  }
});

test('rows and Say Hello never fade in on scroll, so nothing can flash while scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.evaluate(() => scrollTo(0, 1e6));
  await page.waitForTimeout(300);
  const names = await page.locator('.rows .row, .hello').evaluateAll((all) => all.map((el) => getComputedStyle(el).animationName));
  expect(new Set(names)).toEqual(new Set(['none']));
});

test('the stylesheet has one page transition and the chrome keeps its place', async ({ page }) => {
  await page.goto('/');
  const hrefs = await page.locator('link[rel="stylesheet"][href^="/_astro"]').evaluateAll((all) => all.map((l) => (l as HTMLLinkElement).href));
  const inline = await page.locator('style').allTextContents();
  const css = [...inline, ...(await Promise.all(hrefs.map(async (href) => (await page.request.get(href)).text())))].join('\n');
  expect(css).toContain('@view-transition');
  expect(css).toContain('view-transition-name:topbar');
  expect(css).not.toMatch(/:active\s*\{\s*opacity/);
});

test('each drawing is nudged left so its figure sits under the middle of the spotlight', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  for (const [side, min] of [['tech', 0.04], ['fit', 0.06]] as const) {
    const shift = await page.locator(`.scene[data-side="${side}"] .art img`).evaluate((img) => {
      const matrix = new DOMMatrix(getComputedStyle(img).transform);
      return -matrix.m41 / img.getBoundingClientRect().width;
    });
    expect(shift).toBeGreaterThan(min);
  }
});

test('pressing never greys text, and hovering a link shows a plate, not an underline', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/tech/knowledge-base/system-design/caching/');
  const crumb = page.locator('.crumb a').first();
  const look = () => crumb.evaluate((el) => {
    const css = getComputedStyle(el);
    return { opacity: css.opacity, decoration: css.textDecorationLine, plate: css.boxShadow !== 'none' && css.backgroundColor !== 'rgba(0, 0, 0, 0)' };
  });
  expect((await look()).plate).toBe(false);
  await crumb.hover();
  await expect.poll(async () => (await look()).plate).toBe(true);
  await page.mouse.down();
  const pressed = await look();
  expect(pressed.opacity).toBe('1');
  expect(pressed.decoration).toBe('none');
  // Letting go follows the link. Wait for that page, or the next goto can be cut off halfway.
  await page.mouse.up();
  await page.waitForURL('/tech/');

  await page.goto('/blog/');
  const entry = page.locator('.entry').first();
  await entry.hover();
  expect(await entry.locator('strong').evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe('none');
  await expect.poll(() => entry.evaluate((el) => getComputedStyle(el, '::before').opacity)).toBe('1');
});


test('a pressed row lights at once with no fade, and iOS tap extras are switched off', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const row = page.locator('.rows .row').first();
  const highlight = await row.evaluate((el) => getComputedStyle(el).getPropertyValue('-webkit-tap-highlight-color'));
  expect(highlight).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  await row.scrollIntoViewIfNeeded();
  const box = (await row.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  const glow = await row.evaluate((el) => {
    const css = getComputedStyle(el, '::before');
    return { opacity: css.opacity, duration: css.transitionDuration };
  });
  expect(glow).toEqual({ opacity: '1', duration: '0s' });
  await page.mouse.move(box.x + 20, 5);
  await page.mouse.up();
  await expect(page).toHaveURL('/');
});
