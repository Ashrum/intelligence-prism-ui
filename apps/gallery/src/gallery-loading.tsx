export function GalleryLoading({ label = "正在加载样例…" }: { label?: string }) {
  return <div className="mx-auto w-full max-w-lg p-4 sm:p-5" data-gallery-loading=""
    data-visual-scope="stage" role="status">
    <span className="text-ui-meta text-muted-foreground">{label}</span>
  </div>;
}
