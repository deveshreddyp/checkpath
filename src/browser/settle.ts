import type { CDPSession, Page } from 'playwright';
import { readPage, type Node } from './snapshot.ts';

const PAUSE = 500;
const LIMIT = 10_000;

const fingerprint = (url: string, nodes: Node[]) =>
  url + nodes.map((n) => `${n.role}:${n.name}:${n.value ?? ''}`).join('|');

/**
 * Real shops keep changing after they load: redirects, pop-ups, prices arriving late.
 * Waits until the page reads the same three times running, or gives up waiting.
 */
export async function settle(page: Page, cdp: CDPSession): Promise<Node[]> {
  await page.waitForLoadState('load');
  // A shop that never stops talking to its server is still usable, so this may time out.
  await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});

  const started = Date.now();
  let nodes = await readPage(cdp);
  let previous = fingerprint(page.url(), nodes);
  let same = 0;
  while (same < 2 && Date.now() - started < LIMIT) {
    await page.waitForTimeout(PAUSE);
    nodes = await readPage(cdp);
    const current = fingerprint(page.url(), nodes);
    same = current === previous ? same + 1 : 0;
    previous = current;
  }
  return nodes;
}

/**
 * A loading screen can sit still long enough to look finished. Waits a while for the page
 * to become something else, and says whether it did.
 */
export async function changes(page: Page, cdp: CDPSession, from: Node[], limit = LIMIT) {
  const before = fingerprint(page.url(), from);
  const address = page.url();
  const started = Date.now();
  while (Date.now() - started < limit) {
    await page.waitForTimeout(PAUSE);
    if (page.url() !== address || fingerprint(address, await readPage(cdp)) !== before) return true;
  }
  return false;
}
