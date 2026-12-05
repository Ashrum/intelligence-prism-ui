import { Button } from "@ole/ui";
import { AgentMessage, ApprovalGate, ConfidenceBadge } from "@ole/ui/ai";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { GallerySelect } from "./gallery-select";
import { SandboxControls } from "./gallery-sandbox";

const projectFile = "项目材料.pdf";
const target = {
  run: { conversationId: "project-material", branchId: "main", runId: "review-project-material" },
  confirmationId: "confirm-project-checklist",
  version: "checklist-v1",
};

const decisions = [
  { id: "append", label: "追加到核对清单", intent: "primary" },
  { id: "return", label: "退回补充材料", intent: "secondary", requiresReason: true },
  { id: "replace", label: "替换原清单", intent: "destructive", requiresReason: true },
] as const;

const blastRadius = [
  { id: "source", target: projectFile, effect: "只读取第 3–4 页的固定版摘录。", severity: "info" },
  { id: "draft", target: "项目核对清单", effect: "加入三条待确认项。只有选择替换才会覆盖现有草稿。", severity: "caution" },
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
const stateLabels: Record<ApprovalState, string> = {
  pending: "等待你的决定", submitting: "正在提交", approved: "已批准", denied: "已退回",
  failed: "提交失败", unknown: "回执待核对", unavailable: "审批权限已撤回",
};

export function ApprovalGateExperience() {
  const [mode, setMode] = useState<keyof typeof responseModes>("normal");
  const [escalation, setEscalation] = useState<keyof typeof confirmationModes>("confirm");
  const [state, setState] = useState<ApprovalState>("pending");
  const [receipt, setReceipt] = useState("");
  const timer = useRef<number | undefined>(undefined);
  const sent = useRef<ApprovalIntent | null>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function reset(next: keyof typeof responseModes) {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    sent.current = null;
    setMode(next);
    setState(next === "unavailable" ? "unavailable" : "pending");
    setReceipt("");
  }

  function settle(intent: ApprovalIntent) {
    if (intent.id === "return") {
      setState("denied");
      setReceipt(`已退回。补充要求：${intent.reason}`);
    } else {
      setState("approved");
      setReceipt(intent.id === "replace" ? "项目核对清单已替换为三条待确认项。" : "已追加三条待确认项，原清单保留。");
    }
  }

  function decide(intent: ApprovalIntent) {
    const decision = decisions.find(({ id }) => id === intent.id);
    const requested = intent.target;
    if (state !== "pending" || timer.current !== undefined || !decision ||
      ("requiresReason" in decision && !intent.reason?.trim()) ||
      !requested || requested.confirmationId !== target.confirmationId || requested.version !== target.version ||
      requested.run.conversationId !== target.run.conversationId || requested.run.branchId !== target.run.branchId ||
      requested.run.runId !== target.run.runId) return;
    sent.current = intent;
    setState("submitting");
    setReceipt("");
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      if (mode === "failed") {
        setState("failed");
        setReceipt("请求明确失败。可以重新作出决定。");
      } else if (mode === "unknown") {
        setState("unknown");
        setReceipt("提交结果待核对。请先查询这次审批回执。");
      } else settle(intent);
    }, 550);
  }

  const readable = state !== "unavailable";
  return <section className="mx-auto grid w-full min-w-0 max-w-[44rem] gap-4" data-agent-experience="approval" aria-label="项目材料审批">
    <SandboxControls>
      <GallerySelect label="审批回执" options={responseModes} value={mode} onValueChange={reset} />
      <GallerySelect label="高风险确认" options={confirmationModes} value={escalation} onValueChange={setEscalation} />
    </SandboxControls>
    <AgentMessage variant="conversation" align="end" aria-label="我的消息">
      <AgentMessage.Body><p>用项目材料的重点整理核对清单，提交前让我确认。</p></AgentMessage.Body>
    </AgentMessage>
    <ApprovalGate title={readable ? "更新项目核对清单" : "项目审批"} target={target} state={state} statusLabel={stateLabels[state]}
      blastRadius={readable ? blastRadius : []} decisions={readable ? decisions : []}
      onDecision={state === "pending" || state === "submitting" ? decide : undefined} announcement="off"
      confirmDestructive={escalation === "confirm"}>
      {readable && <ApprovalGate.Diff title="清单变更">
        <ol className="list-decimal space-y-1 ps-5">
          <li>确认首期交付是否只覆盖桌面核心链路。</li>
          <li>为附件上传失败保留草稿恢复步骤。</li>
          <li>确定默认发送键是否采用 Ctrl/⌘ + Enter。</li>
        </ol>
      </ApprovalGate.Diff>}
    </ApprovalGate>
    <p className={receipt ? "text-ui-meta text-muted-foreground" : "sr-only"} role="status" aria-atomic="true">
      {receipt || stateLabels[state]}
    </p>
    {state === "failed" && <Button size="sm" variant="outline" className="justify-self-start" onClick={() => reset("normal")}>
      重新作出决定
    </Button>}
    {state === "unknown" && <Button size="sm" variant="outline" className="justify-self-start" onClick={() => {
      if (sent.current) settle(sent.current);
    }}>核对原审批回执</Button>}
    {(state === "approved" || state === "denied") && <Button size="sm" variant="ghost" className="justify-self-start" onClick={() => reset(mode)}>
      重新查看待审批清单
    </Button>}
  </section>;
}

const confidenceExamples = [
  { level: "fact", label: "事实", text: "项目材料.pdf 共 14 页。", detail: "来自附件记录，可直接核对文件信息。" },
  { level: "hypothesis", label: "假设", text: "首期暂按只覆盖桌面端核心链路估算。", detail: "根据当前材料推断，负责人还未明确确认交付范围。" },
  { level: "warning", label: "警告", text: "附件上传失败时，直接重发可能遗漏文件。", detail: "先核对附件状态并保留草稿，再决定是否重试。" },
] as const;

export function ConfidenceBadgeExperience({ portalReady }: { portalReady: boolean }) {
  return <section className="mx-auto grid w-full min-w-0 max-w-[44rem] gap-4" data-agent-experience="confidence" aria-label="项目材料信心标">
    <AgentMessage variant="conversation" aria-label="回复">
      <AgentMessage.Body>
        <h2 className="font-semibold">项目材料的核对要点</h2>
        <ul className="mt-3 grid divide-y divide-border">
          {confidenceExamples.map(({ level, label, text, detail }) => (
            <li key={level} className="flex flex-wrap items-start gap-x-3 gap-y-2 py-3">
              <ConfidenceBadge level={level} label={label} detail={portalReady ? detail : undefined} />
              <div className="min-w-0 flex-1 space-y-1">
                <p>{text}</p>
                <p className="text-ui-meta text-muted-foreground">{detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </AgentMessage.Body>
    </AgentMessage>
  </section>;
}
