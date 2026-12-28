import type { CDPSession } from 'playwright';

export type Cause = {
  selector: string;
  html: string;
  /** `unnamed` is a guess until a retest shows that naming the button helps. */
  kind: 'mouse-only' | 'unnamed';
};

const MOUSE_EVENTS = ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup'];
const HTML_LIMIT = 500;

/**
 * Runs in the page. Returns the elements a user would see as showing exactly `name`.
 * Symbols are ignored, so "○ Standard delivery" matches "Standard delivery".
 * Disabled and unclickable elements are left out: a mouse cannot use them either.
 */
const SHOWING_NAME = `function (name) {
  const words = (text) =>
    text.toLowerCase().replace(/[^\\p{L}\\p{N}]+/gu, ' ').trim();
  return [...document.body.querySelectorAll('*')].filter(
    (element) =>
      element instanceof HTMLElement &&
      words(element.innerText) === words(name) &&
      element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
      getComputedStyle(element).pointerEvents !== 'none' &&
      !element.closest(':disabled, [aria-disabled="true"], [inert]'),
  );
}`;

/** Runs in the page. A short selector that matches this element and nothing else. */
const DESCRIBE = `function (limit) {
  const step = (element) => {
    if (element.id) return '#' + CSS.escape(element.id);
    const tag = element.localName;
    const same = [...element.parentElement.children].filter((c) => c.localName === tag);
    return same.length > 1 ? tag + ':nth-of-type(' + (same.indexOf(element) + 1) + ')' : tag;
  };
  const parts = [step(this)];
  let parent = this.parentElement;
  // Always name at least one parent, so the selector says where the element is.
  while (parent && parent !== document.documentElement) {
    if (parts.length > 1 && document.querySelectorAll(parts.join(' > ')).length === 1) break;
    parts.unshift(step(parent));
    parent = parent.parentElement;
  }
  const html = this.outerHTML;
  return {
    selector: parts.join(' > '),
    html: html.length > limit ? html.slice(0, limit) + '…' : html,
  };
}`;

/** True if `this` is, contains or sits inside any of the given elements. */
const OVERLAPS = `function (...others) {
  return others.some((other) => this.contains(other) || other.contains(this));
}`;

async function elementsShowing(cdp: CDPSession, name: string): Promise<string[]> {
  const { result } = await cdp.send('Runtime.evaluate', {
    expression: `(${SHOWING_NAME})(${JSON.stringify(name)})`,
  });
  const { result: properties } = await cdp.send('Runtime.getProperties', {
    objectId: result.objectId!,
    ownProperties: true,
  });
  return properties.flatMap((p) => (/^\d+$/.test(p.name) && p.value?.objectId ? [p.value.objectId] : []));
}

async function hasMouseListener(cdp: CDPSession, objectId: string) {
  const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId });
  return listeners.some((listener) => MOUSE_EVENTS.includes(listener.type));
}

async function isTrue(cdp: CDPSession, objectId: string, fn: string, args: string[]) {
  const { result } = await cdp.send('Runtime.callFunctionOn', {
    objectId,
    functionDeclaration: fn,
    arguments: args.map((id) => ({ objectId: id })),
    returnByValue: true,
  });
  return result.value === true;
}

/**
 * Finds the element that stopped a keyboard user: it shows the wanted name, a mouse can
 * use it, and Tab never reached it. Returns null unless exactly one element fits,
 * because an honest "not found" is better than blaming the wrong code.
 */
export async function findCause(
  cdp: CDPSession,
  name: string,
  visited: Iterable<number>,
): Promise<Cause | null> {
  const clickable: string[] = [];
  for (const element of await elementsShowing(cdp, name)) {
    if (await hasMouseListener(cdp, element)) clickable.push(element);
  }

  // A wrapper and its child can both listen. The innermost one is the control.
  const innermost: string[] = [];
  for (const element of clickable) {
    const wrapsAnother = await isTrue(
      cdp,
      element,
      `function (...others) { return others.some((o) => o !== this && this.contains(o)); }`,
      clickable,
    );
    if (!wrapsAnother) innermost.push(element);
  }
  const [suspect, ...others] = innermost;
  if (!suspect || others.length > 0) return null;

  const reached: string[] = [];
  for (const backendNodeId of visited) {
    const { object } = await cdp.send('DOM.resolveNode', { backendNodeId });
    reached.push(object.objectId!);
  }
  if (await isTrue(cdp, suspect, OVERLAPS, reached)) return null;

  return describeElement(cdp, suspect, 'mouse-only');
}

async function describeElement(
  cdp: CDPSession,
  objectId: string,
  kind: Cause['kind'],
): Promise<Cause> {
  const { result } = await cdp.send('Runtime.callFunctionOn', {
    objectId,
    functionDeclaration: DESCRIBE,
    arguments: [{ value: HTML_LIMIT }],
    returnByValue: true,
  });
  return { ...(result.value as { selector: string; html: string }), kind };
}

/** Finds a button that has no name, if there is exactly one among these elements. */
export async function findUnnamedButton(
  cdp: CDPSession,
  candidates: Iterable<number>,
): Promise<Cause | null> {
  const unnamed: number[] = [];
  for (const backendNodeId of candidates) {
    const { nodes } = await cdp.send('Accessibility.getPartialAXTree', {
      backendNodeId,
      fetchRelatives: false,
    });
    const entry = nodes[0];
    if (entry?.role?.value === 'button' && !entry.name?.value) unnamed.push(backendNodeId);
  }
  const [only, ...others] = unnamed;
  if (only === undefined || others.length > 0) return null;
  const { object } = await cdp.send('DOM.resolveNode', { backendNodeId: only });
  return describeElement(cdp, object.objectId!, 'unnamed');
}
