import { Skeleton } from "@ole/ui";

export function GalleryLoading({ label = "正在加载样例…" }: { label?: string }) {
  return <div className="mx-auto grid w-full max-w-lg gap-3 rounded-(--ole-radius-floating) border border-border bg-card p-4 sm:p-5" data-gallery-loading=""
    data-visual-scope="stage" role="status">
    <span className="text-ui-meta text-muted-foreground">{label}</span>
    <div className="grid gap-3" aria-hidden="true">
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-3 w-4/5" />
      <Skeleton className="h-3 w-3/5" />
    </div>
  </div>;
}
