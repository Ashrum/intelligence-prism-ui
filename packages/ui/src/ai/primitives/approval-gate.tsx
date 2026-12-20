"use client";

import { TraceDetail } from "./trace-context.js";
import { readable, type ProjectionAccess } from "./access.js";
import { useContext, useId, useRef, useState, type ComponentProps, type ReactNode, type RefObject } from "react";
import { cn } from "../../cn.js";
import {
  AlertDialog, AlertDialogClose, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogPopup, AlertDialogTitle,
} from "../../coss/alert-dialog.js";
import { Button, type ButtonProps } from "../../coss/button.js";
import { Textarea } from "../../coss/textarea.js";
import type { AgentConfirmation, AgentConfirmationIdentity, AgentToolCallIdentity } from "../agent-contract.js";
import { Trace } from "./trace.js";
import { ConfirmationFrame, ToolDecisionRow, toolDecisionMatches, type AiStateTone, type ConfirmationProps } from "../presentation.js";
import { AiMotionMatrix } from "./ai-motion-matrix.js";
import type { AiMotionMatrixState } from "./ai-motion-matrix-frame.js";

export type ApprovalGateState = AgentConfirmation["state"] | "accepted" | "rejected" | "unknown" | "stale";

export interface ApprovalDecision {
  readonly id: string;
  readonly label: string;
  readonly intent: "primary" | "secondary" | "destructive";
  readonly requiresReason?: boolean;
}

export interface BlastRadiusItem {
  readonly id: string;
  readonly target: string;
  readonly effect: string;
  readonly severity: "info" | "caution" | "critical";
}

export interface ApprovalGateIntent {
  readonly id: string;
  readonly target?: AgentConfirmationIdentity;
  readonly reason?: string;
}

export interface ApprovalGateProps extends ProjectionAccess {
  /** Only for an explicitly bound tool approval. */
  toolCall?: AgentToolCallIdentity;
  title: ReactNode;
  state: ApprovalGateState;
  statusLabel?: ReactNode;
  target?: AgentConfirmationIdentity;
  decisions?: readonly ApprovalDecision[];
  blastRadius?: readonly BlastRadiusItem[];
  details?: ReactNode;
  onDecision?: (intent: ApprovalGateIntent) => void;
  /** Retries the last confirmed failure. The host retains the original intent and receipt identity. */
  onRetry?: () => void;
  onCheckReceipt?: () => void;
  onWithdraw?: () => void;
  confirmDestructive?: boolean;
  destructiveConfirmation?: (decision: ApprovalDecision) => {
    title?: string;
    description?: string;
    confirmLabel?: string;
  };
  reasonLabel?: string;
  announcement?: ConfirmationProps["announcement"];
  children?: ReactNode;
  className?: string;
}

export type ApprovalGateDiffProps = Omit<ComponentProps<"div">, "title"> & { title?: ReactNode };
export type ApprovalGateBlastRadiusProps = Omit<ApprovalGateDiffProps, "children"> & { items: readonly BlastRadiusItem[] };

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
  unavailable: { label: "权限已撤回", tone: "neutral" },
  "not-accepted": { label: "尚未受理", tone: "warning" },
  uncertain: { label: "回执待核对", tone: "warning" },
  checking: { label: "正在核对", tone: "info" },
  withdrawing: { label: "正在撤回", tone: "info" },
  stopped: { label: "已停止", tone: "neutral" },
};

const severities = {
  info: { label: "提示", className: "text-info-text" },
  caution: { label: "注意", className: "text-warning-text" },
  critical: { label: "关键", className: "text-destructive-foreground" },
};

const decisionVariants: Record<ApprovalDecision["intent"], ButtonProps["variant"]> = {
  primary: "default", secondary: "ghost", destructive: "destructive-outline",
};

const actionFocus = "focus-visible:ring-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring";

function Diff({ title, className, children, ...props }: ApprovalGateDiffProps) {
  if (children == null || typeof children === "boolean") return null;
  return <div data-slot="ai-approval-diff" className={cn("grid min-w-0 gap-1 rounded-[10px] bg-muted/60 px-3 py-2", className)} {...props}>
    {title != null && <div className="font-medium text-foreground">{title}</div>}
    {children}
  </div>;
}

