"use client";

import { createContext, useContext, useId, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "../../cn.js";
import {
  AlertDialog, AlertDialogClose, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogPopup,
  AlertDialogTitle, AlertDialogTrigger,
} from "../../coss/alert-dialog.js";
import { Badge, type BadgeProps } from "../../coss/badge.js";
import { Button, type ButtonProps } from "../../coss/button.js";
import { Textarea } from "../../coss/textarea.js";
import type { AgentConfirmation, AgentConfirmationIdentity } from "../agent-contract.js";
import type { ApprovalDecision, BlastRadiusItem } from "../contracts.js";
import { ConfirmationFrame, type AiStateTone, type ConfirmationProps } from "../presentation.js";

export type ApprovalGateState = AgentConfirmation["state"] | "accepted" | "rejected" | "unknown" | "stale";

export interface ApprovalGateIntent {
  readonly id: string;
  readonly target?: AgentConfirmationIdentity;
  readonly reason?: string;
}

export interface ApprovalGateProps {
  title: ReactNode;
  state: ApprovalGateState;
  statusLabel?: ReactNode;
  target?: AgentConfirmationIdentity;
  decisions?: readonly ApprovalDecision[];
  blastRadius?: readonly BlastRadiusItem[];
  onDecision?: (intent: ApprovalGateIntent) => void;
  confirmDestructive?: boolean;
  /** Overrides the text for a decision that requires destructive confirmation. */
  destructiveConfirmation?: (decision: ApprovalDecision) => {
    title?: string;
    description?: string;
    confirmLabel?: string;
  } | undefined;
  reasonLabel?: string;
  announcement?: ConfirmationProps["announcement"];
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export type ApprovalGateDiffProps = Omit<ComponentProps<"div">, "title"> & { title?: ReactNode };
export type ApprovalGateBlastRadiusProps = Omit<ComponentProps<"div">, "title" | "children"> & {
  items: readonly BlastRadiusItem[];
  title?: ReactNode;
};

const states: Record<ApprovalGateState, { label: string; tone: AiStateTone }> = {
  pending: { label: "待审批", tone: "warning" },
  submitting: { label: "正在提交", tone: "info" },
  accepted: { label: "已批准", tone: "success" },
  approved: { label: "已批准", tone: "success" },
  rejected: { label: "已拒绝", tone: "neutral" },
  denied: { label: "已拒绝", tone: "neutral" },
  unknown: { label: "回执待核对", tone: "warning" },
  stale: { label: "版本已过期", tone: "warning" },
  failed: { label: "提交失败", tone: "error" },
  unavailable: { label: "审批不可用", tone: "neutral" },
  "not-accepted": { label: "尚未受理", tone: "warning" },
  uncertain: { label: "回执待核对", tone: "warning" },
  checking: { label: "正在核对", tone: "info" },
  withdrawing: { label: "正在撤回", tone: "info" },
  stopped: { label: "已停止", tone: "neutral" },
};

const severities: Record<BlastRadiusItem["severity"], { label: string; variant: BadgeProps["variant"] }> = {
  info: { label: "提示", variant: "info" },
  caution: { label: "注意", variant: "warning" },
  critical: { label: "关键", variant: "error" },
};

const actionVariants: Record<ApprovalDecision["intent"], ButtonProps["variant"]> = {
  primary: "default", secondary: "outline", destructive: "destructive",
};

function Diff({ title, className, children, ...props }: ApprovalGateDiffProps) {
  if (children == null || typeof children === "boolean") return null;
  return <div data-slot="ai-approval-diff" className={cn("grid min-w-0 gap-1 rounded-md border border-border bg-muted p-2 wrap-anywhere", className)} {...props}>
    {title != null && <div className="font-medium text-foreground">{title}</div>}
    {children}
  </div>;
}

function BlastRadius({ items, title = "影响范围", className, ...props }: ApprovalGateBlastRadiusProps) {
  if (!items.length) return null;
  return <div data-slot="ai-approval-blast-radius" className={cn("grid min-w-0 gap-1", className)} {...props}>
    {title != null && <div className="text-ui-body font-medium text-foreground">{title}</div>}
    <ul role="list" className="grid min-w-0 list-none gap-1">
      {items.map(({ id, target, effect, severity }) => <li key={id}
        className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 wrap-anywhere">
        <Badge variant={severities[severity].variant}>{severities[severity].label}</Badge>
        <span className="font-medium text-foreground">{target}</span>
        <span>{effect}</span>
      </li>)}
    </ul>
  </div>;
}

interface ApprovalContextValue {
  decisions: readonly ApprovalDecision[];
  actionable: boolean;
  busy: boolean;
  confirmDestructive?: boolean;
  destructiveConfirmation?: ApprovalGateProps["destructiveConfirmation"];
  reasonLabel: string;
  decide: (decision: ApprovalDecision, reason: string) => void;
}

const ApprovalContext = createContext<ApprovalContextValue | null>(null);

function DecisionButton({
  decision, disabled, confirmDestructive, destructiveConfirmation, onChoose,
}: {
  decision: ApprovalDecision;
  disabled: boolean;
  confirmDestructive?: boolean;
  destructiveConfirmation?: ApprovalGateProps["destructiveConfirmation"];
  onChoose: () => void;
}) {
  const [open, setOpen] = useState(false);
  const button = <Button type="button" size="sm" variant={actionVariants[decision.intent]} disabled={disabled}
    data-decision-id={decision.id}>{decision.label}</Button>;

  if (decision.intent !== "destructive" || !confirmDestructive) {
    return <Button type="button" size="sm" variant={actionVariants[decision.intent]} disabled={disabled}
      data-decision-id={decision.id} onClick={onChoose}>{decision.label}</Button>;
  }

  const confirmation = destructiveConfirmation?.(decision);
  return <AlertDialog open={open && !disabled} onOpenChange={setOpen}>
    <AlertDialogTrigger disabled={disabled} render={button} />
    <AlertDialogPopup>
      <AlertDialogHeader>
        <AlertDialogTitle>{confirmation?.title ?? "确认此决定"}</AlertDialogTitle>
        <AlertDialogDescription>{confirmation?.description ?? decision.label}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogClose render={<Button type="button" size="sm" variant="outline" />}>取消</AlertDialogClose>
        <Button type="button" size="sm" variant="destructive" disabled={disabled} onClick={() => {
          if (open && !disabled) {
            setOpen(false);
            onChoose();
          }
        }}>{confirmation?.confirmLabel ?? "确认"}</Button>
      </AlertDialogFooter>
    </AlertDialogPopup>
  </AlertDialog>;
}

function Actions({ className, ...props }: ComponentProps<"div">) {
  const gate = useContext(ApprovalContext);
  const [reason, setReason] = useState("");
  const reasonId = useId();
  if (!gate) throw new Error("ApprovalGate.Actions must be inside ApprovalGate.");
  if (!gate.decisions.length || (!gate.actionable && !gate.busy)) return null;

  const needsReason = gate.decisions.some((decision) => decision.requiresReason);
  return <div data-slot="ai-approval-actions" className={cn("grid min-w-0 gap-2 border-t border-border pt-2", className)} {...props}>
    {needsReason && <div className="grid min-w-0 gap-1">
      <label className="text-ui-hint text-muted-foreground" htmlFor={reasonId}>{gate.reasonLabel}</label>
      <Textarea id={reasonId} size="sm" value={reason} readOnly={!gate.actionable}
        onChange={(event) => setReason(event.currentTarget.value)} />
    </div>}
    <div className="flex min-w-0 flex-wrap justify-end gap-2">
      {gate.decisions.map((decision) => <DecisionButton key={decision.id} decision={decision}
        disabled={!gate.actionable || (!!decision.requiresReason && !reason.trim())}
        confirmDestructive={gate.confirmDestructive} destructiveConfirmation={gate.destructiveConfirmation}
        onChoose={() => gate.decide(decision, reason)} />)}
    </div>
  </div>;
}

function ApprovalGateView({
  title, state, statusLabel, target, decisions = [], blastRadius, onDecision, confirmDestructive, destructiveConfirmation,
  reasonLabel = "处理理由（部分决定必填）", announcement, children, actions, className,
}: ApprovalGateProps) {
  const status = states[state];
  const busy = state === "submitting" || state === "checking" || state === "withdrawing";
  const actionable = !!onDecision && (state === "pending" || state === "failed" || state === "not-accepted");
  function decide(decision: ApprovalDecision, value: string) {
    const reason = value.trim();
    if (!actionable || !decisions.includes(decision) || (decision.requiresReason && !reason)) return;
    onDecision?.({ id: decision.id, ...(target && { target }), ...(reason && { reason }) });
  }

  return <ApprovalContext.Provider value={{
    decisions, actionable, busy, confirmDestructive, destructiveConfirmation, reasonLabel, decide,
  }}>
    <ConfirmationFrame title={title} slot="ai-approval-gate" statusLabel={statusLabel ?? status.label}
      announcement={announcement} tone={status.tone} busy={busy}
      className={cn(state === "pending" && "border-s-2 border-s-warning-border", className)}
      actions={actions === undefined ? <Actions /> : actions}>
      {children}
      {blastRadius?.length ? <BlastRadius items={blastRadius} /> : null}
    </ConfirmationFrame>
  </ApprovalContext.Provider>;
}

function ApprovalGateRoot(props: ApprovalGateProps) {
  const identity = props.target;
  const key = identity && JSON.stringify([
    identity.run.conversationId, identity.run.branchId, identity.run.runId, identity.confirmationId, identity.version,
  ]);
  return <ApprovalGateView key={key} {...props} />;
}

export const ApprovalGate = Object.assign(ApprovalGateRoot, { Diff, BlastRadius, Actions });
