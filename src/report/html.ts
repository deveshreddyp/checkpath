import type { Result } from '../journey/types.ts';

/** Page text is untrusted, so everything from a shop is escaped. */
const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const HEADLINE = {
  passed: 'Passed: the keyboard journey reached payment',
  blocked: 'Blocked: a blind customer using a keyboard cannot finish',
  error: 'Error: the tool failed, which says nothing about the shop',
};

const code = (title: string, text: string) =>
  `<h3>${title}</h3><pre tabindex="0"><code>${escape(text)}</code></pre>`;

export function renderReport(result: Result, url: string): string {
  const { blockedAt, suggestedFix: fix } = result;
  const last = result.steps.at(-1);

  const blocked = blockedAt
    ? `<section><h2>Blocked step: ${escape(blockedAt.task)}</h2>
<p>${escape(blockedAt.reason)}</p>
${blockedAt.selector ? code('Element', blockedAt.selector) : '<p>Cause not found.</p>'}
${blockedAt.html ? code('HTML', blockedAt.html) : ''}</section>`
    : '';

  const suggestion = fix
    ? `<section><h2>Suggested fix</h2>
<p><strong>Retest with this fix applied in the browser: ${fix.retest}.</strong> ${escape(fix.detail ?? '')}</p>
${code('Before', fix.before)}${code('After', fix.after)}
<p>The source code is unchanged. Make this change there, apply it to similar elements,
then run Checkpath again.</p></section>`
    : '';

  const rows = result.steps
    .map(
      (step, i) =>
        `<tr><td>${i + 1}</td><td>${escape(step.task)}</td><td>${escape(step.key)}</td>` +
        `<td>${escape(step.role)}</td><td>${escape(step.name)}</td><td>${escape(step.state ?? '')}</td>` +
        `<td><a href="${escape(step.screenshot)}">Screenshot ${i + 1}</a></td></tr>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Checkpath report: ${result.status}</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 60rem; margin: 2rem auto; padding: 0 1rem; line-height: 1.5; }
  pre { background: #f1f2f5; color: #14171f; padding: 1rem; overflow-x: auto; white-space: pre-wrap; }
  img { max-width: 100%; border: 1px solid #767b87; }
  .table { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid #767b87; padding: 0.3rem 0.5rem; text-align: left; }
  a:focus-visible, pre:focus-visible { outline: 3px solid #1558d6; }
</style>
</head>
<body>
<main>
<h1>${HEADLINE[result.status]}</h1>
<p>Goal: ${escape(result.goal)}<br>Address: ${escape(url)}</p>
${result.error ? `<p>${escape(result.error)}</p>` : ''}
${blocked}
${suggestion}
${
  last
    ? `<section><h2>Last screen</h2><img src="${escape(last.screenshot)}" alt="${escape(
        `The page after the last key press, with focus on ${last.role || 'nothing'} ${last.name}`,
      )}"></section>`
    : ''
}
<section><h2>Every key press</h2>
<div class="table"><table>
<thead><tr>${['#', 'Step', 'Key', 'Role', 'Name', 'State', 'Evidence']
    .map((h) => `<th scope="col">${h}</th>`)
    .join('')}</tr></thead>
<tbody>
${rows}
</tbody></table></div></section>
</main>
</body>
</html>
`;
}
