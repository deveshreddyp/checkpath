/** Planted faults, switched on one at a time with `?fault=<name>`. */
export type Fault = 'delivery';

export function activeFault(search: string): Fault | null {
  const value = new URLSearchParams(search).get('fault');
  return value === 'delivery' ? value : null;
}
