"use client";

import { ChevronDown, Wrench } from "lucide-react";
import { useState, type ComponentProps, type ReactNode, type Ref } from "react";
import { cn } from "../cn.js";
import { Badge, type BadgeProps } from "../coss/badge.js";
import { Button } from "../coss/button.js";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../coss/collapsible.js";
import { Popover, PopoverPopup, PopoverTrigger } from "../coss/popover.js";

export type AiStateTone = "neutral" | "ai" | "info" | "success" | "warning" | "error";

const toneVariants: Record<AiStateTone, BadgeProps["variant"]> = {
  neutral: "secondary", ai: "ai-suggested", info: "info", success: "success",
  warning: "warning", error: "error",
};

export interface AiStateChipProps extends Omit<BadgeProps, "variant"> {
  tone?: AiStateTone;
}

export function AiStateChip({ tone = "neutral", ...props }: AiStateChipProps) {
  return <Badge data-slot="ai-state-chip" variant={toneVariants[tone]} {...props} />;
}

// Message row and slots adapted from shadcn Base Message (MIT).
export interface MessageProps extends ComponentProps<"article"> {
  align?: "start" | "end";
  author?: ReactNode;
  avatar?: ReactNode;
  footer?: ReactNode;
}

export function Message({ align = "start", author, avatar, footer, children, className, ...props }: MessageProps) {
  return (
    <article data-slot="ai-message" data-align={align} className={cn(
      "group/message flex min-w-0 items-end gap-2.5 data-[align=end]:flex-row-reverse",
      className,
    )} {...props}>
      {avatar && <div className="shrink-0" data-slot="ai-message-avatar">{avatar}</div>}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 group-data-[align=end]/message:items-end">
        {author && <header className="min-w-0 wrap-anywhere text-sm font-medium text-muted-foreground">{author}</header>}
        <div data-slot="ai-message-body" className="min-w-0 max-w-full wrap-anywhere group-data-[align=end]/message:rounded-lg group-data-[align=end]/message:bg-muted group-data-[align=end]/message:px-3 group-data-[align=end]/message:py-2">
          {children}
        </div>
        {footer && <footer className="flex max-w-full min-w-0 flex-wrap items-center gap-2">{footer}</footer>}
      </div>
    </article>
  );
}

