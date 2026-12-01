import type { ComponentProps } from "react";
import { cn } from "../cn.js";
import { Button } from "../coss/button.js";

export type BulkActionResult = {
  id: string;
  label: string;
  status: "succeeded" | "failed" | "unconfirmed";
  reason?: string;
};

export type BulkActionBarProps = {
  selectedCount: number;
  scopeLabel: string;
  actions: readonly { id: string; label: string; onClick: () => void; disabled?: boolean }[];
  pending?: boolean;
  results?: readonly BulkActionResult[];
  onClearSelection: () => void;
  onRetryFailed?: (ids: string[]) => void;
  onCheckUnconfirmed?: (ids: string[]) => void;
  onInspectResult?: (id: string) => void;
  className?: ComponentProps<"section">["className"];
};

const resultLabels = { succeeded: "成功", failed: "失败", unconfirmed: "待核对" };

export function BulkActionBar({
  selectedCount, scopeLabel, actions, results = [], pending = false, onClearSelection,
  onRetryFailed, onCheckUnconfirmed, onInspectResult, className,
}: BulkActionBarProps) {
  if (!selectedCount && !pending && !results.length) return null;
  const failed = results.filter((item) => item.status === "failed");
  const unconfirmed = results.filter((item) => item.status === "unconfirmed");

  return <section aria-label="批量操作" data-slot="bulk-action-bar"
    className={cn("grid min-w-0 gap-2 rounded-md border border-border bg-muted p-3 text-foreground", className)}>
    <div className="flex flex-wrap items-center gap-2">
      <span role="status" className="me-auto text-ui-body">{scopeLabel} · 已选 {selectedCount} 项{pending && " · 处理中"}</span>
      {actions.map((action) => <Button key={action.id} type="button" size="sm" variant="outline"
        disabled={pending || !selectedCount || action.disabled} onClick={action.onClick}>{action.label}</Button>)}
      <Button type="button" size="sm" variant="ghost" disabled={pending || !selectedCount}
        onClick={onClearSelection}>清除选择</Button>
    </div>
    {results.length > 0 && <>
      <p role="status" className="text-ui-body">本批次成功 {results.length - failed.length - unconfirmed.length} 项，失败 {failed.length} 项，待核对 {unconfirmed.length} 项。</p>
      <details className="min-w-0 text-ui-body">
        <summary className="cursor-pointer">逐项回执</summary>
        <ul className="grid gap-1">
          {results.map((item) => <li key={item.id} className="flex flex-wrap items-baseline gap-x-2 wrap-anywhere">
            {onInspectResult
              ? <Button type="button" variant="link" size="xs" onClick={() => onInspectResult(item.id)}>{item.label}</Button>
              : item.label}
            <span>{resultLabels[item.status]}{item.reason && ` · ${item.reason}`}</span>
          </li>)}
        </ul>
      </details>
      <div className="flex flex-wrap gap-2">
        {failed.length > 0 && onRetryFailed && <Button type="button" size="sm" variant="outline" disabled={pending}
          onClick={() => onRetryFailed(failed.map(({ id }) => id))}>仅重试失败项</Button>}
        {unconfirmed.length > 0 && onCheckUnconfirmed && <Button type="button" size="sm" variant="outline" disabled={pending}
          onClick={() => onCheckUnconfirmed(unconfirmed.map(({ id }) => id))}>查询待核对项</Button>}
      </div>
    </>}
  </section>;
}
