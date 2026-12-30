import { test, expect, waitForLayout, waitForRenders, axeViolations, type Page } from './fixtures';
import { FRACTALS } from '../src/config/fractalConfig';

// A link of the menu; the gallery cards behind it have links of the same names
const menuLink = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Fractals' }).getByRole('link', { name, exact: true });

test('the gallery renders every fractal', async ({ page }) => {
  await page.goto('#/');
  await waitForRenders(page, FRACTALS.length);
  // Each card shows the name of its fractal, which names its link
  const main = page.getByRole('main');
  for (const f of FRACTALS) {
    await expect(main.getByRole('link', { name: f.title, exact: true })).toBeVisible();
    await expect(main.getByText(f.title, { exact: true })).toBeVisible();
  }
});

test('the gallery computes at most 2 pixels a CSS pixel', async ({ page }) => {
  await page.goto('#/');
  await waitForRenders(page, FRACTALS.length);
  const [width, ratio] = await page.evaluate(() => [document.querySelector('canvas')!.width, window.devicePixelRatio]);
  expect(width).toBe(300 * Math.min(ratio, 2));
});

test('an unknown address shows a page that leads back to the gallery', async ({ page }) => {
  await page.goto('#/no-such-page');
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  await expect(page).toHaveTitle('Page not found | Fractals');
  await page.getByRole('main').getByRole('link', { name: 'Gallery' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Gallery' })).toBeVisible();
});

test('the definition reads with a space at its line breaks', async ({ page }) => {
  await page.goto('#/mandelbrot');
  // textContent has no line breaks, so a missing space joins two words
  await expect(page.locator('main .lead').first()).toHaveText(/does not diverge where/);
});

test('the site name closes the open menu', async ({ page }) => {
  await page.goto('#/');
  const button = page.getByRole('button', { name: 'Menu' });
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('link', { name: 'Fractals', exact: true }).click();
  await expect(button).toHaveAttribute('aria-expanded', 'false');
});

// Without the Wasm file every render fails, as when the connection drops
test('a gallery image that fails says so and can be retried', async ({ page }) => {
  await page.route(/\.wasm$/, (route) => route.abort());
  await page.goto('#/');
  const retry = page.getByRole('button', { name: /^Retry/ });
  await expect(retry).toHaveCount(FRACTALS.length);
  await expect(page.getByText(/^Rendered in/)).toHaveCount(0);
  await page.unroute(/\.wasm$/);
  await page.getByRole('button', { name: 'Retry Mandelbrot Set' }).click();
  await waitForRenders(page, 1);
  await expect(retry).toHaveCount(FRACTALS.length - 1);
});

test('every page has its own title', async ({ page }) => {
  const pages: [string, string][] = [
    ['#/', 'Gallery | Fractals'],
    ...FRACTALS.map((f): [string, string] => [`#/${f.path}`, `${f.title} | Fractals`]),
    ['#/terms', 'Terms of Service | Fractals'],
    ['#/privacy', 'Privacy Policy | Fractals'],
  ];
  for (const [hash, title] of pages) {
    await page.goto(hash);
    await expect(page).toHaveTitle(title);
  }
});

test('a shared link has a description and an image', async ({ page, request }) => {
  await page.goto('#/');
  const meta = (name: string) => page.locator(`meta[name="${name}"], meta[property="${name}"]`).getAttribute('content');
  expect(await meta('og:description')).toBe(await meta('description'));
  // The image is one of the site's own files, of the size the tags give
  const site = (await meta('og:url'))!;
  const image = (await meta('og:image'))!;
  expect(image.startsWith(site)).toBe(true);
  const response = await request.get(image.slice(site.length));
  expect(response.headers()['content-type']).toBe('image/png');
  const png = await response.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)].map(String))
    .toEqual([await meta('og:image:width'), await meta('og:image:height')]);
});

