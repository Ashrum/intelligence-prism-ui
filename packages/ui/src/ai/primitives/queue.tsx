"use client";

import { ListTodo } from "lucide-react";
import { ArrowUp, ChevronDown, CirclePause, Clock3, CornerDownLeft, Lock, Pencil, Play, Trash2 } from "../../icons.js";
import { Spinner } from "../../coss/spinner.js";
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

const statusIcons = { queued: Clock3, sending: Spinner, paused: CirclePause, locked: Lock };

function QueueStatus({ status, reason, unavailable }: { status: QueueItem["status"]; reason?: string; unavailable?: boolean }) {
  const Icon = statusIcons[status];
  const description = [statusLabels[status], reason].filter(Boolean).join(" · ");
  return <Tooltip>
    <TooltipTrigger render={<span role="img" aria-label={description} tabIndex={0} data-queue-indicator={status}
      className={cn("inline-flex size-7 shrink-0 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-ring",
        status === "paused" || unavailable ? "text-warning-text" : "text-muted-foreground")} />}>
      <Icon className="size-4" aria-hidden="true" />
      <span className="sr-only">{description}</span>
    </TooltipTrigger>
    <TooltipPopup side="top" className="max-w-xs whitespace-normal wrap-anywhere">{description}</TooltipPopup>
  </Tooltip>;
}

function QueueAction({ label, icon: Icon, disabled, destructive, onClick }: {
  label: string; icon: typeof Play; disabled?: boolean; destructive?: boolean; onClick: () => void;
}) {
  return <Tooltip>
    <TooltipTrigger render={<Button type="button" size="icon-xs" variant="ghost" aria-label={label}
      className={cn("text-muted-foreground", destructive ? "hover:text-destructive-foreground" : "hover:text-foreground")}
      disabled={disabled} onClick={onClick} />}>
      <Icon className="size-3.5" />
    </TooltipTrigger>
    <TooltipPopup side="top">{label}</TooltipPopup>
  </Tooltip>;
}

function QueueRow({ message, children, onSend, onEdit, onRemove, disabled = false, stopping = false, focusEditor }:
  QueueActions & { message: ComposerQueuedMessage; children?: ReactNode }) {
  const { id, status, scopeUnavailable } = message;
  const actions = queueActions(message, disabled, stopping);
  const text = scopeUnavailable ? "原范围暂不可用" : message.text;
  const removeLabel = message.onWithdraw ? "撤回待发消息" : "删除待发消息";
  return <li data-queue-status={status} className="flex min-h-7 min-w-0 items-center gap-(--ole-spacing-4)">
    {status && <QueueStatus key={scopeUnavailable ? "redacted" : "available"} status={status}
      unavailable={scopeUnavailable} reason={scopeUnavailable ? undefined : message.statusReason} />}
    {!scopeUnavailable && message.scopeLabel && <Badge size="sm" variant="outline" className="max-w-1/4" title={message.scopeLabel}>
      <span className="truncate">{message.scopeLabel}</span>
    </Badge>}
    <span className="min-w-0 flex-1 truncate text-sm text-foreground" title={text}>{text}</span>
    <div className="flex shrink-0 items-center gap-0.5">
      {status === "paused" && message.onResume && !scopeUnavailable &&
        <QueueAction label="继续发送" icon={Play} disabled={!actions.resume} onClick={() => message.onResume?.(id)} />}
      {status === "queued" && message.onSteer && !scopeUnavailable &&
        <QueueAction label="立即发送" icon={CornerDownLeft} disabled={!actions.send || message.steerDisabled}
          onClick={() => message.onSteer?.(id)} />}
      {onSend && !scopeUnavailable && (!status || status === "queued") &&
        <QueueAction label={status === "queued" && message.onSteer ? "单独发送" : "立即发送"} icon={ArrowUp} disabled={!actions.send} onClick={() => { focusEditor?.(); onSend(message); }} />}
      {!scopeUnavailable && (message.onEdit || onEdit) &&
        <QueueAction label="编辑待发消息" icon={Pencil} disabled={!actions.edit} onClick={() => {
          if (message.onEdit) message.onEdit(id);
          else { onEdit?.(message); focusEditor?.(); }
        }} />}
      {(message.onWithdraw || onRemove) &&
        <QueueAction label={removeLabel} icon={Trash2} destructive disabled={!actions.withdraw} onClick={() => {
          focusEditor?.();
          if (message.onWithdraw) message.onWithdraw(id);
          else onRemove?.(message);
        }} />}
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
        <QueueRow {...props} message={first}>
          {rest.length > 0 && <CollapsibleTrigger aria-label={`其余 ${rest.length} 条待发消息`}
            render={<Button type="button" size="icon-xs" variant="ghost" />}>
            <ChevronDown aria-hidden="true" className="in-data-panel-open:rotate-180" />
          </CollapsibleTrigger>}
        </QueueRow>
      </ul>
    </div>
    {rest.length > 0 && <CollapsiblePanel className="motion-reduce:transition-none">
      <ul role="list" aria-label="其余待发消息" className="max-h-40 overflow-y-auto overscroll-contain">
        {rest.map(message => <QueueRow key={message.id} {...props} message={message} />)}
      </ul>
    </CollapsiblePanel>}
  </Collapsible>;
}
