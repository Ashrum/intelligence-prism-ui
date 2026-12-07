"use client";

import type { ComponentProps, ReactNode } from "react";
import { cn } from "../../cn.js";
import { Button } from "../../coss/button.js";
import { AiStateChip, type AiStateTone } from "../presentation.js";
import { AiMotionMatrix } from "./ai-motion-matrix.js";

export type StageArtifactStatus = "synced" | "syncing" | "unsynced" | "error";

const states: Record<StageArtifactStatus, { label: string; tone: AiStateTone }> = {
  synced: { label: "已同步", tone: "success" },
  syncing: { label: "同步中", tone: "info" },
  unsynced: { label: "待同步", tone: "warning" },
  error: { label: "同步失败", tone: "error" },
};

export interface StageArtifactShellProps {
  status: StageArtifactStatus;
  statusLabel?: ReactNode;
  announcement?: "off" | "polite";
  header?: ReactNode;
  /** Optional quick actions rendered beside the status chip in the header bar. */
  actions?: ReactNode;
  tabs?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
  className?: string;
  ariaLabel?: string;
}

export type StageArtifactHeaderProps = Omit<ComponentProps<"div">, "title"> & {
  title?: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
};
export type StageArtifactSlotProps = ComponentProps<"div">;
export type StageArtifactFooterProps = StageArtifactSlotProps & {
  onExport?: () => void;
  exportLabel?: ReactNode;
  exportDisabled?: boolean;
};

function StageArtifactShellView({
  status, statusLabel, announcement = "off", header, actions, tabs, footer, children, className, ariaLabel,
}: StageArtifactShellProps) {
  const state = states[status];
  return <section aria-label={ariaLabel} data-slot="ai-stage-artifact" data-state={status}
    className={cn("flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-(--ole-shadow-tooltip)", className)}>
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
      {header}
      <div className="flex shrink-0 items-center gap-2">
        {status === "syncing" && <AiMotionMatrix state="generating" size="sm" shape="rounded" />}
        <AiStateChip size="sm" tone={state.tone} role={announcement === "polite" ? "status" : undefined}>
          {statusLabel ?? state.label}
        </AiStateChip>
        {actions}
      </div>
    </div>
    {tabs}
    {children}
    {footer}
  </section>;
}

function Header({ title, subtitle, icon, children, className, ...props }: StageArtifactHeaderProps) {
  return <div data-slot="ai-stage-artifact-header" className={cn("flex min-w-0 items-center gap-2.5", className)} {...props}>
    {icon && <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">{icon}</span>}
    <div className="grid min-w-0 gap-0.5 wrap-anywhere">
      {title != null && <h3 className="text-sm font-semibold leading-snug text-card-foreground">{title}</h3>}
      {subtitle != null && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      {children}
    </div>
  </div>;
}

function Tabs({ className, ...props }: StageArtifactSlotProps) {
  return <div data-slot="ai-stage-artifact-tabs" className={cn("min-w-0 shrink-0 border-b border-border bg-muted/35 px-4 py-1.5", className)} {...props} />;
}

function Body({ className, ...props }: StageArtifactSlotProps) {
  return <div data-slot="ai-stage-artifact-body" className={cn("min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain px-4 py-4 sm:px-5", className)} {...props} />;
}

function Footer({ onExport, exportLabel = "导出", exportDisabled, children, className, ...props }: StageArtifactFooterProps) {
  if (!onExport && (children == null || typeof children === "boolean")) return null;
  return <div data-slot="ai-stage-artifact-footer"
    className={cn("flex min-w-0 shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/25 px-4 py-2.5", className)} {...props}>
    <div className="flex min-w-0 flex-wrap items-center gap-2">{children}</div>
    {onExport && <Button type="button" variant="outline" size="sm" disabled={exportDisabled} onClick={onExport}>{exportLabel}</Button>}
  </div>;
}

export const StageArtifactShell = Object.assign(StageArtifactShellView, { Header, Tabs, Body, Footer });
