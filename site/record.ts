/** Records `demo.webm` from a built site. Run `npm run site` first, then `npm run video`. */
import { rename, rm } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, type Locator } from 'playwright';
import { preview } from 'vite';
import { captions } from './captions.ts';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
const size = { width: 960, height: 640 };
const server = await preview({
  configFile: path('../demo-shop/vite.config.ts'),
  base: './',
  build: { outDir: path('../dist/demo') },
  preview: { port: 5199, strictPort: true },
});
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: size, recordVideo: { dir: path('../dist/video'), size } });
const page = await context.newPage();

const button = (name: string) => page.getByRole('button', { name });
let line = 0;
const pause = (ms = 900) => page.waitForTimeout(ms);
/** Shows the next caption and leaves time to read it. */
async function say() {
  await page.evaluate((text) => {
    const box = document.getElementById('caption') ?? document.body.appendChild(document.createElement('div'));
    box.id = 'caption';
    box.style.cssText =
      'position:fixed;left:0;right:0;bottom:0;padding:18px 28px;background:#14171f;color:#fff;font:22px/1.4 system-ui;text-align:center;z-index:9';
    box.textContent = text;
  }, captions[line]!);
  line += 1;
  await pause(3600);
}
/** A recording has no pointer, so one is drawn where the mouse clicks. */
async function click(target: Locator) {
  const box = (await target.boundingBox())!;
  await page.evaluate(([x, y]) => {
    const dot = document.getElementById('pointer') ?? document.body.appendChild(document.createElement('div'));
    dot.id = 'pointer';
    dot.style.cssText =
      `position:fixed;width:22px;height:22px;border-radius:50%;background:#e8590ccc;left:${x}px;top:${y}px;z-index:10;pointer-events:none;transition:all .6s`;
  }, [box.x + Math.min(box.width / 2, 40), box.y + box.height / 2 - 11]);
  await pause();
  await target.click();
  await pause();
}
async function press(key: string, times = 1) {
  for (let i = 0; i < times; i++) {
    await page.keyboard.press(key);
    await pause(700);
  }
}

const shop = 'http://localhost:5199/?fault=delivery';
await page.goto(shop);
await say();
// The cover shown before the video is played.
await page.screenshot({ path: path('poster.png') });
await say();
await click(button('Add to cart'));
await click(button('View cart'));
await click(button('Checkout'));
await page.getByRole('textbox', { name: 'Email' }).pressSequentially('test@example.com', { delay: 40 });
await say();
await click(page.locator('.option', { hasText: 'Standard delivery' }));
await click(button('Continue to payment'));
await say();

await page.goto(shop);
await say();
await say();
await press('Tab');
await press('Enter');
await press('Tab');
await press('Enter');
await press('Tab');
await press('Enter');
await press('Tab');
await page.keyboard.type('test@example.com', { delay: 60 });
await say();
await press('Tab');
await say();
await press('Enter');
await say();

await page.goto(pathToFileURL(path('../dist/report/report.html')).href);
await say();
await page.getByRole('heading', { name: /Blocked step/ }).scrollIntoViewIfNeeded();
await say();
await page.getByRole('heading', { name: 'Suggested fix' }).evaluate((h) => h.scrollIntoView({ behavior: 'smooth' }));
await say();
await say();

const video = page.video()!;
await context.close();
await rename(await video.path(), path('demo.webm'));
await rm(path('../dist/video'), { recursive: true, force: true });
await browser.close();
await server.close();
console.log(`Recorded site/demo.webm with ${line} of ${captions.length} captions`);
