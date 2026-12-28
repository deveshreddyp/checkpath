import type { CDPSession } from 'playwright';

export type Node = {
  id?: number;
  role: string;
  name: string;
  level?: number;
  disabled: boolean;
  /** What a field holds, so it is not filled again. */
  value?: string;
  checked?: boolean;
};

const ROLES = new Set([
  'heading', 'button', 'link', 'textbox', 'searchbox', 'radio', 'checkbox', 'combobox',
  'group', 'radiogroup', 'dialog', 'alert', 'status', 'StaticText',
]);

type AXNode = { nodeId: string; parentId?: string; childIds?: string[] };

/** Chromium sends the tree as a flat list, level by level. This walks it top to bottom. */
function inReadingOrder<T extends AXNode>(nodes: T[]): T[] {
  const byId = new Map(nodes.map((node) => [node.nodeId, node]));
  const visit = (node: T): T[] => [
    node,
    ...(node.childIds ?? []).flatMap((id) => {
      const child = byId.get(id);
      return child ? visit(child) : [];
    }),
  ];
  return nodes.filter((node) => !node.parentId).flatMap(visit);
}

/** Everything on the page that Chromium offers to assistive technology, in reading order. */
export async function readPage(cdp: CDPSession): Promise<Node[]> {
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  return inReadingOrder(nodes).flatMap((node) => {
    const role = String(node.role?.value ?? '');
    if (node.ignored || !ROLES.has(role)) return [];
    const property = (name: string) => node.properties?.find((p) => p.name === name)?.value.value;
    const level = property('level');
    const value = String(node.value?.value ?? '');
    return [
      {
        ...(node.backendDOMNodeId && { id: node.backendDOMNodeId }),
        role,
        name: String(node.name?.value ?? '').trim(),
        ...(typeof level === 'number' && { level }),
        disabled: property('disabled') === true,
        ...((role === 'textbox' || role === 'combobox') && value && { value }),
        ...(String(property('checked')) === 'true' && { checked: true }),
      },
    ];
  });
}