function BlastRadius({ items, title = "影响范围", className, ...props }: ApprovalGateBlastRadiusProps) {
  if (!items.length) return null;
  return <div data-slot="ai-approval-blast-radius" className={cn("grid min-w-0 gap-1", className)} {...props}>
    {title != null && <div className="font-medium text-foreground">{title}</div>}
    <ul role="list" className="grid min-w-0 gap-1.5">
      {items.map(({ id, target, effect, severity }) => <li key={id} className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <span className={cn("text-ui-hint", severities[severity].className)}>{severities[severity].label}</span>
        <span className="font-medium text-foreground">{target}</span>
        <span>{effect}</span>
      </li>)}
    </ul>
  </div>;
}

export function nextApprovalDecisionStep(
  decision: ApprovalDecision, confirmDestructive: boolean, reason: string, confirmed: boolean,
) {
  if (decision.requiresReason && !reason.trim()) return "reason";
  if (decision.intent === "destructive" && confirmDestructive && !confirmed) return "confirm";
  return "submit";
}

function ApprovalDecisions({
  decisions = [], target, onDecision, confirmDestructive = true, destructiveConfirmation,
  reasonLabel = "处理理由（必填）", gateRef,
}: Pick<ApprovalGateProps, "decisions" | "target" | "onDecision" | "confirmDestructive" | "destructiveConfirmation" | "reasonLabel"> & {
  gateRef: RefObject<HTMLElement | null>;
}) {
  const [selectedId, setSelectedId] = useState<string>();
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const chosenFrom = useRef<HTMLButtonElement>(null);
  const confirmationFrom = useRef<HTMLButtonElement>(null);
  const reasonId = useId();
  const selected = decisions.find(({ id }) => id === selectedId);
  const dialogOpen = confirming && selected?.intent === "destructive" && confirmDestructive;
  const dialog = dialogOpen && selected ? destructiveConfirmation?.(selected) : undefined;
  if (!decisions.length) return null;

  function reset() {
    setSelectedId(undefined);
    setReason("");
    setConfirming(false);
  }

  function advance(decision: ApprovalDecision, value: string, confirmed = false) {
    const step = nextApprovalDecisionStep(decision, confirmDestructive, value, confirmed);
    if (step === "reason" || step === "confirm") {
      setSelectedId(decision.id);
      setConfirming(step === "confirm");
      return;
    }
    const trimmedReason = value.trim();
    reset();
    if (!confirmed) gateRef.current?.focus({ preventScroll: true });
    onDecision?.({ id: decision.id, ...(target && { target }), ...(trimmedReason && { reason: trimmedReason }) });
  }

  return <div data-slot="ai-approval-actions" className="grid min-w-0 gap-2">
    <div className="flex min-w-0 flex-wrap justify-end gap-2">
      {decisions.map((decision) => <Button key={decision.id} type="button" size="sm"
        className={cn(actionFocus, decision.intent === "destructive" && "not-aria-disabled:data-pressed:border-border")}
        variant={decisionVariants[decision.intent]} data-decision-id={decision.id}
        aria-expanded={decision.requiresReason ? selected?.id === decision.id : undefined}
        aria-controls={decision.requiresReason && selected?.id === decision.id ? reasonId : undefined}
        aria-haspopup={decision.intent === "destructive" && confirmDestructive && !decision.requiresReason ? "dialog" : undefined}
        onClick={(event) => {
          chosenFrom.current = event.currentTarget;
          confirmationFrom.current = event.currentTarget;
          setReason("");
          advance(decision, "");
        }}>{decision.label}</Button>)}
    </div>
    {selected?.requiresReason && <div className="grid min-w-0 gap-2">
      <label htmlFor={reasonId} className="text-ui-hint text-muted-foreground">{reasonLabel}</label>
      <Textarea key={selected.id} autoFocus
        id={reasonId} size="sm" rows={2} required value={reason}
        className="[&_textarea]:min-h-14 [&_textarea]:text-sm"
        onChange={(event) => setReason(event.currentTarget.value)} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" className={actionFocus} onClick={() => {
          reset();
          chosenFrom.current?.focus({ preventScroll: true });
        }}>取消</Button>
        <Button type="button" size="sm" className={actionFocus} disabled={!reason.trim()}
          aria-haspopup={selected.intent === "destructive" && confirmDestructive ? "dialog" : undefined}
          onClick={(event) => {
            confirmationFrom.current = event.currentTarget;
            advance(selected, reason);
          }}>确认{selected.label}</Button>
      </div>
    </div>}
    <AlertDialog open={dialogOpen} onOpenChange={(next) => {
      setConfirming(next);
      if (!next && !selected?.requiresReason) reset();
    }}>
      <AlertDialogPopup finalFocus={() => confirmationFrom.current?.isConnected ? confirmationFrom.current : gateRef.current ?? false}>
        <AlertDialogHeader>
          <AlertDialogTitle>{dialog?.title ?? "确认此决定？"}</AlertDialogTitle>
          <AlertDialogDescription>{dialog?.description ?? selected?.label}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter variant="bare">
          <AlertDialogClose render={<Button type="button" size="sm" variant="outline" className={actionFocus} />}>取消</AlertDialogClose>
          <Button type="button" size="sm" variant="destructive" className={actionFocus} onClick={() => {
            if (dialogOpen && selected) {
              confirmationFrom.current = null;
              advance(selected, reason, true);
            }
          }}>{dialog?.confirmLabel ?? "确认"}</Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  </div>;
}

