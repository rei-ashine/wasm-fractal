import { test, expect, waitForLayout, waitForSimulator, waitForRenders, type Page } from './fixtures';
import { FRACTALS } from '../src/config/fractalConfig';

const zoomLabel = (page: Page) => page.locator('.fractal-simulator .simulator-zoom');
const input = (page: Page, label: string) => page.getByRole('textbox', { name: label, exact: true });

// Types a value and leaves the input, which applies it, as on a phone keypad without Enter
async function typeAndLeave(page: Page, label: string, value: string) {
  await input(page, label).fill(value);
  await page.getByRole('heading', { level: 1 }).click();
}

// Without the Wasm file or the worker every render fails, as when the connection drops
for (const [what, file] of [['Wasm file', /\.wasm$/], ['worker', /fractalWorker.*\.js$/]] as const) {
  test(`without the ${what} the simulator says it could not render, and Retry renders`, async ({ page }) => {
    await page.route(file, (route) => route.abort());
    await page.goto('#/mandelbrot');
    const status = page.locator('.fractal-simulator .simulator-status');
    await expect(status).toContainText('Could not render');
    // Still failing, it says so again
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(status).toContainText('Could not render');
    await page.unroute(file);
    await page.getByRole('button', { name: 'Retry' }).click();
    await waitForSimulator(page);
    await expect(page.getByRole('button', { name: 'Retry' })).toHaveCount(0);
  });
}

test('the inputs open the numeric keypad', async ({ page }) => {
  await page.goto('#/julia');
  for (const label of ['Center Re', 'Center Im', 'Zoom', 'c Re', 'c Im']) {
    await expect(input(page, label)).toHaveAttribute('inputmode', 'decimal');
  }
  await expect(input(page, 'Max iterations')).toHaveAttribute('inputmode', 'numeric');
  await expect(page.getByRole('button', { name: 'Go' })).toHaveCount(0);
});

test('values apply when an input is left or on Enter', async ({ page }) => {
  await page.goto('#/mandelbrot');
  await waitForSimulator(page);
  await input(page, 'Zoom').fill('8');
  await expect(zoomLabel(page)).toHaveText('×1');
  await page.getByRole('heading', { level: 1 }).click();
  await expect(zoomLabel(page)).toHaveText('×8');
  await input(page, 'Zoom').fill('16');
  await input(page, 'Zoom').press('Enter');
  await expect(zoomLabel(page)).toHaveText('×16');
  // A value that cannot be read is marked and kept
  await typeAndLeave(page, 'Zoom', 'abc');
  await expect(input(page, 'Zoom')).toHaveAttribute('aria-invalid', 'true');
  await expect(input(page, 'Zoom')).toHaveValue('abc');
});

test('± flips the sign', async ({ page }) => {
  await page.goto('#/mandelbrot');
  await waitForSimulator(page);
  // Without focus in its input it applies at once
  await page.getByRole('button', { name: 'Flip the sign of Center Re' }).click();
  await expect(input(page, 'Center Re')).toHaveValue('0.5000');
  // While typing it keeps the focus and the draft, applied when the input is left
  await input(page, 'Center Im').fill('0.25');
  await page.getByRole('button', { name: 'Flip the sign of Center Im' }).click();
  await expect(input(page, 'Center Im')).toBeFocused();
  await expect(input(page, 'Center Im')).toHaveValue('-0.25');
  await page.getByRole('heading', { level: 1 }).click();
  await expect(input(page, 'Center Im')).toHaveValue(/^-0\.2500/);
});

