"use client";

// Based on Vercel AI Elements MessageBranch (Apache-2.0). OLE selects by stable ID and mounts only the current version.
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../../cn.js";
import { Button } from "../../coss/button.js";
import { messageControl, messageSecondary } from "../message-chrome.js";
import { Group } from "../../coss/group.js";

export interface BranchVersion {
  id: string;
  label: string;
  metadata?: ReactNode;
  content?: ReactNode;
}

export interface BranchProps {
  versions: readonly BranchVersion[];
  value: string;
  onValueChange: (id: string) => void;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
}

export function Branch({ versions, value, onValueChange, disabled, compact, className }: BranchProps) {
  const current = versions.findIndex(version => version.id === value);
  const version = versions[current];
  if (!version) return null;
  function move(delta: number) {
    const next = versions[(current + delta + versions.length) % versions.length];
    if (next && !disabled) onValueChange(next.id);
  }
  return <div data-slot="ai-branch" className={cn("grid min-w-0 gap-2 text-foreground", compact ? "w-fit shrink-0 text-xs" : "w-full", className)}>
    {version.content != null && <div data-slot="ai-branch-content" key={version.id} className="min-w-0 wrap-anywhere">{version.content}</div>}
    <div className={cn("flex min-w-0 flex-wrap items-center gap-2 text-sm", compact ? messageSecondary : "text-muted-foreground")}>
      {versions.length > 1 && <Group aria-label="切换版本" className="items-center">
        <Button type="button" variant="ghost" size="icon-sm" className={compact ? messageControl : undefined} aria-label="上一版本" disabled={disabled} onClick={() => move(-1)}>
          <ChevronLeft className="size-3.5" aria-hidden="true" />
        </Button>
        <span data-slot="ai-branch-page" className={compact ? "text-xs tabular-nums" : "px-1 tabular-nums"}>{current + 1} / {versions.length}</span>
        <Button type="button" variant="ghost" size="icon-sm" className={compact ? messageControl : undefined} aria-label="下一版本" disabled={disabled} onClick={() => move(1)}>
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </Button>
      </Group>}
      <span role="status" aria-atomic="true" className={compact ? "sr-only" : "flex min-w-0 flex-wrap gap-x-2 wrap-anywhere"}>
        <span className="font-medium text-foreground">{version.label}</span>{version.metadata}
      </span>
    </div>
  </div>;
}
