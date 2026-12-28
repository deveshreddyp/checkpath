import { chromium, type Browser, type CDPSession, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findCause } from '../src/detect/findCause.ts';

let browser: Browser;
let page: Page;
let cdp: CDPSession;

beforeAll(async () => {
  browser = await chromium.launch();
  page = await browser.newPage();
  cdp = await page.context().newCDPSession(page);
});

afterAll(() => browser?.close());

/** `reached` is a selector for the elements Tab is pretended to have visited. */
async function search(html: string, reached?: string) {
  await page.setContent(html);
  const visited: number[] = [];
  if (reached) {
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: `document.querySelector(${JSON.stringify(reached)})`,
    });
    const { node } = await cdp.send('DOM.describeNode', { objectId: result.objectId! });
    visited.push(node.backendNodeId);
  }
  return findCause(cdp, 'Pay now', visited);
}

const clickable = (text = 'Pay now', attributes = '') =>
  `<div onclick="void 0" ${attributes}>${text}</div>`;

describe('findCause', () => {
  it('names the clickable element, not the containers around it', async () => {
    const cause = await search(`<main><section>${clickable('○ Pay now')}</section></main>`);
    expect(cause).toEqual({
      selector: 'section > div',
      html: '<div onclick="void 0">○ Pay now</div>',
      kind: 'mouse-only',
    });
  });

  it('blames the clickable wrapper when the text sits in a child', async () => {
    const cause = await search(`<main>${clickable('<span>Pay now</span>')}</main>`);
    expect(cause?.selector).toBe('main > div');
  });

  it('blames the inner element when a wrapper listens too', async () => {
    const cause = await search(`<main>${clickable(clickable('Pay now', 'id="inner"'))}</main>`);
    expect(cause?.html).toContain('id="inner"');
    expect(cause?.html.match(/<div/g)).toHaveLength(1);
  });

  it('gives a selector that matches only that element', async () => {
    const list = `<ul><li>${clickable('Other')}</li><li>${clickable()}</li></ul>`;
    const cause = await search(list + list.replace('Pay now', 'Else'));
    expect(await page.locator(cause!.selector).count()).toBe(1);
    expect(await page.locator(cause!.selector).innerText()).toBe('Pay now');
  });

  it.each([
    ['nothing shows the name', clickable('Pay later')],
    ['the element does not listen for the mouse', '<div>Pay now</div>'],
    ['two elements are equally suspect', clickable() + clickable()],
    ['the element is hidden', clickable('Pay now', 'style="visibility: hidden"')],
    ['the element is disabled', clickable('Pay now', 'aria-disabled="true"')],
  ])('finds no cause when %s', async (_, html) => {
    expect(await search(html)).toBeNull();
  });

  it('does not blame an element inside a control Tab reached', async () => {
    expect(await search(`<button>${clickable()}</button>`, 'button')).toBeNull();
  });
});
