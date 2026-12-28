import { expect, it } from 'vitest';
import { nextField } from '../src/agent/fillForm.ts';
import type { Node } from '../src/browser/snapshot.ts';

const node = (role: string, name: string, more: Partial<Node> = {}): Node => ({
  role,
  name,
  disabled: false,
  ...more,
});

function all(url: string, nodes: Node[]) {
  const tried = new Set<string>();
  const found = [];
  for (let next; (next = nextField(url, nodes, tried)); ) {
    found.push(`${next.action} ${next.name} = ${next.value}`);
  }
  return found;
}

it('fills the fields it knows, once each, and leaves the rest to the model', () => {
  const nodes = [
    node('textbox', 'Email address'),
    node('combobox', 'Country', { value: 'United States' }),
    node('textbox', 'First name', { value: 'Test' }),
    node('textbox', 'Last name'),
    node('textbox', 'Address'),
    node('textbox', 'Apartment, suite, etc. (optional)'),
    node('combobox', 'State / Province', { value: 'Alabama' }),
    node('textbox', 'ZIP / Postal code'),
    node('textbox', 'Gift card or discount code'),
    node('radio', 'Standard delivery'),
    node('checkbox', 'Send me offers and accept our newsletter'),
    node('checkbox', 'I agree to the Terms of Service'),
  ];
  expect(all('http://localhost/checkout/1', nodes)).toEqual([
    'fill Email address = email',
    'fill Last name = last name',
    'fill Address = address',
    'select State / Province = state',
    'fill ZIP / Postal code = postcode',
    'check I agree to the Terms of Service = none',
  ]);
});

it('leaves a page that is not a checkout alone', () => {
  expect(all('http://localhost/products', [node('textbox', 'Email')])).toEqual([]);
});
