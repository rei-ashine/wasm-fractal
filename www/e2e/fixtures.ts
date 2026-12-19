import { test as base, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const bootstrapCss = require.resolve('bootstrap/dist/css/bootstrap.min.css');
const mathjaxDir = path.dirname(require.resolve('mathjax/es5/tex-mml-chtml.js'));
const axeScript = require.resolve('axe-core/axe.min.js');

// The version of a package that index.html loads from the CDN, which the npm package of the same
// name must match: the tests serve that package in its place, so another version would test a
// site that is not the one deployed. (Dependabot ignores these packages; see dependabot.yml.)
const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function cdnVersion(name: string): string {
  const pinned = indexHtml.match(new RegExp(`cdn\\.jsdelivr\\.net/npm/${name}@([\\w.-]+)/`))?.[1];
  if (!pinned) throw new Error(`index.html loads no ${name} from cdn.jsdelivr.net`);
  const installed: string = require(`${name}/package.json`).version;
  if (installed !== pinned) {
    throw new Error(`npm package ${name} is ${installed} but index.html loads ${name}@${pinned}: ` +
      'change both together, in package.json and index.html (with its integrity hash)');
  }
  return pinned;
}
const escape = (s: string) => s.replace(/[.]/g, '\\.');
const bootstrapVersion = cdnVersion('bootstrap');
const mathjaxVersion = cdnVersion('mathjax');

// Every test page loads Bootstrap and MathJax from the npm packages of the versions the site
// pins on the CDN, so the tests do not depend on the CDN, and never loads Google Tag Manager,
// so they do not count as visits. Any uncaught page error fails the test.
export const test = base.extend<{ page: Page }>({
  page: async ({ page }, use) => {
    await page.route(/googletagmanager\.com/, (route) => route.abort());
    await page.route(new RegExp(`cdn\\.jsdelivr\\.net/npm/bootstrap@${escape(bootstrapVersion)}/dist/css/bootstrap\\.min\\.css$`), (route) =>
      route.fulfill({ path: bootstrapCss, contentType: 'text/css', headers: { 'access-control-allow-origin': '*' } }));
    const mathjaxPrefix = `/npm/mathjax@${mathjaxVersion}/es5/`;
    await page.route(new RegExp(`cdn\\.jsdelivr\\.net${escape(mathjaxPrefix)}(.+)$`), (route) => {
      const file = new URL(route.request().url()).pathname.replace(mathjaxPrefix, '');
      return route.fulfill({ path: path.join(mathjaxDir, file), headers: { 'access-control-allow-origin': '*' } });
    });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await use(page);
    expect(errors, 'page errors').toEqual([]);
  },
});

export { expect };

// Waits until every fractal canvas on the page has finished rendering
export async function waitForRenders(page: Page, count: number) {
  await expect(page.getByText(/^Rendered in \d+ ms$/)).toHaveCount(count, { timeout: 60_000 });
}

// The simulator's render status, once it has finished
export async function waitForSimulator(page: Page) {
  await expect(page.locator('.fractal-simulator .simulator-status')).toHaveText(/^Rendered in \d+ ms$/, { timeout: 60_000 });
}

// The axe accessibility violations of the page, as "rule: element" lines
export async function axeViolations(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axeScript });
  return page.evaluate(async () => {
    const { violations } = await (window as any).axe.run(document);
    return violations.flatMap((v: any) => v.nodes.map((n: any) => `${v.id}: ${n.target.join(' ')}`));
  });
}
