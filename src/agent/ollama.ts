import { SCHEMA, SYSTEM, userMessage, type Decide, type Decision } from './decision.ts';

export const LOCAL_MODEL = 'qwen3:14b';

/** Ollama's address on this computer, so page text is not sent anywhere else. */
const URL = 'http://127.0.0.1:11434/api/chat';

export function ollama(model = LOCAL_MODEL, send: typeof fetch = fetch): Decide {
  return async (question) => {
    const response = await send(URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: AbortSignal.timeout(180_000),
      body: JSON.stringify({
        model,
        stream: false,
        // One action needs little reasoning, and thinking is slow on a laptop.
        think: false,
        format: SCHEMA,
        // The default context is too small for a long page, which would be cut silently.
        options: { temperature: 0, num_ctx: 16_384 },
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: userMessage(question) },
        ],
      }),
    }).catch((error: unknown) => {
      if (error instanceof TypeError) {
        throw new Error('Cannot reach Ollama. Start it with "ollama serve".');
      }
      throw error;
    });

    if (response.status === 404) {
      throw new Error(`The model is not downloaded. Run "ollama pull ${model}".`);
    }
    if (!response.ok) throw new Error(`Ollama answered with status ${response.status}.`);

    const reply = (await response.json()) as { done_reason?: string; message?: { content?: string } };
    if (reply.done_reason !== 'stop' || !reply.message?.content) {
      throw new Error(`The model stopped early: ${reply.done_reason}.`);
    }
    return { decision: JSON.parse(reply.message.content) as Decision, costUsd: 0 };
  };
}
