import { Button, Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ole/ui";
import { ApprovalGate, ConfidenceBadge } from "@ole/ui/ai";
import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { ProjectEvidence } from "./agent-evidence-demo";
import { projectEvidence } from "./agent-project-flow";
import { GallerySelect } from "./gallery-select";
import { SandboxControls } from "./gallery-sandbox";
import "./agent-review-demos.css";

const checklistVersion = { id: "checklist-v1", label: "V1" } as const;

const target = {
  run: { conversationId: "project-material", branchId: "main", runId: "review-project-material" },
  confirmationId: "confirm-project-checklist",
  version: checklistVersion.id,
};

const previousChecklist = [
  "确认首期交付负责人。",
  "登记现有交付物与验收日期。",
] as const;

const proposedChecklist = [
  "确认首期交付是否只覆盖桌面核心链路。",
  "为附件上传失败保留草稿恢复步骤。",
  "确定默认发送键是否采用 Ctrl/⌘ + Enter。",
] as const;

const decisions = [
  { id: "append", label: "追加到核对清单", intent: "primary" },
  { id: "return", label: "退回补充材料", intent: "secondary", requiresReason: true },
  { id: "replace", label: "替换原清单", intent: "destructive", requiresReason: true },
] as const;

const replacementConfirmation = {
  title: "替换项目核对清单？",
  description: "将覆盖项目核对清单 " + checklistVersion.label + " 的 " + previousChecklist.length
    + " 项，替换为拟加入的 " + proposedChecklist.length + " 项。",
  confirmLabel: "确认替换清单",
};

const blastRadius = [
  { id: "source", target: projectEvidence.scope.fileName, effect: "只读材料第 3–4 页，原文件保持原样。", severity: "info" },
  { id: "draft", target: "项目核对清单", effect: "追加保留原有 2 项；替换后只留下拟加入的 3 项。", severity: "caution" },
] as const;

const responseModes = {
  normal: "正常回执",
  failed: "请求失败",
  unknown: "回执待核对",
  unavailable: "已撤回审批权限",
} as const;
const confirmationModes = { confirm: "替换前再次确认", direct: "替换直接提交" } as const;

type ApprovalState = "pending" | "submitting" | "approved" | "denied" | "failed" | "unknown" | "unavailable";
type ApprovalIntent = Parameters<NonNullable<ComponentProps<typeof ApprovalGate>["onDecision"]>>[0];

interface SubmittedApproval {
  intent: ApprovalIntent;
  actionLabel: string;
  versionLabel: string;
}

interface ChecklistReceipt {
  summary: string;
  reason?: string;
  items?: readonly string[];
  submitted?: SubmittedApproval;
}

const stateLabels: Record<ApprovalState, string> = {
  pending: "等待你的决定", submitting: "正在提交", approved: "已批准", denied: "已退回",
  failed: "提交失败", unknown: "回执待核对", unavailable: "审批权限已撤回",
};

function Checklist({ items }: { items: readonly string[] }) {
  return <ol className="agent-review-checklist">
    {items.map((item) => <li key={item}>{item}</li>)}
  </ol>;
}

function ChecklistDiff() {
  return <Collapsible>
    <CollapsibleTrigger render={<Button type="button" size="sm" variant="ghost" />}>查看清单前后对照</CollapsibleTrigger>
    <CollapsiblePanel className="motion-reduce:transition-none">
      <div className="agent-review-detail">
        <ApprovalGate.Diff>
          <div className="agent-review-comparison">
            <section>
              <h4 className="text-ui-action">当前清单 {checklistVersion.label} · {previousChecklist.length} 项</h4>
              <Checklist items={previousChecklist} />
            </section>
            <section>
              <h4 className="text-ui-action">拟加入 · {proposedChecklist.length} 项</h4>
              <Checklist items={proposedChecklist} />
            </section>
          </div>
        </ApprovalGate.Diff>
        <ApprovalGate.BlastRadius items={blastRadius} />
      </div>
    </CollapsiblePanel>
  </Collapsible>;
}

export function ApprovalGateExperience() {
  const [mode, setMode] = useState<keyof typeof responseModes>("normal");
  const [escalation, setEscalation] = useState<keyof typeof confirmationModes>("confirm");
  const [state, setState] = useState<ApprovalState>("pending");
  const [receipt, setReceipt] = useState<ChecklistReceipt>();
  const timer = useRef<number | undefined>(undefined);
  const receiptText = useRef<HTMLParagraphElement>(null);
  const pendingSummary = useRef<HTMLParagraphElement>(null);
  const restorePendingFocus = useRef(false);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useLayoutEffect(() => {
    if (receipt) {
      receiptText.current?.focus({ preventScroll: true });
    } else if (state === "pending" && restorePendingFocus.current) {
      restorePendingFocus.current = false;
      pendingSummary.current?.focus({ preventScroll: true });
    }
  }, [receipt, state]);

  function reset(next: keyof typeof responseModes) {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    setMode(next);
    setState(next === "unavailable" ? "unavailable" : "pending");
    setReceipt(undefined);
  }

  function restart(next: keyof typeof responseModes) {
    restorePendingFocus.current = true;
    reset(next);
  }

  function settle(intent: ApprovalIntent) {
    if (intent.id === "return") {
      setState("denied");
      setReceipt({ summary: "已退回，原清单保留。", reason: intent.reason, items: previousChecklist });
      return;
    }

    const replaced = intent.id === "replace";
    setState("approved");
    setReceipt({
      summary: replaced ? "项目核对清单已替换为三条待确认项。" : "已追加三条待确认项，原清单保留。",
      items: replaced ? proposedChecklist : [...previousChecklist, ...proposedChecklist],
    });
  }

  function decide(intent: ApprovalIntent) {
    const decision = decisions.find(({ id }) => id === intent.id);
    const requested = intent.target;
    if (state !== "pending" || timer.current !== undefined || !decision ||
      ("requiresReason" in decision && !intent.reason?.trim()) ||
      !requested || requested.confirmationId !== target.confirmationId || requested.version !== target.version ||
      requested.run.conversationId !== target.run.conversationId || requested.run.branchId !== target.run.branchId ||
      requested.run.runId !== target.run.runId) return;

    const submitted: SubmittedApproval = { intent, actionLabel: decision.label, versionLabel: checklistVersion.label };
    setState("submitting");
    setReceipt(undefined);
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      if (mode === "failed") {
        setState("failed");
        setReceipt({ summary: "请求明确失败，清单未变更。" });
      } else if (mode === "unknown") {
        setState("unknown");
        setReceipt({ summary: "提交结果待核对。请先查询这次审批回执。", submitted });
      } else {
        settle(intent);
      }
    }, 550);
  }

  const pending = state === "pending" || state === "submitting";
  const unavailable = state === "unavailable";
  return <section className="agent-review-specimen" data-agent-experience="approval" aria-label="项目材料审批">
    <SandboxControls>
      <GallerySelect label="审批回执" options={responseModes} value={mode} onValueChange={reset} />
      <GallerySelect label="高风险确认" options={confirmationModes} value={escalation} onValueChange={setEscalation} />
    </SandboxControls>
    <ApprovalGate title={pending ? "更新项目核对清单" : unavailable ? "项目审批" : "项目核对清单回执"}
      target={unavailable ? undefined : target} state={state} statusLabel={stateLabels[state]}
      decisions={pending ? decisions : []} onDecision={pending ? decide : undefined}
      reasonLabel="退回或替换的理由（必填）" announcement="off" confirmDestructive={escalation === "confirm"}
      destructiveConfirmation={(decision) => decision.id === "replace" ? replacementConfirmation : undefined}>
      {pending && <div className="agent-review-pending">
        <p ref={pendingSummary} tabIndex={-1} className="text-read-body text-foreground">
          材料第 3–4 页整理出 3 条待确认项。追加保留原有 2 项，替换将覆盖原清单。
        </p>
        <ChecklistDiff />
      </div>}
      {receipt && <div className="agent-review-receipt" data-project-approval-receipt={state}>
        <p ref={receiptText} tabIndex={-1} className="text-read-body text-foreground">{receipt.summary}</p>
        {receipt.reason && <p><strong>补充要求：</strong>{receipt.reason}</p>}
        {receipt.submitted && <dl className="agent-review-submission" data-project-submitted-approval="">
          <dt>已提交动作</dt><dd>{receipt.submitted.actionLabel}</dd>
          <dt>提交版本</dt><dd>{receipt.submitted.versionLabel}</dd>
          {receipt.submitted.intent.reason && <>
            <dt>已提交理由</dt><dd>{receipt.submitted.intent.reason}</dd>
          </>}
        </dl>}
        {receipt.items && <section aria-label="当前项目核对清单" className="agent-review-result">
          <h4 className="text-ui-action text-foreground">当前清单 · {receipt.items.length} 项</h4>
          <Checklist items={receipt.items} />
        </section>}
        {state === "failed" && <Button type="button" size="sm" variant="outline" onClick={() => restart("normal")}>
          重新作出决定
        </Button>}
        {receipt.submitted && <Button type="button" size="sm" variant="outline" onClick={() => {
          if (receipt.submitted) settle(receipt.submitted.intent);
        }}>核对原审批回执</Button>}
        {(state === "approved" || state === "denied") && <Button type="button" size="sm" variant="ghost" onClick={() => restart(mode)}>
          重新查看待审批清单
        </Button>}
      </div>}
    </ApprovalGate>
    <p className="sr-only" role="status" aria-atomic="true">
      {state === "submitting" || unavailable ? stateLabels[state] : ""}
    </p>
  </section>;
}

