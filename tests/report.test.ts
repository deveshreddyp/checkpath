import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { describe, expect, it } from 'vitest';
import { perform } from '../src/journey/perform.ts';
import { readActions } from '../src/journey/saved.ts';
import type { Result } from '../src/journey/types.ts';
import { renderReport } from '../src/report/html.ts';

const hostile = '<img src=x onerror="alert(1)">';
const result: Result = {
  goal: 'Buy one cup',
  status: 'blocked',
  actions: [],
  steps: [{ task: hostile, key: 'Tab', role: 'button', name: hostile, screenshot: 'a.png' }],
  blockedAt: { task: hostile, reason: hostile, selector: hostile, html: hostile },
  suggestedFix: { before: hostile, after: hostile, retest: 'passed' },
};

describe('the HTML report', () => {
  it('shows page text as text, never as markup', async () => {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.setContent(renderReport(result, 'http://localhost/'));

      expect(await page.locator('img[src="x"]').count()).toBe(0);
      expect(await page.getByRole('heading', { level: 1 }).innerText()).toContain('Blocked');
      expect(await page.getByRole('columnheader').count()).toBe(7);
      expect(await page.locator('img:not([alt])').count()).toBe(0);
    } finally {
      await browser.close();
    }
  });
});

describe('saved actions', () => {
  const read = async (content: object) => {
    const folder = await mkdtemp(join(tmpdir(), 'checkpath-saved-'));
    const path = join(folder, 'result.json');
    await writeFile(path, JSON.stringify(content));
    try {
      return await readActions(path);
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  };

  it('are only read from a passed run', async () => {
    await expect(read({ status: 'blocked', actions: [] })).rejects.toThrow('passed');
  });

  it('are refused when the file asks to type its own text', async () => {
    const actions = [{ task: 't', kind: 'fill', name: 'Email', value: 'someone@real.com' }];
    await expect(read({ status: 'passed', actions })).rejects.toThrow('no valid');
  });

  it('cannot be used to place an order', async () => {
    const order = { task: 't', kind: 'activate', role: 'button', name: 'Place order' } as const;
    await expect(perform({} as never, order)).rejects.toThrow('Refused');
  });
});