export interface TraceProps {
  title: ReactNode;
  children?: ReactNode;
  icon?: ReactNode;
  status?: ReactNode;
  actions?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

// Retain the single focusable disclosure row from the shadcn Base Trace recipe.
export function Trace({ title, icon, status, actions, children, open, defaultOpen, onOpenChange, className }: TraceProps) {
  const summary = <>
    {icon && <span aria-hidden="true" className="shrink-0 [&_svg]:size-4">{icon}</span>}
    <span className="min-w-0 flex-1 wrap-anywhere">{title}</span>
    {status}
  </>;
  return (
    <Collapsible data-slot="ai-trace" className={cn("min-w-0 rounded-lg border border-border bg-card", className)}
      open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <div className="flex min-w-0 items-center gap-1.5 p-1.5">
        {children == null
          ? <div className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1 text-sm">{summary}</div>
          : <CollapsibleTrigger render={<Button variant="ghost" size="sm" />} data-slot="ai-trace-trigger"
              className="group/trace h-auto min-h-8 min-w-0 flex-1 justify-start gap-2 px-2 py-1 text-start whitespace-normal">
              {summary}
              <ChevronDown aria-hidden="true" className="shrink-0 transition-transform group-aria-expanded/trace:rotate-180 motion-reduce:transition-none" />
            </CollapsibleTrigger>}
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
      {children != null && <CollapsiblePanel className="motion-reduce:transition-none">
        <div className="min-w-0 border-t border-border px-3 py-2.5 text-sm">{children}</div>
      </CollapsiblePanel>}
    </Collapsible>
  );
}

export interface ToolProps extends Omit<TraceProps, "status"> {
  state?: { label: ReactNode; tone?: AiStateTone };
}

export function Tool({ icon = <Wrench />, state, ...props }: ToolProps) {
  return <div data-slot="ai-tool" className="min-w-0">
    <Trace icon={icon} status={state && <AiStateChip tone={state.tone}>{state.label}</AiStateChip>} {...props} />
  </div>;
}

export type ConfirmationDecision = "approve" | "deny";
export type ConfirmationState = "pending" | "submitting" | "approved" | "denied" | "failed" | "unavailable";

export interface ConfirmationProps {
  title: ReactNode;
  children?: ReactNode;
  state: ConfirmationState;
  statusLabel: ReactNode;
  onDecision: (decision: ConfirmationDecision) => void;
  approveLabel?: string;
  denyLabel?: string;
  className?: string;
}

const decisionTones: Record<ConfirmationState, AiStateTone> = {
  pending: "warning", submitting: "info", approved: "success", denied: "neutral",
  failed: "error", unavailable: "neutral",
};

export function Confirmation({ title, children, state, statusLabel, onDecision,
  approveLabel = "批准", denyLabel = "拒绝", className,
}: ConfirmationProps) {
  const actionable = state === "pending" || state === "failed";
  const showActions = actionable || state === "submitting";
  return (
    <section data-slot="ai-confirmation" aria-busy={state === "submitting"} className={cn("grid min-w-0 gap-2 rounded-lg border border-border bg-card p-3", className)}>
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <h3 className="min-w-0 wrap-anywhere font-medium">{title}</h3>
        <AiStateChip role="status" tone={decisionTones[state]}>{statusLabel}</AiStateChip>
      </header>
      {children && <div className="min-w-0 wrap-anywhere text-sm text-muted-foreground">{children}</div>}
      {showActions && <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" size="sm" disabled={!actionable} onClick={() => onDecision("deny")}>{denyLabel}</Button>
        <Button type="button" size="sm" disabled={!actionable} onClick={() => onDecision("approve")}>{approveLabel}</Button>
      </div>}
    </section>
  );
}

export interface InlineCitationProps {
  ref?: Ref<HTMLButtonElement>;
  label: ReactNode;
  preview?: ReactNode;
  onOpen?: () => void;
  disabled?: boolean;
  portalReady?: boolean;
  openLabel?: string;
  className?: string;
}

export function InlineCitation({ ref, label, preview, onOpen, disabled, portalReady, openLabel = "打开引用", className }: InlineCitationProps) {
  const [open, setOpen] = useState(false);
  const classes = cn("inline-flex h-auto min-h-6 max-w-full min-w-0 align-baseline wrap-anywhere whitespace-normal", className);
  if (preview == null || !portalReady || disabled) {
    return <Button ref={ref} data-slot="ai-inline-citation" type="button" variant="outline" size="xs" className={classes}
      disabled={disabled || !onOpen} onClick={onOpen}>{label}</Button>;
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger ref={ref} data-slot="ai-inline-citation" render={<Button type="button" variant="outline" size="xs" className={classes} />}>
        {label}
      </PopoverTrigger>
      <PopoverPopup align="start" className="w-72 max-w-(--available-width) gap-2 wrap-anywhere">
        <div className="text-sm">{preview}</div>
        {onOpen && <Button type="button" variant="outline" size="sm" onClick={() => { setOpen(false); onOpen(); }}>{openLabel}</Button>}
      </PopoverPopup>
    </Popover>
  );
}

export interface CodeBlockProps {
  code: string;
  language?: string;
  highlighted?: ReactNode;
  onCopy?: (code: string) => void;
  copyLabel?: string;
  className?: string;
}

export function CodeBlock({ code, language, highlighted, onCopy, copyLabel = "复制代码", className }: CodeBlockProps) {
  return (
    <figure data-slot="ai-code-block" className={cn("min-w-0 max-w-full overflow-hidden rounded-lg border border-border bg-muted", className)}>
      {(language || onCopy) && <figcaption className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-1.5 text-xs text-muted-foreground">
        {language && <span className="min-w-0 wrap-anywhere">{language}</span>}
        {onCopy && <Button type="button" size="xs" variant="ghost" className="ms-auto" onClick={() => onCopy(code)}>{copyLabel}</Button>}
      </figcaption>}
      <pre tabIndex={0} aria-label={language ? `${language} 代码` : "代码"}
        className="min-w-0 overflow-x-auto overscroll-x-contain px-3 py-2.5 font-mono text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
        <code>{highlighted ?? code}</code>
      </pre>
    </figure>
  );
}