const confidenceExamples = [
  { level: "fact", label: "事实", sourceId: "risk", sourceContext: "查看草稿保留要求的依据",
    text: "材料要求附件上传失败时保留已编辑的草稿。",
    detail: "这是材料中的明确要求。现有摘录没有给出弱网测试结果。" },
  { level: "hypothesis", label: "假设", sourceId: "scope", sourceContext: "查看桌面端首期范围的依据",
    text: "首期评审可先按桌面端核心链路安排。",
    detail: "材料写明桌面优先。移动端排期及最终验收范围仍待负责人确认。" },
  { level: "warning", label: "警告", sourceId: "risk", sourceContext: "查看重发遗漏附件风险的依据",
    text: "直接重发可能遗漏失败的附件。",
    detail: "先核对文件状态，保留原草稿，再决定就地重试或移除失败项。" },
] as const;

export function ConfidenceBadgeExperience({ portalReady }: { portalReady: boolean }) {
  return <section className="agent-review-specimen agent-review-confidence" data-agent-experience="confidence" aria-label="项目材料信心标">
    <h2 className="text-ui-title">项目材料的核对要点</h2>
    <ul className="agent-review-judgments">
      {confidenceExamples.map(({ level, label, text, detail, sourceId, sourceContext }) => {
        const source = projectEvidence[sourceId];
        return <li key={level} className="agent-review-judgment">
          <div className="agent-review-judgment-content">
            <p className="text-read-body">{text}</p>
            {portalReady ? <ProjectEvidence sourceId={sourceId} showPage sourceContext={sourceContext} /> :
              <span className="text-ui-meta text-muted-foreground">{source.fileName} · 第 {source.page} 页</span>}
          </div>
          <ConfidenceBadge level={level} label={label} detail={portalReady ? detail : undefined} />
        </li>;
      })}
    </ul>
  </section>;
}
