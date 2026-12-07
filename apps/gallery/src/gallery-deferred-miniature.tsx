import { Badge, Card, Skeleton } from "@ole/ui";
import { useEffect, useRef, useState, type ComponentType } from "react";
import "./scan-batch-optical-track.css";
import "./scan-optical-workspace.css";
import "./scan-task-deck.css";
import "./teaching-image-workspace.css";

function StudentReceiptSkeleton() {
  return <ul className="scan-optical-grid scan-optical-miniature">
    {[0, 1].map((slot) => <li key={slot}>
      <Card className="scan-optical-card rounded-md border-border">
        <Skeleton animated={false} className="scan-optical-thumb" />
        <div className="scan-optical-card-copy">
          <div className="grid min-h-(--ole-typography-scale-ui-control-line-height) items-center">
            <Skeleton animated={false} className="h-2.5 w-8" />
          </div>
          <div className="flex min-h-(--ole-typography-scale-metadata-line-height) items-center gap-1">
            <Skeleton animated={false} className="size-1.5 rounded-full" />
            <Skeleton animated={false} className="h-2 w-8" />
          </div>
          <div className="scan-optical-card-pages grid min-h-lh items-center">
            <Skeleton animated={false} className="h-[0.6em] w-7" />
          </div>
        </div>
      </Card>
    </li>)}
  </ul>;
}

function GradingMonitorSkeleton() {
  return <div className="scan-task-deck-miniature">
    {Array.from({ length: 3 }, (_, row) => (
      <div key={row} className="scan-task-deck-miniature-row min-h-lh">
        <Skeleton animated={false} className="h-2 w-10" />
        <div className="scan-task-deck-track" data-flow-compact="true">
          <Skeleton animated={false} className="h-full" />
        </div>
      </div>
    ))}
  </div>;
}

function TeachingImageSkeleton() {
  return <Card className="teaching-image-miniature border-border">
    <div className="teaching-image-miniature__header">
      <Skeleton animated={false} className="h-2 w-24" />
      <Badge size="sm" variant="secondary" className="rounded-full bg-muted">
        <span className="invisible">光学合成</span>
      </Badge>
    </div>
    <Skeleton animated={false} className="aspect-[16/10] w-full rounded-md" />
  </Card>;
}

const previews = {
  "student-scan": {
    load: () => import("./scan-optical-workspace").then(({ StudentReceiptMiniature }) => StudentReceiptMiniature),
    Placeholder: StudentReceiptSkeleton,
  },
  "grading-monitor": {
    load: () => import("./scan-task-deck").then(({ ScanTaskDeckMiniature }) => ScanTaskDeckMiniature),
    Placeholder: GradingMonitorSkeleton,
  },
  "teaching-image": {
    load: () => import("./teaching-image-workspace").then(({ TeachingImageMiniature }) => TeachingImageMiniature),
    Placeholder: TeachingImageSkeleton,
  },
};

export type DeferredMiniature = keyof typeof previews;
const loadedMiniatures = new Map<DeferredMiniature, ComponentType>();

export function DeferredLibraryPreview({ id }: { id: DeferredMiniature }) {
  const stage = useRef<HTMLDivElement>(null);
  const [Miniature, setMiniature] = useState(() => loadedMiniatures.get(id));
  const { load, Placeholder } = previews[id];

  useEffect(() => {
    if (Miniature || !stage.current) return;
    let mounted = true;
    let pending = false;

    function requestPreview() {
      if (!mounted || pending) return;
      pending = true;
      void load().then((component) => {
        loadedMiniatures.set(id, component);
        if (mounted) setMiniature(() => component);
      }, () => {
        // The link still opens the scene while a failed thumbnail can retry on re-entry.
        pending = false;
      });
    }

    const observer = typeof IntersectionObserver === "undefined" ? undefined : new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) requestPreview();
    }, { rootMargin: "240px 0px" });
    if (observer) observer.observe(stage.current);
    else requestPreview();

    return () => {
      mounted = false;
      observer?.disconnect();
    };
  }, [id, load, Miniature]);

  return <div ref={stage} className="gallery-library-stage" data-library-stage=""
    data-library-preview-ready={Miniature ? "" : undefined} aria-hidden="true">
    {Miniature ? <Miniature /> : <Placeholder />}
  </div>;
}
