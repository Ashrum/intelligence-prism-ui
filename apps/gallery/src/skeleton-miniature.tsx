import { Skeleton } from "@ole/ui";

export function SkeletonMiniature() {
  return <div className="grid w-full max-w-52 gap-3 rounded-xl bg-(--ole-surface-layer-0) p-3" aria-hidden="true">
    {[0, 1, 2].map(row => <div key={row} className="flex items-center gap-2">
      <Skeleton animated={false} className="size-5 rounded-full" />
      <div className="grid min-w-0 flex-1 gap-1"><Skeleton animated={false} className="h-2 w-4/5" /><Skeleton animated={false} className="h-1.5 w-1/2" /></div>
    </div>)}
  </div>;
}
