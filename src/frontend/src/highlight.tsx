import type { ElementContent, Root } from 'hast';

function fold(value: string) {
  return value.replace(/[İı]/g, 'i').toLowerCase();
}

// The API searches literal NFC text. Folded Turkish I variants keep the same UTF-16 offsets.
function parts(value: string, term: string) {
  if (!term) return [value];
  const text = value.normalize();
  const folded = fold(text);
  const result: string[] = [];
  let start = 0;
  for (let at = folded.indexOf(term); at >= 0; at = folded.indexOf(term, start)) {
    result.push(text.slice(start, at), text.slice(at, at + term.length));
    start = at + term.length;
  }
  return result.length ? [...result, text.slice(start)] : [value];
}

export function highlight(value: string, query?: string) {
  if (!query) return value;
  return parts(value, fold(query.trim().normalize())).map((part, i) => i % 2 ? <mark key={i}>{part}</mark> : part);
}

// Transform text nodes only, keeping Markdown structure, link targets and code intact.
export function highlightMarkdown(query: string) {
  const term = fold(query.trim().normalize());
  function visit(nodes: ElementContent[]): ElementContent[] {
    return nodes.flatMap<ElementContent>(node => {
      if (node.type === 'element') node.children = visit(node.children);
      if (node.type !== 'text') return [node];
      return parts(node.value, term).map((value, i) => {
        const text = { type: 'text' as const, value };
        return i % 2 ? { type: 'element', tagName: 'mark', properties: {}, children: [text] } : text;
      });
    });
  }

  return (tree: Root) => {
    for (const child of tree.children) {
      if (child.type === 'element') child.children = visit(child.children);
    }
  };
}
