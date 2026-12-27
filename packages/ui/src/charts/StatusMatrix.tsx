"use client";

import { useState, type KeyboardEvent } from "react";
import { cn } from "../cn.js";
import { NumericText } from "../typography.js";

const fills = {
  neutral: "bg-muted text-muted-foreground",
  info: "bg-info text-info-foreground",
  warning: "bg-warning text-warning-foreground",
  danger: "bg-error-surface text-error-foreground",
  success: "bg-success text-success-foreground",
};

export interface MatrixStatus {
  id: string;
  label: string;
  /** A short non-color cue, also shown beside the legend label. */
  symbol: string;
  tone: keyof typeof fills;
}
export interface StatusMatrixItem {
  id: string;
  /** Visible identifier, kept in source order. */
  code: string;
  label: string;
  status: string;
  disabled?: boolean;
}
export interface StatusMatrixProps {
  ariaLabel: string;
  statuses: readonly MatrixStatus[];
  items: readonly StatusMatrixItem[];
  selectedId?: string;
  onSelect?: (id: string) => void;
  className?: string;
}

// Arrow keys move focus only. Enter or Space opens the item via native activation.
function navigate(event: KeyboardEvent<HTMLButtonElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
  const origin = event.currentTarget;
  const list = origin.parentElement?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
  if (!list) return;
  const cells = Array.from(list);
  const at = cells.indexOf(origin);
  const rtl = getComputedStyle(origin).direction === "rtl";
  let target: HTMLButtonElement | undefined;
  switch (event.key) {
    case "Home": target = cells[0]; break;
    case "End": target = cells.at(-1); break;
    case "ArrowLeft": target = cells[at + (rtl ? 1 : -1)]; break;
    case "ArrowRight": target = cells[at + (rtl ? -1 : 1)]; break;
    case "ArrowUp":
    case "ArrowDown": {
      const candidates = event.key === "ArrowUp" ? cells.slice(0, at).reverse() : cells.slice(at + 1);
      target = candidates.find(cell => cell.offsetLeft === origin.offsetLeft);
      break;
    }
    default: return;
  }
  event.preventDefault();
  target?.focus();
}

export function StatusMatrix({ ariaLabel, statuses, items, selectedId, onSelect, className }: StatusMatrixProps) {
  const [focused, setFocused] = useState<string>();
  const groups = new Map(statuses.map(status => [status.id, { ...status, count: 0 }]));
  const ids = new Set<string>();
  for (const item of items) {
    const group = groups.get(item.status);
    if (!group || !item.id || ids.has(item.id) || groups.size !== statuses.length) {
      return <div data-slot="status-matrix" role="status">{ariaLabel} · 请核对对象和状态标识</div>;
    }
    group.count++;
    ids.add(item.id);
  }
  if (!items.length) return <div data-slot="status-matrix" role="status">{ariaLabel} · 暂无数据</div>;
  const entry = items.find(item => item.id === focused && !item.disabled)
    ?? items.find(item => item.id === selectedId && !item.disabled) ?? items.find(item => !item.disabled);
  return (
    <div role="group" aria-label={ariaLabel} data-slot="status-matrix" className={cn("grid min-w-0 gap-3", className)}>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,3.25rem),1fr))] gap-1.5">
        {items.map(item => {
          const group = groups.get(item.status)!;
          const selected = selectedId === item.id;
          const label = [item.code, item.label, group.label].join(" · ");
          const style = cn("flex min-h-10 min-w-0 flex-wrap items-center justify-center gap-1 rounded-md px-1 py-1 text-ui-meta wrap-anywhere",
            fills[group.tone], selected && "ring-2 ring-foreground", item.disabled && "line-through");
          const text = <><NumericText className="text-inherit">{item.code}</NumericText>
            <span aria-hidden="true" className="font-semibold">{group.symbol}</span></>;
          return onSelect ? (
            <button type="button" key={item.id} data-status-id={item.id} data-status={item.status}
              disabled={item.disabled} aria-pressed={selected} aria-label={label}
              tabIndex={entry?.id === item.id ? 0 : -1}
              onFocus={() => setFocused(item.id)} onBlur={() => setFocused(undefined)}
              onKeyDown={navigate} onClick={() => onSelect(item.id)}
              className={cn(style, "cursor-pointer enabled:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed")}>
              {text}
            </button>
          ) : <span key={item.id} role="img" data-status-id={item.id} data-status={item.status} aria-label={label} className={style}>{text}</span>;
        })}
      </div>
      <ul aria-label="状态分布" className="m-0 flex list-none flex-wrap gap-x-4 gap-y-2 p-0 text-ui-meta">
        {Array.from(groups.values(), group => (
          <li key={group.id} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={cn("grid size-5 place-items-center rounded-sm font-semibold", fills[group.tone])}>{group.symbol}</span>
            {group.label}<NumericText>{group.count}</NumericText>
          </li>
        ))}
      </ul>
    </div>
  );
}
