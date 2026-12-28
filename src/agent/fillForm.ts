import type { Node } from '../browser/snapshot.ts';
import { TEST_DATA, type TestValue } from '../journey/testData.ts';
import type { Decision } from './decision.ts';

/*
 * Filling a known field needs no judgement, and small models miss fields on long forms.
 * So code proposes these, and they are carried out like any choice the model makes:
 * by keyboard, under the same rules about what may be blamed on the shop.
 */

const FIELDS: [RegExp, TestValue][] = [
  [/e-?mail/i, 'email'],
  [/first name|given name/i, 'first name'],
  [/last name|family name|surname/i, 'last name'],
  [/^(full )?name\b/i, 'full name'],
  [/^(street |shipping )?address( line 1)?\b/i, 'address'],
  [/^(town|city)\b|town ?\/ ?city/i, 'city'],
  [/\b(zip|postal ?code|post ?code)\b/i, 'postcode'],
  [/phone/i, 'phone'],
];
const LISTS: [RegExp, TestValue][] = [
  [/country/i, 'country'],
  [/\b(state|province)\b/i, 'state'],
];
const CONSENT = /\b(i agree|i accept|terms|consent)\b/i;
const MARKETING = /newsletter|marketing|offers|news\b|subscribe/i;
const CHECKOUT = /checkout|delivery|shipping|contact|billing|address/i;

/** Only on a checkout, so that a newsletter box in a shop's footer is left alone. */
function isCheckout(url: string, nodes: Node[]) {
  return (
    CHECKOUT.test(new URL(url).pathname) ||
    nodes.some((n) => n.role === 'heading' && CHECKOUT.test(n.name))
  );
}

function proposal({ role, name, value, checked }: Node): Omit<Decision, 'task'> | null {
  if (/optional/i.test(name)) return null;
  if (role === 'textbox' && !value) {
    const known = FIELDS.find(([pattern]) => pattern.test(name))?.[1];
    return known ? { action: 'fill', role, name, value: known } : null;
  }
  if (role === 'combobox') {
    const known = LISTS.find(([pattern]) => pattern.test(name))?.[1];
    return known && value !== TEST_DATA[known]
      ? { action: 'select', role, name, value: known }
      : null;
  }
  if (role === 'checkbox' && !checked && CONSENT.test(name) && !MARKETING.test(name)) {
    return { action: 'check', role, name, value: 'none' };
  }
  return null;
}

/** The next field to fill, if any. Each is tried only once on a page. */
export function nextField(url: string, nodes: Node[], tried: Set<string>): Decision | null {
  if (!isCheckout(url, nodes)) return null;
  for (const node of nodes) {
    const found = !node.disabled && node.name ? proposal(node) : null;
    const key = `${url} ${node.role} ${node.name}`;
    if (found && !tried.has(key)) {
      tried.add(key);
      return { ...found, task: 'Fill in your details' };
    }
  }
  return null;
}
