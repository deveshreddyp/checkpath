import type { CDPSession } from 'playwright';
import type { Focused } from '../journey/types.ts';

const STATES = ['checked', 'disabled', 'expanded', 'pressed', 'required', 'invalid'];

/** Reads the focused element's entry in Chromium's accessibility tree. */
export async function readFocused(cdp: CDPSession): Promise<Focused | null> {
  const { result } = await cdp.send('Runtime.evaluate', {
    expression: 'document.activeElement === document.body ? null : document.activeElement',
  });
  if (!result.objectId) return null;

  const { node } = await cdp.send('DOM.describeNode', { objectId: result.objectId });
  const { nodes } = await cdp.send('Accessibility.getPartialAXTree', {
    objectId: result.objectId,
    fetchRelatives: false,
  });
  await cdp.send('Runtime.releaseObject', { objectId: result.objectId });

  const entry = nodes[0];
  const state = (entry?.properties ?? [])
    .filter((p) => STATES.includes(p.name) && String(p.value.value) !== 'false')
    .map((p) => (String(p.value.value) === 'true' ? p.name : `${p.name}: ${p.value.value}`))
    .join(', ');

  return {
    id: node.backendNodeId,
    role: String(entry?.role?.value ?? ''),
    name: String(entry?.name?.value ?? ''),
    ...(state && { state }),
  };
}
