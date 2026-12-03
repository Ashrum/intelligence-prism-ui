import { useMemo, useRef, type ReactNode } from "react";
import type { GalleryDisplay } from "./gallery-embedded";
import { embeddedHref, type GalleryEntry } from "./gallery-routes";
import { SpecimenShowcaseMount } from "./showcase-frame";

function HomePreview({ entry, render }: { entry: GalleryEntry; render: (entry: GalleryEntry) => ReactNode }) {
  const controlsHost = useRef<HTMLDivElement>(null);
  const reset = useRef<(() => void) | null>(null);
  const mount = useMemo(() => ({ controlsHost, reset, staticControlsHost: null }), []);

  return <div className="gallery-library-reused" role="region" aria-label={`${entry.example.label} · 预览`} tabIndex={0}>
    <div inert>
      <SpecimenShowcaseMount.Provider value={mount}>
        {render(entry)}
      </SpecimenShowcaseMount.Provider>
    </div>
  </div>;
}

export default function SecondaryPreview({ entry, theme, density, renderHomeSample }: GalleryDisplay & {
  entry: GalleryEntry;
  renderHomeSample: (entry: GalleryEntry) => ReactNode;
}) {
  if (entry.kind === "sample") return <HomePreview entry={entry} render={renderHomeSample} />;

  return <iframe className="gallery-library-reused" title={`${entry.example.label} · 预览`}
    src={embeddedHref(entry.canonicalId, theme, density, "library")} sandbox="allow-same-origin allow-scripts" />;
}
