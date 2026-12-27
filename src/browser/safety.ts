import type { CDPSession } from 'playwright';

/** True for addresses that can only be this computer. */
export function isLocal(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
  const host = parsed.hostname;
  return (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === '[::1]' ||
    /^127\.\d+\.\d+\.\d+$/.test(host)
  );
}

export function refusal(url: string): string {
  return (
    `Refused to open ${url}. Only addresses on this computer are allowed. ` +
    'If the owner of the site has agreed in writing, add --i-have-permission.'
  );
}

/**
 * Stops the tab from leaving this computer, including through a redirect or a link.
 * Returns a function that gives the first address refused, if there was one.
 */
export async function stayLocal(cdp: CDPSession): Promise<() => string | undefined> {
  let refused: string | undefined;
  const { frameTree } = await cdp.send('Page.getFrameTree');

  cdp.on('Fetch.requestPaused', ({ requestId, request, frameId }) => {
    const allowed = frameId !== frameTree.frame.id || isLocal(request.url);
    if (!allowed) refused ??= request.url;
    const answer = allowed
      ? cdp.send('Fetch.continueRequest', { requestId })
      : cdp.send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' });
    // The browser may already be closing, and then there is nothing left to answer.
    answer.catch(() => {});
  });
  await cdp.send('Fetch.enable', { patterns: [{ resourceType: 'Document' }] });

  return () => refused;
}
