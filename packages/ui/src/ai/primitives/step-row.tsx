"use client";

import type { ComponentProps } from "react";
import { Circle, CircleAlert, CircleCheck, CircleDot } from "lucide-react";
import { cn } from "../../cn.js";

export const stepStatus = {
  pending: { Icon: Circle, label: "待执行", tone: "text-muted-foreground" },
  running: { Icon: CircleDot, label: "进行中", tone: "text-primary" },
  done: { Icon: CircleCheck, label: "已完成", tone: "text-success-text" },
  error: { Icon: CircleAlert, label: "失败", tone: "text-destructive-foreground" },
};

export type StepState = keyof typeof stepStatus;

export function StepRow({ status, current, rail, children, className, ...props }: ComponentProps<"li"> & {
  status: StepState; current: boolean; rail?: boolean;
}) {
  const { Icon, label, tone } = stepStatus[status];
  return <li {...props} data-status={status} aria-current={current ? "step" : undefined}
    className={cn("relative flex min-w-0 items-start gap-2 leading-relaxed", rail &&
      "gap-2.5 pb-3 leading-5 last:pb-0 before:absolute before:start-[calc(0.5rem-0.5px)] before:top-2.5 before:h-full before:w-px before:bg-border last:before:hidden", className)}>
    <Icon aria-hidden="true" className={cn("relative size-4 shrink-0", rail ? "mt-0.5 bg-background" : "mt-1", tone)} />
    <div className={cn("min-w-0 flex-1 wrap-anywhere", current ? "font-medium text-foreground" : "text-muted-foreground")}>
      {rail && <span className="sr-only">{label}：</span>}{children}
    </div>
    {!rail && <span className={cn("shrink-0 text-ui-hint", tone)}>{label}</span>}
  </li>;
}
