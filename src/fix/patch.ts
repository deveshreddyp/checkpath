import type { CDPSession, Page } from 'playwright';
import type { Cause } from '../detect/findCause.ts';

export type Patch = {
  /** `radio`, `checkbox` and `button` add a real control. `label` names an unnamed button. */
  kind: 'radio' | 'checkbox' | 'button' | 'label';
  selector: string;
  /** The element's text before the change, so only that element is changed. */
  text: string;
  name: string;
};

/**
 * Runs in the page, so it must not use anything from outside itself. The same function
 * writes the suggested code and applies it, so what is shown is what was tested.
 * A control added inside the element passes its clicks up to the shop's own handler.
 */
function change(element: Element, { kind, name }: Pick<Patch, 'kind' | 'name'>) {
  if (kind === 'label') {
    element.setAttribute('aria-label', name);
    return;
  }
  const create = (tag: string) => element.ownerDocument.createElement(tag);
  if (kind === 'button') {
    const button = create('button');
    button.setAttribute('type', 'button');
    button.append(name);
    element.replaceChildren(button);
    return;
  }
  const input = create('input');
  input.setAttribute('type', kind);
  input.setAttribute('name', 'choice');
  const label = create('label');
  label.append(input, ' ' + name);
  element.replaceChildren(label);
}

/** Elements that have no job of their own, so a control can safely go inside. */
const PLAIN = ['div', 'span', 'li', 'p'];

/** Returns the change for this cause, or null if there is no rule for it. */
export async function suggestFix(
  cdp: CDPSession,
  cause: Cause,
  wanted: { role: string; name: string },
) {
  const { result: found } = await cdp.send('Runtime.evaluate', {
    expression: `document.querySelector(${JSON.stringify(cause.selector)})`,
  });
  if (!found.objectId) return null;

  const { result } = await cdp.send('Runtime.callFunctionOn', {
    objectId: found.objectId,
    functionDeclaration: `function () {
      return { tag: this.localName, text: this.textContent, html: this.outerHTML };
    }`,
    returnByValue: true,
  });
  const element = result.value as { tag: string; text: string; html: string };

  let kind: Patch['kind'];
  if (cause.kind === 'unnamed') kind = 'label';
  else if (!PLAIN.includes(element.tag)) return null;
  else if (wanted.role === 'radio' || wanted.role === 'checkbox' || wanted.role === 'button') {
    kind = wanted.role;
  } else return null;

  const patch: Patch = { kind, selector: cause.selector, text: element.text, name: wanted.name };
  const { result: after } = await cdp.send('Runtime.callFunctionOn', {
    objectId: found.objectId,
    functionDeclaration: `function (patch) {
      const copy = this.cloneNode(true);
      (${change.toString()})(copy, patch);
      return copy.outerHTML;
    }`,
    arguments: [{ value: patch }],
    returnByValue: true,
  });
  return { patch, before: element.html, after: after.value as string };
}

/** Applies the change whenever the element appears, for the rest of this browser page. */
export async function applyPatch(page: Page, patch: Patch) {
  await page.addInitScript({
    content: `(() => {
      const change = ${change.toString()};
      const patch = ${JSON.stringify(patch)};
      const apply = () => {
        for (const element of document.querySelectorAll(patch.selector)) {
          if (element.dataset.checkpathFixed || element.textContent !== patch.text) continue;
          element.dataset.checkpathFixed = 'true';
          change(element, patch);
        }
      };
      new MutationObserver(apply).observe(document, { childList: true, subtree: true });
    })()`,
  });
}