test('a link opens the next page at its top, and Back returns to the position', async ({ page }) => {
  await page.goto('#/terms');
  // With the web font in, as its swap reflows the text and moves the scroll position
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  const bottom = await page.evaluate(() => window.scrollY);
  expect(bottom).toBeGreaterThan(0);
  // The footer link, clicked as a script so the test does not scroll it into view first
  await page.getByRole('link', { name: 'Privacy |' }).evaluate((a: HTMLElement) => a.click());
  await expect(page).toHaveURL(/#\/privacy$/);
  // The router shows the new page in a transition, after the URL changes: at its top once shown
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.goBack();
  await expect(page).toHaveURL(/#\/terms$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(bottom);
});

test('the menu opens over the page when it is scrolled down', async ({ page }) => {
  await page.goto('#/');
  await waitForRenders(page, FRACTALS.length);
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await page.getByRole('button', { name: 'Menu' }).click();
  const menu = page.getByRole('navigation', { name: 'Fractals' });
  await expect(menuLink(page, 'Celtic Mandelbrot')).toBeInViewport();
  const box = await menu.boundingBox();
  expect(box?.y).toBe(0);
  // A menu link opens its page at the top and closes the menu
  await menuLink(page, 'Burning Ship').click();
  await expect(page).toHaveURL(/#\/burning-ship$/);
  await expect(page.getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('heading', { level: 1, name: 'Burning Ship' })).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('the menu slides in whole and, tapped or clicked, rings none of its links', async ({ page }) => {
  await page.goto('#/');
  await waitForLayout(page);
  const link = menuLink(page, 'Mandelbrot Set');
  await page.getByRole('button', { name: 'Menu' }).click();
  // While it slides, the link has the size, and so the lines, it ends with (to the pixel: the
  // slide leaves fractions)
  const size = async () => {
    const { width, height } = (await link.boundingBox())!;
    return { width: Math.round(width), height: Math.round(height) };
  };
  const sliding = await size();
  const menu = page.getByRole('navigation', { name: 'Fractals' });
  await menu.evaluate((nav) => Promise.all(nav.getAnimations().map((a) => a.finished)));
  expect(await size()).toEqual(sliding);
  // The menu itself has the focus, so Tab goes on to its links
  await expect(menu).toBeFocused();
  await expect(menuLink(page, 'Gallery')).not.toBeFocused();
});

test.describe('keyboard', () => {
  test.skip(({ isMobile }) => isMobile, 'a desktop keyboard');

  test('the menu opens with the keyboard and closes with Escape', async ({ page }) => {
    await page.goto('#/');
    const button = page.getByRole('button', { name: 'Menu' });
    // The closed menu's links are not tab stops: the brand, then the menu button
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Fractals', exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(button).toBeFocused();
    for (const key of ['Enter', 'Space']) {
      await page.keyboard.press(key);
      await expect(button).toHaveAttribute('aria-expanded', 'true');
      await expect(menuLink(page, 'Gallery')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(menuLink(page, 'Julia Set')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(button).toHaveAttribute('aria-expanded', 'false');
      await expect(button).toBeFocused();
      await expect(page.getByRole('navigation', { name: 'Fractals' })).toBeHidden();
    }
  });

  test('the open menu keeps the focus off the page behind it', async ({ page }) => {
    await page.goto('#/');
    await waitForRenders(page, FRACTALS.length);
    const button = page.getByRole('button', { name: 'Menu' });
    await button.press('Enter');
    await expect(menuLink(page, 'Gallery')).toBeFocused();
    // Through the menu's links, the site name and the menu button, which stay in view above it
    for (let i = 0; i < FRACTALS.length + 6; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('main, footer'))).toBe(false);
    }
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
    // Closed, the page takes the focus again
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('main'))).toBe(true);
  });

  test('no accessibility violations', async ({ page }) => {
    await page.goto('#/');
    await waitForRenders(page, FRACTALS.length);
    expect(await axeViolations(page)).toEqual([]);
    await page.goto('#/julia');
    await waitForRenders(page, 1);
    expect(await axeViolations(page)).toEqual([]);
  });
});
