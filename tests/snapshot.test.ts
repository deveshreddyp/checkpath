import { chromium, type Browser } from 'playwright';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { readPage } from '../src/browser/snapshot.ts';

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch();
});
afterAll(() => browser.close());

it('lists the page in the order it is read, so a heading stays with its fields', async () => {
  const page = await browser.newPage();
  await page.setContent(`
    <main><div><h2>Contact</h2><div><div><input aria-label="Email"></div></div></div>
    <h2>Delivery</h2><input aria-label="City"></main>
    <footer><a href="#">Privacy</a></footer>`);
  const nodes = await readPage(await page.context().newCDPSession(page));
  const order = nodes.filter((n) => n.role !== 'StaticText' && n.name).map((n) => n.name);
  expect(order).toEqual(['Contact', 'Email', 'Delivery', 'City', 'Privacy']);
});
