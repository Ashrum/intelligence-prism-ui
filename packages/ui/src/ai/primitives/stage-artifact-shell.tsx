"use client";

import type { ComponentProps, ReactNode } from "react";
import { cn } from "../../cn.js";
import { Button } from "../../coss/button.js";
import { AiStateChip, type AiStateTone } from "../presentation.js";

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
  tabs?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
  className?: string;
  ariaLabel?: string;
}

export type StageArtifactHeaderProps = Omit<ComponentProps<"div">, "title"> & { title?: ReactNode };
export type StageArtifactSlotProps = ComponentProps<"div">;
export type StageArtifactFooterProps = StageArtifactSlotProps & {
  onExport?: () => void;
  exportLabel?: ReactNode;
  exportDisabled?: boolean;
};

function StageArtifactShellView({
  status, statusLabel, announcement = "off", header, tabs, footer, children, className, ariaLabel,
}: StageArtifactShellProps) {
  const state = states[status];
  return <section aria-label={ariaLabel} data-slot="ai-stage-artifact" data-state={status}
    className={cn("flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card", className)}>
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
      {header}
      <AiStateChip tone={state.tone} role={announcement === "polite" ? "status" : undefined}>
        {statusLabel ?? state.label}
      </AiStateChip>
    </div>
    {tabs}
    {children}
    {footer}
  </section>;
}

function Header({ title, children, className, ...props }: StageArtifactHeaderProps) {
  return <div data-slot="ai-stage-artifact-header" className={cn("grid min-w-0 gap-1 wrap-anywhere", className)} {...props}>
    {title != null && <h3 className="text-ui-body font-semibold text-card-foreground">{title}</h3>}
    {children}
  </div>;
}

function Tabs({ className, ...props }: StageArtifactSlotProps) {
  return <div data-slot="ai-stage-artifact-tabs" className={cn("min-w-0 shrink-0 border-b border-border px-3 py-2", className)} {...props} />;
}

function Body({ className, ...props }: StageArtifactSlotProps) {
  return <div data-slot="ai-stage-artifact-body" className={cn("min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain p-3", className)} {...props} />;
}

function Footer({ onExport, exportLabel = "导出", exportDisabled, children, className, ...props }: StageArtifactFooterProps) {
  if (!onExport && (children == null || typeof children === "boolean")) return null;
  return <div data-slot="ai-stage-artifact-footer"
    className={cn("flex min-w-0 shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border px-3 py-2", className)} {...props}>
    {children}
    {onExport && <Button type="button" variant="outline" size="sm" disabled={exportDisabled} onClick={onExport}>{exportLabel}</Button>}
  </div>;
}

export const StageArtifactShell = Object.assign(StageArtifactShellView, { Header, Tabs, Body, Footer });
