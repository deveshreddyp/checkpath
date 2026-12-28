import { describe, expect, it } from 'vitest';
import { LOCAL_MODEL, ollama } from '../src/agent/ollama.ts';

const question = { goal: 'Buy one cup', page: 'button "Add to cart"', history: [] };
const decision = { action: 'give_up', role: 'none', name: '', value: 'none', task: '' };

const answering = (status: number, body: object): typeof fetch =>
  async () => new Response(JSON.stringify(body), { status });

describe('the local model adapter', () => {
  it('sends the page to this computer only, and costs nothing', async () => {
    let address = '';
    let sent = { model: '', messages: [{ content: '' }] };
    const decide = ollama(LOCAL_MODEL, async (url, init) => {
      address = String(url);
      sent = JSON.parse(String(init?.body));
      const reply = { done_reason: 'stop', message: { content: JSON.stringify(decision) } };
      return new Response(JSON.stringify(reply));
    });

    expect(await decide(question)).toEqual({ decision, costUsd: 0 });
    expect(new URL(address).hostname).toBe('127.0.0.1');
    expect(sent.model).toBe(LOCAL_MODEL);
    expect(sent.messages[1]?.content).toContain('button "Add to cart"');
  });

  it.each([
    ['ollama pull', answering(404, {})],
    ['status 500', answering(500, {})],
    ['stopped early: length', answering(200, { done_reason: 'length', message: { content: '{' } })],
    [
      'ollama serve',
      async () => {
        throw new TypeError('fetch failed');
      },
    ],
  ])('explains the failure: %s', async (message, send) => {
    await expect(ollama(LOCAL_MODEL, send)(question)).rejects.toThrow(message);
  });
});