function ApprovalGateView({
  title, state, statusLabel, target, toolCall, decisions, blastRadius, details, onDecision, onRetry,
  onCheckReceipt, onWithdraw, confirmDestructive, destructiveConfirmation, reasonLabel, announcement, children, className,
}: ApprovalGateProps) {
  const gateRef = useRef<HTMLElement>(null);
  const nested = useContext(TraceDetail);
  const { label, tone } = states[state];
  const busy = state === "submitting" || state === "checking" || state === "withdrawing";
  const retry = state === "failed" && onRetry;
  const check = (state === "uncertain" || state === "unknown") && onCheckReceipt;
  const withdraw = (state === "approved" || state === "accepted" || state === "denied" || state === "rejected") && onWithdraw;
  const choose = onDecision && (state === "pending" || state === "not-accepted" || (state === "failed" && !retry));
  const recovery = retry || check || withdraw;
  const recoveryLabel = retry ? "重试" : check ? "核对回执" : "撤回决定";
  const hasDetails = details != null && typeof details !== "boolean";
  const matrixState: AiMotionMatrixState | undefined = busy ? "analyzing"
    : state === "pending" || state === "not-accepted" || state === "uncertain" || state === "unknown" ? "awaiting_human"
    : undefined;
  const headingTitle = matrixState && !nested
    ? <span className="inline-flex items-center gap-2"><AiMotionMatrix state={matrixState} size="sm" shape="rounded" /><span>{title}</span></span>
    : title;

  const actions = choose ? <ApprovalDecisions key={state} decisions={decisions} target={target} onDecision={onDecision}
      gateRef={gateRef} confirmDestructive={confirmDestructive} destructiveConfirmation={destructiveConfirmation} reasonLabel={reasonLabel} />
      : recovery ? <div data-slot="ai-approval-actions" className="flex justify-end">
        <Button type="button" size="sm" variant="outline" className={actionFocus} onClick={() => {
          gateRef.current?.focus({ preventScroll: true });
          recovery();
        }}>{recoveryLabel}</Button>
      </div> : undefined;
  const approved = state === "approved" || state === "accepted";
  if ((approved || state === "denied" || state === "rejected") && toolDecisionMatches(target, toolCall)) {
    return <ToolDecisionRow title={title} approved={approved} actions={actions} />;
  }

  return <ConfirmationFrame ref={gateRef} tabIndex={-1} data-slot="ai-approval-gate" data-state={state}
    title={headingTitle} statusLabel={statusLabel ?? label} tone={tone} announcement={announcement} busy={busy} className={className}
    actions={actions}>
    <div className="grid min-w-0 gap-2">
      {(state !== "unavailable" || typeof children === "string") && children}
      {state !== "unavailable" && (hasDetails || !!blastRadius?.length) && <Trace title="查看变更与影响范围" detailAppearance="rail">
        <div className="grid min-w-0 gap-3">
          {details}
          {blastRadius && <BlastRadius items={blastRadius} />}
        </div>
      </Trace>}
    </div>
  </ConfirmationFrame>;
}

function ApprovalGateRoot(props: ApprovalGateProps) {
  if (!readable(props)) return <div data-slot="ai-approval-gate">审批不可用</div>;
  const target = props.target;
  const key = JSON.stringify([props.scopeKey, target?.run.conversationId, target?.run.branchId, target?.run.runId,
    target?.confirmationId, target?.version, props.toolCall?.attempt.attemptId, props.toolCall?.toolCallId]);
  return <ApprovalGateView key={key} {...props} />;
}

export const ApprovalGate = Object.assign(ApprovalGateRoot, { Diff, BlastRadius });
