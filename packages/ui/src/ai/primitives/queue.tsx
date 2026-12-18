"use client";

import { ArrowUp, ChevronDown, CirclePause, ListTodo, Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../../cn.js";
import { Badge } from "../../coss/badge.js";
import { Button } from "../../coss/button.js";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../../coss/collapsible.js";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../coss/tooltip.js";
import { queueActions } from "../composer-interactions.js";
import { TraceSection } from "./trace-section.js";

export interface ComposerQueuedMessage {
  id: string;
  text: string;
  status?: "queued" | "sending" | "paused" | "locked";
  statusReason?: string;
  scopeLabel?: string;
  scopeUnavailable?: boolean;
  disabled?: boolean;
  onResume?: (id: string) => void;
  onSteer?: (id: string) => void;
  steerDisabled?: boolean;
  onEdit?: (id: string) => void;
  onWithdraw?: (id: string) => void;
}

export type QueueItem = ComposerQueuedMessage & { status: NonNullable<ComposerQueuedMessage["status"]> };

export interface QueueProps {
  items: readonly QueueItem[];
  disabled?: boolean;
  stopping?: boolean;
  className?: string;
  empty?: ReactNode;
}

interface QueueActions {
  onSend?: (message: ComposerQueuedMessage) => void;
  onEdit?: (message: ComposerQueuedMessage) => void;
  onRemove?: (message: ComposerQueuedMessage) => void;
  disabled?: boolean;
  stopping?: boolean;
  focusEditor?: () => void;
}

const statusLabels = { queued: "待发送", sending: "发送中", paused: "已暂停", locked: "已锁定" };

function QueueRow({ message, compact, children, onSend, onEdit, onRemove, disabled = false, stopping = false, focusEditor }:
  QueueActions & { message: ComposerQueuedMessage; compact?: boolean; children?: ReactNode }) {
  const { id, status, scopeUnavailable } = message;
  const actions = queueActions(message, disabled, stopping);
  const reason = scopeUnavailable ? undefined : message.statusReason;
  const text = scopeUnavailable ? "原范围暂不可用" : message.text;
  const removeLabel = message.onWithdraw ? "撤回待发消息" : "删除待发消息";
  const labels = <>
    {status && <Badge size="sm" variant={status === "paused" || scopeUnavailable ? "warning" : "secondary"} title={reason}>
      {statusLabels[status]}
      {compact && reason && <span className="sr-only">{reason}</span>}
    </Badge>}
    {!scopeUnavailable && message.scopeLabel && <Badge size="sm" variant="outline"
      className={compact ? "max-w-1/4" : "max-w-full"} title={message.scopeLabel}>
      <span className="truncate">{message.scopeLabel}</span>
    </Badge>}
  </>;
  return <li data-queue-status={status} className={cn("flex min-h-7 min-w-0 items-center",
    compact ? "flex-1 gap-(--ole-spacing-4)" : "flex-wrap gap-x-2 gap-y-1")}>
    {compact ? <>
      {labels}
      <span className="min-w-0 flex-1 truncate text-sm text-foreground" title={text}>{text}</span>
    </> : <div className="grid min-w-0 flex-1 basis-44 gap-1">
      <div className="flex min-w-0 flex-wrap items-center gap-1">{labels}</div>
      <span className="wrap-anywhere text-sm text-foreground">{text}</span>
      {reason && <span className="wrap-anywhere text-ui-hint text-muted-foreground">{reason}</span>}
    </div>}
    <div className="flex shrink-0 items-center gap-0.5">
      {status === "paused" && message.onResume && !scopeUnavailable && <Button type="button" size="xs"
        variant="outline" title={reason} disabled={!actions.resume} onClick={() => message.onResume?.(id)}>继续发送</Button>}
      {status === "queued" && message.onSteer && !scopeUnavailable && <Button type="button" size="xs"
        variant="outline" disabled={!actions.send || message.steerDisabled}
        onClick={() => message.onSteer?.(id)}>调整本轮</Button>}
      {onSend && !scopeUnavailable && (!status || status === "queued") && <Tooltip>
        <TooltipTrigger render={<Button type="button" size="icon-xs" variant="ghost" aria-label="立即发送"
          className="text-muted-foreground hover:text-foreground" disabled={!actions.send}
          onClick={() => { focusEditor?.(); onSend(message); }} />}>
          <ArrowUp aria-hidden="true" className="size-3.5" />
        </TooltipTrigger>
        <TooltipPopup side="top">立即发送</TooltipPopup>
      </Tooltip>}
      {!scopeUnavailable && (message.onEdit || onEdit) && <Tooltip>
        <TooltipTrigger render={<Button type="button" size="icon-xs" variant="ghost" aria-label="编辑待发消息"
          className="text-muted-foreground hover:text-foreground" disabled={!actions.edit}
          onClick={() => {
            if (message.onEdit) message.onEdit(id);
            else { onEdit?.(message); focusEditor?.(); }
          }} />}>
          <Pencil aria-hidden="true" className="size-3.5" />
        </TooltipTrigger>
        <TooltipPopup side="top">编辑</TooltipPopup>
      </Tooltip>}
      {(message.onWithdraw || onRemove) && <Tooltip>
        <TooltipTrigger render={<Button type="button" size="icon-xs" variant="ghost" aria-label={removeLabel}
          className="text-muted-foreground hover:text-destructive-foreground" disabled={!actions.withdraw}
          onClick={() => {
            focusEditor?.();
            if (message.onWithdraw) message.onWithdraw(id);
            else onRemove?.(message);
          }} />}>
          <Trash2 aria-hidden="true" className="size-3.5" />
        </TooltipTrigger>
        <TooltipPopup side="top">{removeLabel}</TooltipPopup>
      </Tooltip>}
      {children}
    </div>
  </li>;
}

/** The host owns the queue, delivery and all permission decisions. */
export function Queue({ items, disabled, stopping, className, empty = "暂无待发消息" }: QueueProps) {
  const active: QueueItem[] = [];
  const held: QueueItem[] = [];
  for (const item of items) {
    (item.scopeUnavailable || item.status === "paused" || item.status === "locked" ? held : active).push(item);
  }
  return <section data-slot="ai-queue" aria-label="待发队列" className={cn("grid min-w-0 gap-2 text-sm text-foreground", className)}>
    {!items.length && <div role="status" className="text-muted-foreground">{empty}</div>}
    {[
      { title: "发送队列", icon: <ListTodo />, rows: active },
      { title: "暂缓发送", icon: <CirclePause />, rows: held },
    ].map(({ title, icon, rows }) => rows.length > 0 && <TraceSection key={title} title={title} icon={icon} summary={rows.length}>
      <ul role="list" aria-label={title} className="grid min-w-0 gap-2">
        {rows.map(message => <QueueRow key={message.id} message={message} disabled={disabled} stopping={stopping} />)}
      </ul>
    </TraceSection>)}
  </section>;
}

// Preserve the compact first-row disclosure in existing Composer hosts.
export function QueueBand({ messages, ...props }: QueueActions & { messages: readonly ComposerQueuedMessage[] }) {
  const [first, ...rest] = messages;
  if (!first) return null;
  return <Collapsible data-slot="composer-queue-band" aria-label="待发队列" className="min-w-0">
    <div className="flex min-w-0 items-start gap-(--ole-spacing-8)">
      {!first.status && <span className="flex min-h-7 shrink-0 items-center text-xs font-medium text-muted-foreground tabular-nums" role="status">
        排队中 ({messages.length})
      </span>}
      <ul role="list" aria-label="待发消息" className="min-w-0 flex-1">
        <QueueRow {...props} message={first} compact>
          {rest.length > 0 && <CollapsibleTrigger aria-label={`其余 ${rest.length} 条待发消息`}
            render={<Button type="button" size="icon-xs" variant="ghost" />}>
            <ChevronDown aria-hidden="true" className="in-data-panel-open:rotate-180" />
          </CollapsibleTrigger>}
        </QueueRow>
      </ul>
    </div>
    {rest.length > 0 && <CollapsiblePanel className="motion-reduce:transition-none">
      <ul role="list" aria-label="其余待发消息" className="max-h-40 overflow-y-auto overscroll-contain">
        {rest.map(message => <QueueRow key={message.id} {...props} message={message} compact />)}
      </ul>
    </CollapsiblePanel>}
  </Collapsible>;
}
