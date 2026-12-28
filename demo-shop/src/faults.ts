/** Planted faults, switched on one at a time with `?fault=<name>`. */
export const FAULTS = [
  'delivery',
  'unnamed-button',
  'keyboard-trap',
  'add-to-cart-div',
  'checkout-span',
  'continue-unfocusable',
  'unlabelled-email',
  'unlabelled-radios',
  'hidden-button',
  'terms-div',
] as const;
export type Fault = (typeof FAULTS)[number];

export function activeFault(search: string): Fault | null {
  const value = new URLSearchParams(search).get('fault');
  return FAULTS.find((fault) => fault === value) ?? null;
}

/**
 * Things that look suspicious and are not faults, switched on with `?harmless=<name>`.
 * The journey must still pass.
 */
export const HARMLESS = ['clickable-card', 'named-icon', 'extra-links', 'optional-box'] as const;
export type Harmless = (typeof HARMLESS)[number];

export function activeHarmless(search: string): Harmless | null {
  const value = new URLSearchParams(search).get('harmless');
  return HARMLESS.find((name) => name === value) ?? null;
}
