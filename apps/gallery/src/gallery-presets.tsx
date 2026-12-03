import type { ReactNode } from "react";

export function EmbeddedPresets({ children }: { children: ReactNode }) {
  return <details className="gallery-presets guide-sources" data-slot="sandbox-controls">
    <summary>场景预置</summary>
    <div className="gallery-presets-content">{children}</div>
  </details>;
}
