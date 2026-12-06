import { Skeleton } from "@ole/ui";

const rows = ["image", "handout", "practice"];

export function SkeletonMiniature() {
  return <div className="grid w-full max-w-56 gap-2.5 rounded-md border border-border bg-card p-3" aria-hidden="true">
    {rows.map((row) => (
      <div key={row} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
        <Skeleton animated={false} className="size-6 rounded-md" />
        <div className="grid gap-1.5">
          <Skeleton animated={false} className="h-2 w-4/5" />
          <Skeleton animated={false} className="h-1.5 w-1/2" />
        </div>
        <Skeleton animated={false} className="h-4 w-8" />
      </div>
    ))}
  </div>;
}
