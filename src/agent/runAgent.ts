import type { CDPSession, Page } from 'playwright';
import { readPage, type Node } from '../browser/snapshot.ts';
import { findCause } from '../detect/findCause.ts';
import { activate, Blocked, chooseRadio, fillIn, tickCheckbox } from '../journey/actions.ts';
import type { Keyboard } from '../journey/types.ts';
import { TEST_DATA, type Decide, type Decision } from './decision.ts';

export type Limits = { maxActions: number; maxCostUsd: number };
export const DEFAULT_LIMITS: Limits = { maxActions: 30, maxCostUsd: 0.1 };
export type Usage = { calls: number; costUsd: number };

const PAGE_LIMIT = 20_000;

/** Controls that spend money. They are refused whatever the model says. */
const ORDERS =
  /\b(place|submit|confirm|complete|finish)\b.*\b(order|purchase)\b|\bpay\b|\bbuy now\b|\border now\b/i;

/**
 * Code, not the model, decides that payment has been reached. It is deliberately strict:
 * missing a payment page gives an error, but a wrong match would pass a broken shop.
 */
export function isPaymentPage(url: string, nodes: Node[]): boolean {
  return (
    new URL(url).pathname.split('/').includes('payment') ||
    nodes.some(
      (n) =>
        n.role === 'heading' && n.level === 1 && /^payment( method| details)?$/i.test(n.name),
    )
  );
}

export function describe(nodes: Node[]): string {
  return nodes
    .filter((n) => n.name || n.role !== 'StaticText')
    .map((n) =>
      [
        `${n.role} ${JSON.stringify(n.name)}`,
        n.value !== undefined && `contains ${JSON.stringify(n.value)}`,
        n.checked && '(selected)',
        n.disabled && '(disabled)',
      ]
        .filter(Boolean)
        .join(' '),
    )
    .join('\n')
    .slice(0, PAGE_LIMIT);
}

async function perform(keyboard: Keyboard, { action, role, name, value }: Decision) {
  if (action === 'activate' && (role === 'button' || role === 'link')) {
    await activate(keyboard, role, name);
  } else if (action === 'choose' && role === 'radio') {
    await chooseRadio(keyboard, name);
  } else if (action === 'check' && role === 'checkbox') {
    await tickCheckbox(keyboard, name);
  } else if (action === 'fill' && role === 'textbox' && value !== 'none') {
    await fillIn(keyboard, name, TEST_DATA[value]);
  } else {
    return false;
  }
  return true;
}

type Session = {
  page: Page;
  cdp: CDPSession;
  keyboard: Keyboard;
  goal: string;
  decide: Decide;
  limits: Limits;
  usage: Usage;
  onTask: (task: string) => void;
};

async function settle(page: Page) {
  await page.waitForLoadState('load');
  await page.waitForTimeout(300);
}

/**
 * Lets the model steer until code sees the payment page. Returns normally on success,
 * throws Blocked only for a proven barrier, and any other error if the model got lost.
 */
export async function runAgent(session: Session): Promise<void> {
  const { page, cdp, keyboard, goal, decide, limits, usage, onTask } = session;
  const history: string[] = [];

  for (;;) {
    await settle(page);
    const nodes = await readPage(cdp);
    if (isPaymentPage(page.url(), nodes)) return;

    if (usage.calls >= limits.maxActions) {
      throw new Error(`Stopped after ${usage.calls} actions without reaching payment.`);
    }
    if (usage.costUsd >= limits.maxCostUsd) {
      throw new Error(`Stopped at the spending limit of $${limits.maxCostUsd}.`);
    }
    const { decision, costUsd } = await decide({ goal, page: describe(nodes), history });
    usage.calls += 1;
    usage.costUsd += costUsd;
    onTask(decision.task);

    const { action, role, name } = decision;
    const request = `${action} ${role} ${JSON.stringify(name)}`;
    const reject = (why: string) => history.push(`${request}: not done, ${why}`);

    if (action === 'give_up') throw new Error('The model could not find a way to continue.');
    if (ORDERS.test(name)) {
      reject('ordering and paying are forbidden');
      continue;
    }
    const controls = nodes.filter((n) => n.name === name && n.role !== 'StaticText');
    const control = controls.find((n) => n.role === role);
    if (control?.disabled) {
      reject('it is disabled');
      continue;
    }
    if (!control && controls.some((n) => ['button', 'link', 'radio', 'checkbox', 'textbox'].includes(n.role))) {
      reject(`it is a ${controls[0]!.role}, not a ${role}`);
      continue;
    }

    try {
      history.push((await perform(keyboard, decision)) ? `${request}: done` : `${request}: not a valid action`);
    } catch (error) {
      if (!(error instanceof Blocked) || !error.missed) throw error;
      const cause = await findCause(cdp, name, error.missed.visited);
      // Proof needed: a real control Tab cannot reach, or something only a mouse can use.
      // Without either, the model probably asked for something that is not a control.
      if (cause) error.found = cause;
      if (cause || control) throw error;
      reject('the keyboard found no such control');
    }
  }
}
