import { Card, Skeleton } from "@ole/ui";
import { useEffect, useRef, useState, type ComponentType } from "react";

function StudentReceiptSkeleton() {
  return <div className="grid w-full max-w-80 grid-cols-[repeat(auto-fit,minmax(min(7.75rem,100%),1fr))] gap-2">
    <Skeleton animated={false} className="h-[4.75rem] bg-accent" />
    <Skeleton animated={false} className="h-[4.75rem] bg-accent" />
  </div>;
}

function GradingMonitorSkeleton() {
  return <div className="grid w-full max-w-80 gap-1">
    {Array.from({ length: 3 }, (_, row) => (
      <div key={row} className="grid min-h-[var(--ole-typography-scale-metadata-line-height)] grid-cols-[4rem_minmax(0,1fr)] items-center gap-1">
        <Skeleton animated={false} className="h-2 w-10 bg-accent" />
        <Skeleton animated={false} className="h-4 bg-accent" />
      </div>
    ))}
  </div>;
}

function TeachingImageSkeleton() {
  return <Card className="w-full min-w-0 max-w-[238px] gap-2 p-2">
    <div className="flex h-5 items-center justify-between gap-1 sm:h-[var(--ole-typography-scale-metadata-line-height)]">
      <Skeleton animated={false} className="h-2 w-24" />
      <Skeleton animated={false} className="h-4 w-12 rounded-full" />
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
