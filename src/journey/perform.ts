import { activate, chooseRadio, fillIn, selectOption, tickCheckbox } from './actions.ts';
import { TEST_DATA } from './testData.ts';
import type { Action, Keyboard } from './types.ts';

/** Controls that spend money. They are refused whoever asks: a model or a saved file. */
export const ORDERS =
  /\b(place|submit|confirm|complete|finish)\b.*\b(order|purchase)\b|\bpay\b|\bbuy now\b|\border now\b/i;

export const roleOf = (action: Action) =>
  action.kind === 'activate'
    ? action.role
    : ({ choose: 'radio', check: 'checkbox', fill: 'textbox', select: 'combobox' } as const)[
        action.kind
      ];

/** The single place where an action becomes key presses. */
export async function perform(keyboard: Keyboard, action: Action) {
  if (ORDERS.test(action.name)) throw new Error(`Refused to press "${action.name}".`);
  if (action.kind === 'activate') await activate(keyboard, action.role, action.name);
  else if (action.kind === 'choose') await chooseRadio(keyboard, action.name);
  else if (action.kind === 'check') await tickCheckbox(keyboard, action.name);
  else if (action.kind === 'select') {
    await selectOption(keyboard, action.name, TEST_DATA[action.value]);
  } else await fillIn(keyboard, action.name, TEST_DATA[action.value]);
}
