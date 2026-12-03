import type { ReactNode } from "react";
import { EmbeddedShowcase, type GalleryDisplay } from "./gallery-embedded";
import { useGalleryNavigation } from "./gallery-filters";
import { galleryRouteGroups, type GalleryEntry } from "./gallery-routes";
import { ShowcaseStreamStatus } from "./showcase-frame";
import "./gallery-stream.css";

export function GalleryStream({ theme, density, renderSample, audit = false }: GalleryDisplay & {
  renderSample: (entry: GalleryEntry) => ReactNode;
  audit?: boolean;
}) {
  const { matchedCanonicalIds, activeCanonicalId, query, scenario } = useGalleryNavigation();
  const filtered = Boolean(query || scenario);

  return <div className="gallery-stream" data-audit={audit ? "" : undefined}>
    {galleryRouteGroups.map(({ id, label, anchor, entries }) => {
      const matches = entries.filter(({ canonicalId }) => matchedCanonicalIds.has(canonicalId));
      return matches.length > 0 && <section key={id} className="gallery-stream-group" data-gallery-stream-group={id} aria-labelledby={anchor}>
        <h2 className="gallery-stream-heading" id={anchor} tabIndex={-1}>
          {label} <span className="gallery-stream-count">{filtered ? `${matches.length} / ${entries.length}` : matches.length}</span>
        </h2>
        {matches.map((entry) => {
          const current = activeCanonicalId === entry.canonicalId;
          return <ShowcaseStreamStatus.Provider key={entry.canonicalId} value={current ? "current" : "in-stream"}>
            {entry.kind === "sample" ? renderSample(entry) : <EmbeddedShowcase entry={entry} current={current} theme={theme} density={density} />}
          </ShowcaseStreamStatus.Provider>;
        })}
      </section>;
    })}
  </div>;
}
