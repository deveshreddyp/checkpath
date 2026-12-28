/**
 * Runs Checkpath on every planted fault and harmless case of the demo shop, and on the
 * correct shop repeatedly. Start the shop first: `npm run shop`.
 *
 *   npm run measure            the written keyboard journey
 *   npm run measure -- local   the local model steers (start `ollama serve` first)
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { FAULTS, HARMLESS } from '../demo-shop/src/faults.ts';
import { ollama } from '../src/agent/ollama.ts';
import { runJourney } from '../src/journey/run.ts';

const REPEATS = 10;
const local = process.argv[2] === 'local';
const out = join('output', 'measure', local ? 'local' : 'script');

async function run(label: string, query: string) {
  const started = Date.now();
  const result = await runJourney({
    url: `http://localhost:5173/${query}`,
    goal: 'Buy one cup',
    outputDir: join(out, label),
    ...(local && { agent: { decide: ollama(), limits: { maxActions: 15 } } }),
  });
  const seconds = Math.round((Date.now() - started) / 1000);
  const where = result.blockedAt?.task ?? result.error ?? '';
  console.log(`${label.padEnd(28)} ${result.status.padEnd(8)} ${String(seconds).padStart(4)}s  ${where}`);
  return { label, status: result.status, where, element: result.blockedAt?.selector ?? null, seconds };
}

const faults = [];
for (const name of FAULTS) faults.push(await run(name, `?fault=${name}`));
const harmless = [];
for (const name of HARMLESS) harmless.push(await run(name, `?harmless=${name}`));
const correct = [];
for (let i = 1; i <= REPEATS; i++) correct.push(await run(`correct-${i}`, ''));

const count = (runs: { status: string }[], status: string) => runs.filter((r) => r.status === status).length;
const summary = {
  faultsFound: `${count(faults, 'blocked')} of ${faults.length}`,
  elementNamed: `${faults.filter((r) => r.element).length} of ${faults.length}`,
  falseAlarms: count(harmless, 'blocked') + count(correct, 'blocked'),
  harmlessPassed: `${count(harmless, 'passed')} of ${harmless.length}`,
  correctPassed: `${count(correct, 'passed')} of ${correct.length}`,
};
console.log(summary);
await writeFile(join(out, 'summary.json'), JSON.stringify({ summary, faults, harmless, correct }, null, 2));
