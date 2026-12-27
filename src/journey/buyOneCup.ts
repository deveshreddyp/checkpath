import { activate, chooseRadio, fillIn } from './actions.ts';
import type { Keyboard } from './types.ts';

export type Task = {
  name: string;
  /** Heading that must be on screen before the task starts. */
  page: string;
  perform: (keyboard: Keyboard) => Promise<void>;
};

/** The hand-written journey through the demo shop. */
export const tasks: Task[] = [
  {
    name: 'Add to cart',
    page: 'Blue ceramic cup',
    perform: async (keyboard) => {
      await activate(keyboard, 'button', 'Add to cart');
      await activate(keyboard, 'button', 'View cart');
    },
  },
  {
    name: 'Cart',
    page: 'Your cart',
    perform: (keyboard) => activate(keyboard, 'button', 'Checkout'),
  },
  {
    name: 'Email',
    page: 'Checkout',
    perform: (keyboard) => fillIn(keyboard, 'Email', 'test@example.com'),
  },
  {
    name: 'Delivery method',
    page: 'Checkout',
    perform: (keyboard) => chooseRadio(keyboard, 'Standard delivery'),
  },
  {
    name: 'Continue to payment',
    page: 'Checkout',
    perform: (keyboard) => activate(keyboard, 'button', 'Continue to payment'),
  },
];

/** Reaching this page is success. The journey does nothing on it, so no order is placed. */
export const finalPage = 'Payment';
