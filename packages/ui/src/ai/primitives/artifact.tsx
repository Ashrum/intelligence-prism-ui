"use client";

// Based on Vercel AI Elements Artifact (Apache-2.0). OLE adds controlled actions and metadata.
import { Copy, Download, Save, X } from "lucide-react";
import { useId, type ReactNode } from "react";
import { cn } from "../../cn.js";
import { Button } from "../../coss/button.js";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../coss/tooltip.js";

export interface ArtifactProps {
  title: string;
  version?: ReactNode;
  status?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  onSave?: () => void;
  onExport?: () => void;
  onCopy?: () => void;
  onClose?: () => void;
  busy?: boolean;
  className?: string;
}

/** A document surface. The host owns the right pane, document and persistence. */
export function Artifact({ title, version, status, children, actions, onSave, onExport, onCopy, onClose, busy, className }: ArtifactProps) {
  const titleId = useId();
  const controls = [
    { label: "保存", Icon: Save, action: onSave },
    { label: "导出", Icon: Download, action: onExport },
    { label: "复制", Icon: Copy, action: onCopy },
    { label: "关闭", Icon: X, action: onClose },
  ];
  return <aside data-slot="ai-artifact" aria-labelledby={titleId} aria-busy={busy}
    className={cn("flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-background text-foreground shadow-sm", className)}>
    <header data-slot="ai-artifact-header" className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted px-4 py-3">
      <div className="min-w-0 flex-1 basis-40 wrap-anywhere text-sm">
        <h2 className="font-medium" id={titleId}>{title}</h2>
        {(version != null || status != null) && <div className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
          {version != null && <span>{version}</span>}
          {status != null && <span role="status">{status}</span>}
        </div>}
      </div>
      <div data-slot="ai-artifact-actions" role="group" aria-label="文档操作" className="flex max-w-full flex-wrap items-center gap-1">
        {actions}
        {controls.map(({ label, Icon, action }) => action && <Tooltip key={label}>
          <TooltipTrigger render={<Button type="button" size="icon-sm" variant="ghost" aria-label={label}
            onClick={action} disabled={busy} className="size-8 text-muted-foreground hover:text-foreground" />}>
            <Icon aria-hidden="true" className="size-4" />
          </TooltipTrigger>
          <TooltipPopup>{label}</TooltipPopup>
        </Tooltip>)}
      </div>
    </header>
    <div data-slot="ai-artifact-content" role="region" aria-label="文档正文" tabIndex={0}
      className="min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain p-4 wrap-anywhere focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
      {children}
    </div>
  </aside>;
}
