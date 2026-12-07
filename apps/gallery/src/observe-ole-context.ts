/**
 * Observes `data-ole-context` / `data-prism-theme` mutations on ancestor
 * containers (such as Gallery's StagePreview RulerSheet or GallerySurface)
 * so canvas-rendered optical matrices repaint immediately when the toolbar
 * or global theme switches between light and dark.
 */
export function observeOleContext(element: Element, onChange: () => void): () => void {
  const targets = new Set<Element>([document.documentElement]);
  let node: Element | null = element.parentElement;
  while (node) {
    if (node.hasAttribute("data-ole-context") || node.hasAttribute("data-prism-theme")) {
      targets.add(node);
    }
    node = node.parentElement;
  }
  const observer = new MutationObserver(onChange);
  for (const target of targets) {
    observer.observe(target, { attributes: true, attributeFilter: ["data-ole-context", "data-prism-theme"] });
  }
  return () => observer.disconnect();
}
