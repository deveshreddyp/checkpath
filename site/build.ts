/** Builds the public site into `dist/`: the pages, the practice shop and a real sample report. */
import { cp, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build, preview } from 'vite';
import { runJourney } from '../src/journey/run.ts';
import { captions } from './captions.ts';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
const shop = {
  configFile: path('../demo-shop/vite.config.ts'),
  base: './',
  build: { outDir: path('../dist/demo'), emptyOutDir: true },
  logLevel: 'warn' as const,
};

await rm(path('../dist'), { recursive: true, force: true });
await build(shop);
for (const file of ['index.html', 'case-study.html', 'story.html', 'style.css', 'demo.webm', 'poster.png']) {
  await cp(path(file), path(`../dist/${file}`));
}

const index = await readFile(path('index.html'), 'utf8');
await writeFile(
  path('../dist/index.html'),
  index.replace('<!-- transcript -->', captions.map((text) => `      <li>${text}</li>`).join('\n')),
);

const server = await preview({ ...shop, preview: { port: 5199, strictPort: true } });
const result = await runJourney({
  url: 'http://localhost:5199/?fault=delivery',
  goal: 'Buy one cup',
  outputDir: path('../dist/report'),
});
await server.close();
if (result.status !== 'blocked' || result.suggestedFix?.retest !== 'passed') {
  throw new Error(`The sample report is not what the site describes: ${result.status}.`);
}
console.log('Built dist/');
