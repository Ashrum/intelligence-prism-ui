"use client";

import type { ReactNode } from "react";
import { Button } from "../../coss/button.js";
import { Separator } from "../../coss/separator.js";
import { readable, type ProjectionAccess } from "./access.js";

export interface MarkerProps {
  children: ReactNode;
  action?: ReactNode;
}

export function Marker({ children, action }: MarkerProps) {
  return <div data-slot="ai-marker" className="flex min-w-0 items-center gap-2 py-2 text-ui-hint text-muted-foreground">
    <Separator className="min-w-2 flex-1" />
    <span className="min-w-0 wrap-anywhere">{children}</span>
    {action}
    <Separator className="min-w-2 flex-1" />
  </div>;
}

export interface CheckpointProps extends ProjectionAccess {
  turnId: string;
  label: string;
  actionLabel?: string;
  onRestore?: (turnId: string) => void;
  disabled?: boolean;
}

/** Requests restoration. The host owns confirmation, history and cancellation. */
export function Checkpoint({ turnId, label, actionLabel, onRestore, disabled, ...access }: CheckpointProps) {
  if (!readable(access)) return null;
  const blocked = disabled || !turnId.trim();
  return <Marker action={onRestore && <Button variant="outline" size="xs" type="button"
    disabled={blocked} onClick={() => { if (!blocked) onRestore(turnId); }}>{actionLabel?.trim() || "恢复到此处"}</Button>}>
    {label}
  </Marker>;
}
