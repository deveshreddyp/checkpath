import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, errors, type CDPSession, type Page } from 'playwright';
import type { Decide } from '../agent/decision.ts';
import { DEFAULT_LIMITS, runAgent, Unproven, type Limits } from '../agent/runAgent.ts';
import { createKeyboard } from '../browser/keyboard.ts';
import { isLocal, refusal, stayLocal } from '../browser/safety.ts';
import { settle } from '../browser/settle.ts';
import { findCause, findUnnamedButton, type Cause } from '../detect/findCause.ts';
import { applyPatch, suggestFix, type Patch } from '../fix/patch.ts';
import { renderReport } from '../report/html.ts';
import { Blocked, type Missed } from './actions.ts';
import { finalPage, tasks } from './buyOneCup.ts';
import { reachedPayment } from './payment.ts';
import { perform, roleOf } from './perform.ts';
import type { Action, Keyboard, Result } from './types.ts';

export type Options = {
  url: string;
  goal: string;
  outputDir: string;
  /** Set only when the owner of a website elsewhere has agreed in writing. */
  allowRemote?: boolean;
  /** Lets a model steer through a shop that has no written journey. */
  agent?: { decide: Decide; limits?: Partial<Limits> };
  /** Actions saved from an earlier run, to be repeated without a model. */
  replay?: Action[];
};

type Finding = {
  patch: Patch;
  before: string;
  after: string;
  cause: Cause;
  /** True when only a successful retest makes the shop `blocked`. */
  needsProof: boolean;
};

const REASON = {
  'mouse-only': 'A mouse can click it, but the keyboard cannot reach it.',
  unnamed: 'This button has no name, so a screen reader user cannot tell what it does.',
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

async function runScript(
  page: Page,
  url: string,
  keyboard: Keyboard,
  onTask: (task: string) => void,
  onDone: (action: Action) => void,
) {
  for (const [index, current] of tasks.entries()) {
    // Checked before the task moves on, so a missing page is blamed on the one before.
    if (!(await showsPage(page, current.page))) {
      // If the very first page is wrong, this is not the shop the script was written for.
      if (index === 0) throw new Error(`No "${current.page}" heading at ${url}.`);
      throw new Blocked(`The "${current.page}" page did not appear.`);
    }
    onTask(current.name);
    for (const step of current.actions) {
      const action = { ...step, task: current.name } as Action;
      await perform(keyboard, action);
      onDone(action);
    }
  }
  if (!(await showsPage(page, finalPage))) {
    throw new Blocked(`The "${finalPage}" page did not appear.`);
  }
}

async function runSaved(
  page: Page,
  cdp: CDPSession,
  keyboard: Keyboard,
  actions: Action[],
  onTask: (task: string) => void,
  onDone: (action: Action) => void,
) {
  for (const action of actions) {
    const before = await settle(page, cdp);
    const address = page.url();
    onTask(action.task);
    try {
      await perform(keyboard, action);
    } catch (error) {
      if (!(error instanceof Blocked) || !error.missed) throw error;
      const role = roleOf(action);
      const there = (nodes: typeof before) =>
        nodes.some((n) => n.role === role && n.name === action.name);
      const now = await settle(page, cdp);
      if (page.url() !== address || (there(before) && !there(now))) {
        throw new Error(`The page changed while looking for "${action.name}".`);
      }
      const exists = there(now);
      const cause = await explain(cdp, error.missed);
      // With no control and no cause, the shop has probably changed since the run.
      if (!exists && !cause) {
        throw new Error(`The saved action "${action.name}" no longer fits this page.`);
      }
      if (cause) error.found = cause;
      throw error;
    }
    onDone(action);
  }
  if (!(await reachedPayment(page, keyboard, await settle(page, cdp)))) {
    throw new Blocked(`The "${finalPage}" page did not appear.`);
  }
}

/** Why a control could not be reached, as far as it can be told. */
async function explain(cdp: CDPSession, missed: Missed): Promise<Cause | null> {
  const cause = await findCause(cdp, missed.name, missed.visited);
  if (cause || missed.role !== 'button') return cause;
  return findUnnamedButton(cdp, missed.visited);
}

/** One run through the shop in a fresh browser, optionally with a fix applied. */
async function attempt(options: Options, patch?: Patch) {
  const { url, goal, outputDir, allowRemote = false, agent, replay } = options;
  const result: Result = { goal, status: 'error', steps: [], actions: [] };
  let finding: Finding | undefined;
  await mkdir(join(outputDir, 'screenshots'), { recursive: true });
  let browser;
  let task = '';
  let cdp: CDPSession | undefined;
  let refused: () => string | undefined = () => undefined;

  /** Turns a cause into a report entry and, where there is a rule, a fix to try. */
  const record = async (
    cause: Cause,
    wanted: { role: string; name: string },
    needsProof = false,
  ) => {
    const fix = await suggestFix(cdp!, cause, wanted);
    if (fix) finding = { ...fix, cause, needsProof };
  };

  try {
    if (!allowRemote && !isLocal(url)) throw new Error(refusal(url));
    browser = await chromium.launch();
    const page = await browser.newPage();
    if (patch) await applyPatch(page, patch);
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
    const onTask = (name: string) => (task = name);
    const onDone = (action: Action) => result.actions.push(action);

    const response = await page.goto(url);
    if (!response?.ok()) throw new Error(`The page answered with status ${response?.status()}.`);

    if (replay) {
      await runSaved(page, session, keyboard, replay, onTask, onDone);
    } else if (agent) {
      result.ai = { calls: 0, costUsd: 0 };
      await runAgent({
        page,
        cdp: session,
        keyboard,
        goal,
        decide: agent.decide,
        limits: { ...DEFAULT_LIMITS, ...agent.limits },
        usage: result.ai,
        onTask,
        onDone,
        tryUnnamed: !allowRemote && !patch,
      });
    } else {
      await runScript(page, url, keyboard, onTask, onDone);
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
          const cause = error.found ?? (await explain(cdp, error.missed));
          if (cause) {
            // An unnamed button is only a guess, so it is not reported before the retest.
            if (cause.kind === 'mouse-only') {
              const { selector, html } = cause;
              result.blockedAt = { task, reason: REASON[cause.kind], selector, html };
            }
            await record(cause, error.missed);
          }
        } catch (failure) {
          // The verdict stands. Only the search for the cause failed.
          result.error = `Could not search for the cause: ${(failure as Error).message}`;
        }
      }
    } else {
      result.error = error instanceof Error ? error.message : String(error);
      if (error instanceof Unproven && cdp) {
        task = error.task;
        await record(error.cause, { role: 'button', name: 'Continue' }, true);
      }
    }
  } finally {
    await browser?.close();
  }

  return { result, finding, task };
}

