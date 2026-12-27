#!/usr/bin/env node
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { runJourney } from '../journey/run.ts';

const USAGE = 'Usage: checkpath run <url> [--goal "Buy one cup"] [--out <folder>] [--i-have-permission]';
const EXIT = { passed: 0, blocked: 1, error: 2 } as const;

function readArguments() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      goal: { type: 'string' },
      out: { type: 'string' },
      'i-have-permission': { type: 'boolean' },
    },
  });
  const [command, url] = positionals;
  if (command !== 'run' || !url) throw new Error('A command and a URL are needed.');
  return {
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

const result = await runJourney(options);
console.log(`Result: ${result.status}`);
if (result.blockedAt) {
  const { task, reason, selector, html } = result.blockedAt;
  console.log(`Blocked at: ${task}`);
  console.log(`Element:    ${selector ?? 'cause not found'}`);
  if (html) console.log(`HTML:       ${html}`);
  console.log(`Reason:     ${reason}`);
}
if (result.error) console.log(`The tool failed: ${result.error}`);
console.log(`Key presses: ${result.steps.length}. Details: ${join(options.outputDir, 'result.json')}`);
process.exitCode = EXIT[result.status];
