// SPDX-License-Identifier: MIT
// OLE implementation based on the workbench's explicit step and eligibility model.
// Interaction reference: ReUI Base Stepper by Keenthemes, commit 067aa0dc (MIT).
import { useId, useRef, type KeyboardEvent } from "react";
import { cn } from "../cn.js";
import { Button } from "../coss/button.js";
import { Check, CircleAlert, Clock3 } from "../icons.js";

export type StepperState = "upcoming" | "done" | "pending" | "error";
export interface StepperStep {
  id: string;
  label: string;
  description?: string;
  state?: StepperState;
  /** Explicit permission from the host to visit this step. */
  selectable?: boolean;
}
export interface StepperProps {
  steps: readonly StepperStep[];
  value: string;
  label: string;
  orientation?: "horizontal" | "vertical";
  presentation?: "tiles" | "track";
  onValueChange?: (id: string) => void;
}

const labels: Record<StepperState, string> = { upcoming: "待进行", done: "已完成", pending: "处理中", error: "需要处理" };
const indicators = { done: Check, pending: Clock3, error: CircleAlert };

export function Stepper({ steps, value, label, orientation = "horizontal", presentation = "tiles", onValueChange }: StepperProps) {
  const baseId = useId();
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const track = presentation === "track";
  function navigate(event: KeyboardEvent<HTMLButtonElement>, id: string) {
    if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    const eligible = steps.filter((step) => step.id === value || step.selectable);
    const index = eligible.findIndex((step) => step.id === id);
    if (index < 0) return;
    let next = index;
    switch (event.key) {
      case "Home": next = 0; break;
      case "End": next = eligible.length - 1; break;
      case "ArrowUp": next -= 1; break;
      case "ArrowDown": next += 1; break;
      case "ArrowLeft": next += getComputedStyle(event.currentTarget).direction === "rtl" ? 1 : -1; break;
      case "ArrowRight": next += getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1; break;
      default: return;
    }
    event.preventDefault();
    const target = eligible[next];
    if (target) buttons.current.get(target.id)?.focus();
  }
  return <nav aria-label={label} data-slot="stepper" data-stepper-presentation={track ? "track" : undefined}
    data-stepper-orientation={track ? orientation : undefined} className="min-w-0">
    <ol className={track ? undefined : cn("grid min-w-0 gap-2", orientation === "horizontal" && "grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))]")}>
      {steps.map((step, index) => {
        const current = step.id === value;
        const state = step.state ?? "upcoming";
        const status = current && state === "upcoming" ? "当前步骤" : [current && "当前步骤", labels[state]].filter(Boolean).join(" · ");
        const Indicator = state === "upcoming" ? undefined : indicators[state];
        const statusId = `${baseId}-${index}`;
        const enabled = current || !!step.selectable;
        const trigger = {
          "aria-label": step.label,
          "aria-describedby": statusId,
          ref: (node: HTMLButtonElement | null) => {
            if (node) buttons.current.set(step.id, node);
            else buttons.current.delete(step.id);
          },
          onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => navigate(event, step.id),
          onClick: () => { if (!current && step.selectable) onValueChange?.(step.id); },
        };

        if (track) {
          const visibleStatus = state === "error" || state === "pending";
          const trackContent = <>
            <span aria-hidden="true" data-slot="stepper-marker">
              {Indicator ? <Indicator /> : current ? <span data-slot="stepper-current-dot" /> : index + 1}
            </span>
            <span data-slot="stepper-copy">
              <span data-slot="stepper-label">{step.label}</span>
              <span id={statusId} data-slot="stepper-description">
                <span data-slot="stepper-status" className={visibleStatus ? undefined : "sr-only"}>
                  {visibleStatus ? <>{current && <span className="sr-only">当前步骤 · </span>}{labels[state]}</> : status}
                </span>
                {step.description && <span>{step.description}</span>}
              </span>
            </span>
          </>;
          return <li key={step.id} aria-current={current ? "step" : undefined} data-state={state}>
            {onValueChange && enabled ? <button type="button" data-slot="stepper-step" {...trigger}>{trackContent}</button>
              : <div data-slot="stepper-step">{trackContent}</div>}
          </li>;
        }

        const content = <>
          <span aria-hidden="true" className={cn("grid size-7 shrink-0 place-items-center rounded-full border border-border tabular-nums",
            current && "border-info-border bg-info text-info-foreground", state === "error" && "text-destructive-foreground")}>
            {Indicator ? <Indicator /> : index + 1}
          </span>
          <span className="grid min-w-0 text-start">
            <span className="wrap-anywhere font-medium">{step.label}</span>
            <span id={statusId} className="wrap-anywhere text-ui-meta text-muted-foreground">{status}{step.description && ` · ${step.description}`}</span>
          </span>
        </>;
        return <li key={step.id} aria-current={current ? "step" : undefined} data-state={state} className="min-w-0">
          {onValueChange ? <Button type="button" variant={current ? "secondary" : "ghost"} size="sm" {...trigger}
            className="h-full w-full justify-start whitespace-normal px-2 py-1.5" disabled={!enabled}>{content}</Button>
            : <div className="flex items-center gap-2 px-2 py-1.5">{content}</div>}
        </li>;
      })}
    </ol>
  </nav>;
}
