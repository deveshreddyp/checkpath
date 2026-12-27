import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { isLocal } from '../src/browser/safety.ts';
import { runJourney } from '../src/journey/run.ts';

let outputDir: string;

beforeAll(async () => {
  outputDir = await mkdtemp(join(tmpdir(), 'checkpath-safety-'));
});

afterAll(() => rm(outputDir, { recursive: true, force: true }));

const run = (url: string) => runJourney({ url, goal: 'Buy one cup', outputDir });

describe('isLocal', () => {
  it.each(['http://localhost:5173/', 'http://127.0.0.1/', 'http://[::1]:80/', 'https://shop.localhost/'])(
    'allows %s',
    (url) => expect(isLocal(url)).toBe(true),
  );

  it.each([
    'https://example.com/',
    'http://localhost.example.com/',
    'http://127.0.0.1.example.com/',
    'http://localhost@example.com/',
    'http://192.168.1.10/',
    'file:///etc/hosts',
    'not a url',
  ])('refuses %s', (url) => expect(isLocal(url)).toBe(false));
});

describe('the safety guard', () => {
  it('refuses an outside address before opening it', async () => {
    const result = await run('https://example.com/');

    expect(result.status).toBe('error');
    expect(result.error).toContain('Refused to open https://example.com/');
    expect(result.steps).toEqual([]);
  });

  it('refuses a local address that redirects elsewhere', async () => {
    const server = createServer((_, response) => {
      response.writeHead(302, { location: 'http://elsewhere.invalid/' }).end();
    }).listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address() as AddressInfo;

    try {
      const result = await run(`http://127.0.0.1:${port}/`);
      expect(result.status).toBe('error');
      expect(result.error).toContain('Refused to open http://elsewhere.invalid/');
    } finally {
      server.close();
    }
  });
});
