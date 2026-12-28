import { readFile } from 'node:fs/promises';
import { TEST_DATA } from './testData.ts';
import type { Action } from './types.ts';

function isAction(value: unknown): value is Action {
  const a = value as Record<string, unknown>;
  if (typeof a?.task !== 'string' || typeof a.name !== 'string') return false;
  if (a.kind === 'activate') return a.role === 'button' || a.role === 'link';
  if (a.kind === 'fill' || a.kind === 'select') return typeof a.value === 'string' && Object.hasOwn(TEST_DATA, a.value);
  return a.kind === 'choose' || a.kind === 'check';
}

/** Reads the actions of a passed run. The file may have been edited, so it is checked. */
export async function readActions(path: string): Promise<Action[]> {
  const saved = JSON.parse(await readFile(path, 'utf8')) as Record<string, unknown>;
  if (saved.status !== 'passed') {
    throw new Error('Only a passed run can be replayed, because only it holds every action.');
  }
  const { actions } = saved;
  if (!Array.isArray(actions) || actions.length === 0 || !actions.every(isAction)) {
    throw new Error(`${path} holds no valid saved actions.`);
  }
  return actions;
}
