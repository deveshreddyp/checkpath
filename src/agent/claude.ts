import Anthropic from '@anthropic-ai/sdk';
import { SCHEMA, SYSTEM, userMessage, type Decide, type Decision } from './decision.ts';

export const MODEL = 'claude-haiku-5-5';

/** US dollars per token, for prompts up to 100,000 tokens. */
const PRICE = { input: 0.1 / 1_000_000, output: 0.5 / 1_000_000 };

const NO_KEY =
  'No working Claude API key. Copy .env.example to .env and add ANTHROPIC_API_KEY.';

/** The SDK reports missing credentials as a plain Error, so its text is all there is. */
function explain(error: unknown): never {
  const missing =
    error instanceof Anthropic.AuthenticationError ||
    (error instanceof Error && error.message.startsWith('Could not resolve authentication'));
  throw missing ? new Error(NO_KEY) : error;
}

export function claude(client: Pick<Anthropic, 'messages'> = new Anthropic()): Decide {
  return async (question) => {
    const response = await client.messages
      .create({
        model: MODEL,
        max_tokens: 4000,
        system: SYSTEM,
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
        messages: [{ role: 'user', content: userMessage(question) }],
      })
      .catch(explain);

    // A refusal or a cut-off reply is a failure of the tool, never of the shop.
    if (response.stop_reason !== 'end_turn') {
      throw new Error(`The model stopped early: ${response.stop_reason}.`);
    }
    const text = response.content.find((block) => block.type === 'text')?.text;
    if (!text) throw new Error('The model gave no answer.');

    const { input_tokens, output_tokens } = response.usage;
    return {
      decision: JSON.parse(text) as Decision,
      costUsd: input_tokens * PRICE.input + output_tokens * PRICE.output,
    };
  };
}
