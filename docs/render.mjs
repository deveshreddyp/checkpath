// Rebuilds the README images from their HTML: node docs/render.mjs
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 520 }, deviceScaleFactor: 2 });
for (const name of ['banner', 'overview']) {
  await page.goto(new URL(`${name}.html`, import.meta.url).href);
  await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, import.meta.url)), fullPage: true });
}
await browser.close();
