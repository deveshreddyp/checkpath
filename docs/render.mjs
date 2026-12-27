// Rebuilds docs/overview.png from docs/overview.html: node docs/render.mjs
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 600 }, deviceScaleFactor: 2 });
await page.goto(new URL('overview.html', import.meta.url).href);
await page.screenshot({ path: fileURLToPath(new URL('overview.png', import.meta.url)), fullPage: true });
await browser.close();
