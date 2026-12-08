/**
 * Repaints the canvas when the element or an ancestor gains, loses, or changes its theme.
 */
export function observeOleContext(element: Element, onChange: () => void): () => void {
  const targets = new Set<Element>([element.ownerDocument.documentElement]);
  for (let node: Element | null = element; node; node = node.parentElement) {
    targets.add(node);
  }
  const observer = new MutationObserver(onChange);
  for (const target of targets) {
    observer.observe(target, { attributes: true, attributeFilter: ["data-ole-context", "data-prism-theme"] });
  }
  return () => observer.disconnect();
}
