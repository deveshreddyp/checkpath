import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, errors, type Page } from 'playwright';
import { readFocused } from '../browser/accessibility.ts';
import { Blocked } from './actions.ts';
import { finalPage, tasks } from './buyOneCup.ts';
import type { Focused, Keyboard, Result } from './types.ts';

export type Options = { url: string; goal: string; outputDir: string };

async function showsPage(page: Page, heading: string): Promise<boolean> {
  try {
    await page.getByRole('heading', { name: heading, exact: true }).waitFor({ timeout: 3000 });
    return true;
  } catch (error) {
    // Only "it never appeared" is about the shop. Anything else is the tool failing.
    if (error instanceof errors.TimeoutError) return false;
    throw error;
  }
}

/** Runs the journey and writes `result.json` and one screenshot per key press. */
export async function runJourney({ url, goal, outputDir }: Options): Promise<Result> {
  const result: Result = { goal, status: 'error', steps: [] };
  await mkdir(join(outputDir, 'screenshots'), { recursive: true });
  let browser;
  let task = '';

  try {
    browser = await chromium.launch();
    const page = await browser.newPage();
    const cdp = await page.context().newCDPSession(page);

    const record = async (key: string): Promise<Focused | null> => {
      const focused = await readFocused(cdp);
      const number = String(result.steps.length + 1).padStart(3, '0');
      const screenshot = join('screenshots', `${number}.png`);
      await page.screenshot({ path: join(outputDir, screenshot) });
      result.steps.push({
        task,
        key,
        role: focused?.role ?? '',
        name: focused?.name ?? '',
        ...(focused?.state && { state: focused.state }),
        screenshot,
      });
      return focused;
    };

    const keyboard: Keyboard = {
      press: async (key) => {
        await page.keyboard.press(key);
        return record(key);
      },
      type: async (text) => {
        await page.keyboard.type(text);
        return record(`type "${text}"`);
      },
    };

    const response = await page.goto(url);
    if (!response?.ok()) throw new Error(`The page answered with status ${response?.status()}.`);

    for (const [index, current] of tasks.entries()) {
      // Checked before `task` moves on, so a missing page is blamed on the task that led to it.
      if (!(await showsPage(page, current.page))) {
        // If the very first page is wrong, this is not the shop the script was written for.
        if (index === 0) throw new Error(`No "${current.page}" heading at ${url}.`);
        throw new Blocked(`The "${current.page}" page did not appear.`);
      }
      task = current.name;
      await current.perform(keyboard);
    }
    if (!(await showsPage(page, finalPage))) {
      throw new Blocked(`The "${finalPage}" page did not appear.`);
    }
    result.status = 'passed';
  } catch (error) {
    if (error instanceof Blocked) {
      result.status = 'blocked';
      result.blockedAt = { task, reason: error.message };
    } else {
      result.error = error instanceof Error ? error.message : String(error);
    }
  } finally {
    await browser?.close();
  }

  await writeFile(join(outputDir, 'result.json'), JSON.stringify(result, null, 2));
  return result;
}