/** Adds the outcome of the retest to the first run's result. */
function judge(result: Result, finding: Finding, task: string, retest: Result) {
  const { cause, before, after, needsProof } = finding;
  const movedOn = retest.status === 'blocked' && retest.blockedAt?.task !== task;
  const worked = retest.status === 'passed' || (!needsProof && movedOn);
  // A guess that did not work is dropped. A proven barrier is kept, with a failed fix.
  if (cause.kind === 'unnamed' && !worked) return;

  if (cause.kind === 'unnamed') {
    result.status = 'blocked';
    delete result.error;
    const { selector, html } = cause;
    result.blockedAt = { task, reason: REASON.unnamed, selector, html };
  }
  const detail = [
    // With a model, the real name is unknown, so the retest has to use a stand-in.
    needsProof && '"Continue" is a stand-in for the test. Use a name that says what the button does.',
    movedOn && `The journey is then blocked later, at "${retest.blockedAt!.task}".`,
    !worked && !movedOn && (retest.blockedAt?.reason ?? retest.error),
  ]
    .filter(Boolean)
    .join(' ');
  result.suggestedFix = {
    before,
    after,
    retest: worked ? 'passed' : 'failed',
    ...(detail && { detail }),
  };
}

/**
 * Runs the journey. If it is blocked and there is a rule for the cause, runs it again with
 * the fix applied. Writes `result.json`, `report.html` and a screenshot per key press.
 */
export async function runJourney(options: Options): Promise<Result> {
  const { result, finding, task } = await attempt(options);

  if (finding) {
    const outputDir = join(options.outputDir, 'retest');
    const { result: retest } = await attempt({ ...options, outputDir }, finding.patch);
    if (result.ai && retest.ai) {
      result.ai.calls += retest.ai.calls;
      result.ai.costUsd += retest.ai.costUsd;
    }
    judge(result, finding, task, retest);
  }

  await writeFile(join(options.outputDir, 'result.json'), JSON.stringify(result, null, 2));
  await writeFile(join(options.outputDir, 'report.html'), renderReport(result, options.url));
  return result;
}
