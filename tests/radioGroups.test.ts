import { chromium, type Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createKeyboard } from '../src/browser/keyboard.ts';
import { chooseRadio } from '../src/journey/actions.ts';

let browser: Browser;

beforeAll(async () => {
  browser = await chromium.launch();
});

afterAll(() => browser?.close());

const group = (name: string, choices: string[]) =>
  choices.map((c) => `<label><input type="radio" name="${name}"> ${c}</label>`).join('');

describe('radio groups in a real browser', () => {
  it('leaves a group without the wanted choice exactly as it was', async () => {
    const page = await browser.newPage();
    await page.setContent(
      group('gift', ['Wrapped', 'Plain']) + group('delivery', ['Express', 'Standard']),
    );
    const keys: string[] = [];
    const keyboard = createKeyboard(page, await page.context().newCDPSession(page), async (key) => {
      keys.push(key);
    });

    await chooseRadio(keyboard, 'Standard');

    expect(await page.getByLabel('Standard').isChecked()).toBe(true);
    expect(await page.locator('[name="gift"]:checked').count()).toBe(0);
    expect(keys).toEqual(['Tab', 'Tab', 'ArrowDown']);
  });
});
