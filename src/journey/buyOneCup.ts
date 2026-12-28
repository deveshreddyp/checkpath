import type { Action } from './types.ts';

/** An action without its task name, which the runner adds. */
type Step = Action extends infer A ? (A extends Action ? Omit<A, 'task'> : never) : never;

export type Task = {
  name: string;
  /** Heading that must be on screen before the task starts. */
  page: string;
  actions: Step[];
};

const press = (name: string) => ({ kind: 'activate', role: 'button', name }) as const;

/** The hand-written journey through the demo shop. */
export const tasks: Task[] = [
  { name: 'Add to cart', page: 'Blue ceramic cup', actions: [press('Add to cart'), press('View cart')] },
  { name: 'Cart', page: 'Your cart', actions: [press('Checkout')] },
  { name: 'Email', page: 'Checkout', actions: [{ kind: 'fill', name: 'Email', value: 'email' } as const] },
  {
    name: 'Delivery method',
    page: 'Checkout',
    actions: [{ kind: 'choose', name: 'Standard delivery' } as const],
  },
  { name: 'Continue to payment', page: 'Checkout', actions: [press('Continue to payment')] },
];

/** Reaching this page is success. The journey does nothing on it, so no order is placed. */
export const finalPage = 'Payment';
