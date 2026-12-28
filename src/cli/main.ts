#!/usr/bin/env node
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { existsSync } from 'node:fs';
import { claude, MODEL } from '../agent/claude.ts';
import { LOCAL_MODEL, ollama } from '../agent/ollama.ts';
import { runJourney } from '../journey/run.ts';

const USAGE =
  'Usage: checkpath run <url> [--goal "Buy one cup"] [--out <folder>] [--i-have-permission]\n' +
  '       [--ai local|claude] [--model <local model>] [--max-cost <dollars>] [--max-actions <number>]';
const EXIT = { passed: 0, blocked: 1, error: 2 } as const;

function readArguments() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      goal: { type: 'string' },
      out: { type: 'string' },
      'i-have-permission': { type: 'boolean' },
      ai: { type: 'string' },
      model: { type: 'string' },
      'max-cost': { type: 'string' },
      'max-actions': { type: 'string' },
    },
  });
  const [command, url] = positionals;
  if (command !== 'run' || !url) throw new Error('A command and a URL are needed.');
  const limit = (text: string | undefined) => {
    if (text === undefined) return undefined;
    const number = Number(text);
    if (!(number > 0)) throw new Error(`"${text}" is not a positive number.`);
    return number;
  };
  const { ai } = values;
  if (ai !== undefined && ai !== 'local' && ai !== 'claude') {
    throw new Error('--ai must be "local" or "claude".');
  }
  const maxCostUsd = limit(values['max-cost']);
  const maxActions = limit(values['max-actions']);
  return {
    ai,
    model: ai === 'claude' ? MODEL : (values.model ?? LOCAL_MODEL),
    limits: { ...(maxCostUsd && { maxCostUsd }), ...(maxActions && { maxActions }) },
    url,
    allowRemote: values['i-have-permission'] ?? false,
    goal: values.goal ?? 'Buy one cup',
    outputDir: values.out ?? join('output', new Date().toISOString().replaceAll(':', '-')),
  };
}

let options;
try {
  options = readArguments();
} catch (error) {
  console.error(`${(error as Error).message}\n${USAGE}`);
  process.exit(EXIT.error);
}

const { ai, model, limits, ...journey } = options;
// The key stays on this computer. It is read from .env, or from the environment.
if (ai === 'claude' && existsSync('.env')) process.loadEnvFile('.env');
const result = await runJourney({
  ...journey,
  ...(ai && { agent: { decide: ai === 'claude' ? claude() : ollama(model), limits } }),
});
console.log(`Result: ${result.status}`);
if (result.blockedAt) {
  const { task, reason, selector, html } = result.blockedAt;
  console.log(`Blocked at: ${task}`);
  console.log(`Element:    ${selector ?? 'cause not found'}`);
  if (html) console.log(`HTML:       ${html}`);
  console.log(`Reason:     ${reason}`);
}
if (result.error) console.log(`The tool failed: ${result.error}`);
if (result.ai) {
  const cost = ai === 'local' ? 'free' : `about $${result.ai.costUsd.toFixed(4)}`;
  console.log(`AI:         ${model}, ${result.ai.calls} calls, ${cost}`);
}
console.log(`Key presses: ${result.steps.length}. Details: ${join(options.outputDir, 'result.json')}`);
process.exitCode = EXIT[result.status];
