import type { CDPSession } from 'playwright';
import type { Focused } from '../journey/types.ts';

const STATES = ['checked', 'disabled', 'expanded', 'pressed', 'required', 'invalid'];

async function readElement(cdp: CDPSession, objectId: string): Promise<Focused> {
  const { node } = await cdp.send('DOM.describeNode', { objectId });
  const { nodes } = await cdp.send('Accessibility.getPartialAXTree', {
    objectId,
    fetchRelatives: false,
  });

  // Chromium still names a hidden element once it has focus. A screen reader may not.
  const hidden = await cdp.send('Runtime.callFunctionOn', {
    objectId,
    functionDeclaration: `function () { return !!this.closest('[aria-hidden="true"]'); }`,
    returnByValue: true,
  });
  const entry = hidden.result.value ? undefined : nodes[0];
  const state = (entry?.properties ?? [])
    .filter((p) => STATES.includes(p.name) && String(p.value.value) !== 'false')
    .map((p) => (String(p.value.value) === 'true' ? p.name : `${p.name}: ${p.value.value}`))
    .join(', ');

  return {
    id: node.backendNodeId,
    role: String(entry?.role?.value ?? ''),
    name: String(entry?.name?.value ?? ''),
    ...(state && { state }),
    ...(entry?.role?.value === 'combobox' && { value: String(entry.value?.value ?? '') }),
  };
}

/** Reads the focused element's entry in Chromium's accessibility tree. */
export async function readFocused(cdp: CDPSession): Promise<Focused | null> {
  const { result } = await cdp.send('Runtime.evaluate', {
    expression: 'document.activeElement === document.body ? null : document.activeElement',
  });
  return result.objectId ? readElement(cdp, result.objectId) : null;
}

/** Runs in the page. The radio buttons that share a group with the focused one. */
const GROUP = `(() => {
  const focused = document.activeElement;
  if (focused instanceof HTMLInputElement && focused.type === 'radio') {
    if (!focused.name) return [focused];
    return [...focused.getRootNode().querySelectorAll('input[type="radio"]')].filter(
      (radio) => radio.name === focused.name && radio.form === focused.form,
    );
  }
  const group = focused?.closest('[role="radiogroup"]');
  return group ? [...group.querySelectorAll('[role="radio"]')] : null;
})()`;

/**
 * Reads the choices in the focused radio's group without pressing anything, so a group
 * can be ruled out before an arrow key changes its selection. Null if it cannot tell.
 */
export async function readRadioGroup(cdp: CDPSession): Promise<Focused[] | null> {
  const { result } = await cdp.send('Runtime.evaluate', { expression: GROUP });
  if (!result.objectId) return null;
  const { result: properties } = await cdp.send('Runtime.getProperties', {
    objectId: result.objectId,
    ownProperties: true,
  });
  const choices: Focused[] = [];
  for (const property of properties) {
    if (/^\d+$/.test(property.name) && property.value?.objectId) {
      choices.push(await readElement(cdp, property.value.objectId));
    }
  }
  return choices;
}