test('the toolbar keeps its height as the zoom and the render time change', async ({ page, isMobile }) => {
  const toolbar = page.locator('.fractal-simulator .simulator-toolbar');
  // Phones from the narrowest to the widest: the toolbar wrapped differently on each
  for (const width of isMobile ? [320, 390, 430] : [1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('#/burning-ship');
    await waitForSimulator(page);
    const height = async () => (await toolbar.boundingBox())!.height;
    const first = await height();
    for (const zoom of ['128', '1e20']) {
      await typeAndLeave(page, 'Zoom', zoom);
      await waitForSimulator(page);
      expect(await height(), `toolbar at ${width} px and ${await zoomLabel(page).textContent()}`).toBe(first);
    }
    await expect(zoomLabel(page)).toContainText('(max)');
    // The times a slow machine takes, put in the status as this one may be fast
    for (const ms of [1234, 123456]) {
      await page.locator('.fractal-simulator .simulator-status').evaluate((status, text) => {
        status.firstChild!.nodeValue = text;
      }, `Rendered in ${ms} ms`);
      expect(await height(), `toolbar at ${width} px and ${ms} ms`).toBe(first);
    }
  }
});

test('the address keeps the view: a reload, Back and a copied address show it', async ({ page }) => {
  await page.goto('#/');
  await page.goto('#/julia');
  await waitForSimulator(page);
  const entries = await page.evaluate(() => history.length);
  // The first view needs nothing in the address
  await expect(page).toHaveURL(/#\/julia$/);
  await typeAndLeave(page, 'Center Re', '0.25');
  await typeAndLeave(page, 'Zoom', '8');
  await typeAndLeave(page, 'Max iterations', '500');
  await typeAndLeave(page, 'c Im', '0.2');
  const address = /#\/julia\?re=0\.25&im=0&zoom=8&iter=500&cre=-0\.7269&cim=0\.2$/;
  await expect(page).toHaveURL(address);
  expect(await page.evaluate(() => history.length)).toBe(entries);

  const showsTheView = async (p: Page) => {
    await waitForSimulator(p);
    await expect(zoomLabel(p)).toHaveText('×8');
    await expect(input(p, 'Center Re')).toHaveValue(/^0\.250*$/);
    await expect(input(p, 'Max iterations')).toHaveValue('500');
    await expect(p.getByRole('checkbox', { name: 'Auto' })).not.toBeChecked();
    await expect(input(p, 'c Im')).toHaveValue('0.2');
    await expect(p).toHaveURL(address);
  };
  await page.reload();
  await showsTheView(page);
  await page.getByRole('link', { name: 'Terms |' }).evaluate((a: HTMLElement) => a.click());
  await expect(page.getByRole('heading', { level: 1, name: 'Terms of Service' })).toBeVisible();
  await page.goBack();
  await showsTheView(page);

  // Reset clears the address
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page).toHaveURL(/#\/julia$/);
});

test('an address opened over the page, and the menu, set the view', async ({ page }) => {
  await page.goto('#/mandelbrot?zoom=4');
  await waitForSimulator(page);
  await expect(zoomLabel(page)).toHaveText('×4');
  // The page keeps the address it was given in the form it writes itself
  await expect(page).toHaveURL(/\?re=-0\.5&im=0&zoom=4$/);
  await page.goto('#/mandelbrot?re=-0.5&im=0&zoom=16');
  await expect(zoomLabel(page)).toHaveText('×16');
  await waitForSimulator(page);
  // The page's own menu link goes back to its first view
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('navigation', { name: 'Fractals' }).getByRole('link', { name: 'Mandelbrot Set' }).click();
  await expect(zoomLabel(page)).toHaveText('×1');
  await expect(page).toHaveURL(/#\/mandelbrot$/);
  // Beyond the limits or unreadable: as near as the page can show
  await page.goto('#/mandelbrot?re=abc&zoom=1e300');
  await expect(zoomLabel(page)).toContainText('(max)');
  await waitForSimulator(page);
});

test('Save image saves what the canvas shows', async ({ page, isMobile }) => {
  // The share sheet, which phones have, in place of the browser's: it keeps what it is given
  await page.addInitScript(() => {
    const w = window as unknown as { shared: File[]; shareError?: string };
    w.shared = [];
    navigator.canShare = () => true;
    navigator.share = async (data) => {
      if (w.shareError) throw new DOMException('', w.shareError);
      w.shared.push(...data!.files!);
    };
  });
  await page.goto('#/julia');
  await waitForSimulator(page);
  const save = page.getByRole('button', { name: 'Save image' });
  const download = async () => {
    const [file] = await Promise.all([page.waitForEvent('download'), save.click()]);
    expect(file.suggestedFilename()).toBe('julia.png');
  };
  if (isMobile) {
    // The sheet opens within the click: a browser may refuse it some seconds later
    expect(await save.evaluate((button: HTMLElement) => {
      button.click();
      return (window as unknown as { shared: File[] }).shared.length;
    })).toBe(1);
    expect(await page.evaluate(async () => {
      const [file] = (window as unknown as { shared: File[] }).shared;
      const image = await createImageBitmap(file);
      const canvas = document.querySelector('canvas')!;
      return [file.name, file.type, image.width === canvas.width && image.height === canvas.height];
    })).toEqual(['julia.png', 'image/png', true]);
    // The sheet refused by the browser: downloaded instead
    await page.evaluate(() => { (window as unknown as { shareError: string }).shareError = 'NotAllowedError'; });
  }
  await download();
  // Nothing to save until the next image is complete
  await page.getByRole('button', { name: '+', exact: true }).click();
  await expect(save).toBeDisabled();
  await waitForSimulator(page);
  await expect(save).toBeEnabled();
});

test('the simulator is spaced like the formula above it and the gallery below', async ({ page }) => {
  // Below the last gallery card, the GitHub icon
  await page.goto('#/');
  await waitForRenders(page, FRACTALS.length);
  const galleryGap = await page.evaluate(() =>
    document.querySelector('footer img')!.getBoundingClientRect().top
      - [...document.querySelectorAll('main p')].pop()!.getBoundingClientRect().bottom);

  await page.goto('#/julia');
  await waitForSimulator(page);
  await expect(page.locator('main mjx-container').first()).toBeVisible({ timeout: 30_000 });
  const gaps = await page.evaluate(() => {
    const top = (s: string) => document.querySelector(s)!.getBoundingClientRect().top;
    const bottom = (e: Element) => e.getBoundingClientRect().bottom;
    const canvas = document.querySelector('.fractal-simulator canvas')!;
    const formula = [...document.querySelectorAll('main mjx-container[display="true"] mjx-math')].pop()!;
    const lastInput = [...document.querySelectorAll('.fractal-simulator input')].pop()!;
    return {
      formulaToCanvas: top('.fractal-simulator canvas') - bottom(formula),
      canvasToToolbar: top('.fractal-simulator .simulator-toolbar') - bottom(canvas),
      inputsToFooter: top('footer img') - bottom(lastInput),
    };
  });
  expect(Math.abs(gaps.canvasToToolbar - gaps.formulaToCanvas)).toBeLessThanOrEqual(4);
  expect(gaps.inputsToFooter).toBeCloseTo(galleryGap, 0);
});

test('no horizontal scrolling', async ({ page }) => {
  for (const hash of ['#/', '#/julia', '#/terms']) {
    await page.goto(hash);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test.describe('touch', () => {
  test.skip(({ isMobile }) => !isMobile, 'fingers on a phone');

  type Point = { x: number; y: number };
  // Fingers moved in steps from where they are pressed to where they are lifted, as a phone
  // sends them, after holding them still for holdMs
  async function swipe(page: Page, from: Point[], to: Point[], { steps = 10, holdMs = 0 } = {}) {
    const cdp = await page.context().newCDPSession(page);
    const at = (t: number) => from.map((p, id) => ({ id, x: p.x + (to[id].x - p.x) * t, y: p.y + (to[id].y - p.y) * t }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
    // The hold is time itself: nothing to wait for
    if (holdMs > 0) await page.waitForTimeout(holdMs);
    for (let i = 1; i <= steps; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / steps) });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }

  // The page scrolled so that the canvas fills the middle of the screen, and its box there
  async function canvasInView(page: Page) {
    await page.goto('#/mandelbrot');
    await waitForSimulator(page);
    await waitForLayout(page);
    const canvas = page.locator('.fractal-simulator canvas');
    await canvas.evaluate((c) => c.scrollIntoView({ block: 'center', behavior: 'instant' }));
    return (await canvas.boundingBox())!;
  }

  test('one finger scrolls the page over the canvas and shows how to move it', async ({ page }) => {
    const box = await canvasInView(page);
    const scrollY = await page.evaluate(() => window.scrollY);
    // The hint shows for under a second, which a slow machine can spend before the checks below:
    // whether it ever showed is recorded as it happens
    await page.locator('.fractal-simulator .simulator-hint').evaluate((hint) => {
      const w = window as unknown as { hintShown: boolean };
      w.hintShown = false;
      new MutationObserver(() => {
        if (hint.classList.contains('show')) w.hintShown = true;
      }).observe(hint, { attributes: true, attributeFilter: ['class'] });
    });
    const x = box.x + box.width / 2;
    await swipe(page, [{ x, y: box.y + box.height - 20 }], [{ x, y: box.y + 20 }]);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollY + 50);
    await expect.poll(() => page.evaluate(() => (window as unknown as { hintShown: boolean }).hintShown)).toBe(true);
    await expect(input(page, 'Center Re')).toHaveValue('-0.5000');
    await expect(input(page, 'Center Im')).toHaveValue('0.0000');
    // It fades once the finger has stopped
    await expect(page.locator('.fractal-simulator .simulator-hint')).not.toHaveClass(/\bshow\b/);
  });

  test('two fingers move and pinch the view, not the page', async ({ page }) => {
    const box = await canvasInView(page);
    const scrollY = await page.evaluate(() => window.scrollY);
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    // Both fingers to the right: the image follows, so the center moves left
    await swipe(page, [{ x: cx - 50, y: cy }, { x: cx + 10, y: cy }], [{ x: cx + 10, y: cy }, { x: cx + 70, y: cy }]);
    // Waited for, not read once: the simulator can still show the last render's status when the
    // touches have been sent, before the moved view reaches the inputs
    await expect.poll(async () => Number(await input(page, 'Center Re').inputValue())).toBeLessThan(-0.6);
    await expect(input(page, 'Center Im')).toHaveValue('0.0000');
    await waitForSimulator(page);
    // Apart, then about the same midpoint: zoomed in
    await swipe(page, [{ x: cx - 30, y: cy }, { x: cx + 30, y: cy }], [{ x: cx - 90, y: cy }, { x: cx + 90, y: cy }]);
    await expect(zoomLabel(page)).not.toHaveText('×1');
    await waitForSimulator(page);
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
  });

  test('a finger held still, then dragged, moves the view and not the page', async ({ page }) => {
    const box = await canvasInView(page);
    const scrollY = await page.evaluate(() => window.scrollY);
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    // Held a little longer than HOLD_MS (400 ms), then to the right: the center moves left
    await swipe(page, [{ x: cx - 30, y: cy }], [{ x: cx + 30, y: cy + 40 }], { holdMs: 600 });
    // Waited for, as above
    await expect.poll(async () => Number(await input(page, 'Center Re').inputValue())).toBeLessThan(-0.6);
    await expect.poll(async () => Number(await input(page, 'Center Im').inputValue())).not.toBe(0);
    await waitForSimulator(page);
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
    await expect(page.locator('.fractal-simulator .simulator-hint')).not.toHaveClass(/\bshow\b/);
    // The ring of the grabbed view goes with the finger
    await expect(page.locator('.fractal-simulator .simulator-canvas')).not.toHaveClass(/\bholding\b/);
  });

  test('a double tap zooms in 2x', async ({ page }) => {
    const box = await canvasInView(page);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.touchscreen.tap(x, y);
    await page.touchscreen.tap(x, y);
    await expect(zoomLabel(page)).toHaveText('×2');
  });
});

test('a trackpad pinch zooms as far as the fingers spread', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a trackpad');
  await page.goto('#/mandelbrot');
  await waitForSimulator(page);
  const box = (await page.locator('.fractal-simulator canvas').boundingBox())!;
  // Chromium sends it as wheel events with ctrlKey
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.synthesizePinchGesture', { x: box.x + box.width / 2, y: box.y + box.height / 2, scaleFactor: 2 });
  await waitForSimulator(page);
  expect(Number(await input(page, 'Zoom').inputValue())).toBeCloseTo(2, 2);
});

test('typing the max iterations that Auto shows turns Auto off', async ({ page }) => {
  await page.goto('#/mandelbrot');
  await waitForSimulator(page);
  const auto = page.getByRole('checkbox', { name: 'Auto' });
  await expect(auto).toBeChecked();
  const shown = await input(page, 'Max iterations').inputValue();
  // Typed over, as a person does: the same text put in at once is no change to React
  await input(page, 'Max iterations').fill('');
  await input(page, 'Max iterations').pressSequentially(shown);
  await page.getByRole('heading', { level: 1 }).click();
  await expect(auto).not.toBeChecked();
  await expect(input(page, 'Max iterations')).toHaveValue(shown);
});

test('a new c keeps the old formula until the new one is typeset', async ({ page }) => {
  await page.goto('#/julia');
  await waitForSimulator(page);
  await expect(page.locator('main mjx-container').first()).toBeVisible({ timeout: 30_000 });
  // Typesetting slowed down as on a phone, where it took long enough to see, and every frame,
  // whether raw TeX (its backslashes) is in the visible text of the page
  await page.evaluate(() => {
    const w = window as unknown as { sawTeX: boolean; MathJax: { typesetPromise: (e: Element[]) => Promise<void> } };
    const typeset = w.MathJax.typesetPromise.bind(w.MathJax);
    w.MathJax.typesetPromise = (elements) => new Promise((r) => setTimeout(r, 300)).then(() => typeset(elements));
    w.sawTeX = false;
    const check = () => {
      if (document.querySelector('main')!.innerText.includes('\\')) w.sawTeX = true;
      requestAnimationFrame(check);
    };
    check();
  });
  await typeAndLeave(page, 'c Re', '-0.8');
  await expect(page.locator('main')).toContainText('0.8');
  await expect(page.locator('.math-pending')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { sawTeX: boolean }).sawTeX)).toBe(false);
});

test('the mouse drags the view', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a mouse');
  await page.goto('#/mandelbrot');
  await waitForSimulator(page);
  const box = (await page.locator('.fractal-simulator canvas').boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 60, cy, { steps: 5 });
  await page.mouse.up();
  await waitForSimulator(page);
  expect(Number(await input(page, 'Center Re').inputValue())).toBeLessThan(-0.6);
});
