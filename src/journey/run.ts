import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, errors, type CDPSession, type Page } from 'playwright';
import type { Decide } from '../agent/decision.ts';
import { DEFAULT_LIMITS, runAgent, type Limits } from '../agent/runAgent.ts';
import { createKeyboard } from '../browser/keyboard.ts';
import { isLocal, refusal, stayLocal } from '../browser/safety.ts';
import { findCause } from '../detect/findCause.ts';
import { Blocked } from './actions.ts';
import { finalPage, tasks } from './buyOneCup.ts';
import type { Result } from './types.ts';

export type Options = {
  url: string;
  goal: string;
  outputDir: string;
  /** Set only when the owner of a website elsewhere has agreed in writing. */
  allowRemote?: boolean;
  /** Lets a model steer through a shop that has no written journey. */
  agent?: { decide: Decide; limits?: Partial<Limits> };
};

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
export async function runJourney(options: Options): Promise<Result> {
  const { url, goal, outputDir, allowRemote = false, agent } = options;
  const result: Result = { goal, status: 'error', steps: [] };
  await mkdir(join(outputDir, 'screenshots'), { recursive: true });
  let browser;
  let task = '';
  let cdp: CDPSession | undefined;
  let refused: () => string | undefined = () => undefined;

  try {
    if (!allowRemote && !isLocal(url)) throw new Error(refusal(url));
    browser = await chromium.launch();
    const page = await browser.newPage();
    const session = await page.context().newCDPSession(page);
    cdp = session;
    if (!allowRemote) refused = await stayLocal(session);

    const keyboard = createKeyboard(page, session, async (key, focused) => {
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
    });

    const response = await page.goto(url);
    if (!response?.ok()) throw new Error(`The page answered with status ${response?.status()}.`);

    if (agent) {
      result.ai = { calls: 0, costUsd: 0 };
      await runAgent({
        page,
        cdp: session,
        keyboard,
        goal,
        decide: agent.decide,
        limits: { ...DEFAULT_LIMITS, ...agent.limits },
        usage: result.ai,
        onTask: (name) => (task = name),
      });
    } else {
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
    }
    result.status = 'passed';
  } catch (error) {
    const address = refused();
    if (address) {
      // We stopped the page from loading, so whatever followed is not the shop's fault.
      result.error = refusal(address);
    } else if (error instanceof Blocked) {
      result.status = 'blocked';
      result.blockedAt = { task, reason: error.message };
      if (error.missed && cdp) {
        try {
          const cause =
            error.found ?? (await findCause(cdp, error.missed.name, error.missed.visited));
          if (cause) {
            const reason = 'A mouse can click it, but the keyboard cannot reach it.';
            result.blockedAt = { task, reason, ...cause };
          }
        } catch (failure) {
          // The verdict stands. Only the search for the cause failed.
          result.error = `Could not search for the cause: ${(failure as Error).message}`;
        }
      }
    } else {
      result.error = error instanceof Error ? error.message : String(error);
    }
  } finally {
    await browser?.close();
  }

  await writeFile(join(outputDir, 'result.json'), JSON.stringify(result, null, 2));
  return result;
}
