/** Planted faults, switched on one at a time with `?fault=<name>`. */
const FAULTS = ['delivery', 'unnamed-button', 'keyboard-trap'] as const;
export type Fault = (typeof FAULTS)[number];

export function activeFault(search: string): Fault | null {
  const value = new URLSearchParams(search).get('fault');
  return FAULTS.find((fault) => fault === value) ?? null;
}

/**
 * `?harmless=clickable-card` adds something that looks suspicious and is not a fault:
 * a clickable wrapper around a real radio button. The journey must still pass.
 */
export function hasClickableCard(search: string): boolean {
  return new URLSearchParams(search).get('harmless') === 'clickable-card';
}
