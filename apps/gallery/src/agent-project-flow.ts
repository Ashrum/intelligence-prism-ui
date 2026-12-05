import type { AgentAttemptIdentity, ConfirmationDecision } from "@ole/ui/ai";

export const projectRequest = "梳理这份项目材料的重点，列出待确认事项。";
export const materialName = "项目材料.pdf";
export const materialSize = "2.4 MB · 14 页";

export const projectReplyTitle = "桌面端首期交付";

const scopeReply = ["这份材料建议先聚焦桌面端核心链路，", "收口通用交互，再接入业务上下文。"] as const;
const riskReply = ["弱网下附件上传失败不能丢失已编辑草稿，", "需支持就地重试。"] as const;
const decisionReply = ["默认发送快捷键是否采用", " ⌘/Ctrl + Enter？普通 Enter 保留换行。"] as const;

// These excerpts are the Gallery project's existing synthetic page fixtures.
export const projectEvidence = {
  scope: { id: "scope", fileName: materialName, page: 3, title: "首期交付范围",
    excerpt: "聚焦桌面端核心链路，先收口通用交互再叠加业务上下文。" },
  risk: { id: "risk", fileName: materialName, page: 4, title: "附件与发送键",
    excerpt: "弱网下附件上传失败不能丢失已编辑草稿。默认发送快捷键需要单独确认。" },
} as const;

export type ProjectEvidenceId = keyof typeof projectEvidence;
export const projectRetrievalTarget = {
  fileName: materialName,
  pages: [projectEvidence.scope.page, projectEvidence.risk.page],
} as const;

export interface ProjectFinding {
  id: "scope" | "risk" | "decision";
  label: string;
  text: string;
  sourceId?: ProjectEvidenceId;
}

export const projectFindings: readonly ProjectFinding[] = [
  { id: "scope", label: "项目范围", text: scopeReply.join(""), sourceId: "scope" },
  { id: "risk", label: "关键风险", text: riskReply.join(""), sourceId: "risk" },
  { id: "decision", label: "待确认事项", text: decisionReply.join("") },
];

const partialText: Record<ProjectFinding["id"], string> = {
  scope: scopeReply[0],
  risk: riskReply[0],
  decision: decisionReply[0],
};

type ActivePhase = "thinking" | "retrieving" | "analyzing" | "generating";
export type ProjectPhase = ActivePhase | "awaiting_human" | "completed" | "stopped";

export interface ProjectAttachment {
  id: string;
  name: string;
}

export interface ProjectRun {
  attachments: readonly ProjectAttachment[];
  id: number;
  request: string;
  phase: ProjectPhase;
  partCount: number;
  playing: boolean;
  resumePhase?: ActivePhase;
  steer?: string;
  decision?: ConfirmationDecision;
}

export const phaseFacts = {
  thinking: {
    label: "思考中",
    detail: "确认要从项目材料中提取的交付范围、风险和待确认事项。",
  },
  retrieving: {
    label: "检索中",
    detail: "正在定位材料第 3–4 页中与桌面交付和附件恢复有关的段落。",
  },
  analyzing: {
    label: "分析中",
    detail: "已找到交付范围与弱网风险，正在区分确定事项和待确认的发送规则。",
  },
  generating: {
    label: "生成中",
    detail: "核心要点已开始出现。可继续起草，也可停止并保留已有回复。",
  },
  awaiting_human: {
    label: "待你确认",
    detail: "交付范围和风险已整理，需要你决定默认发送快捷键。",
  },
  completed: {
    label: "已完成",
    detail: "交付范围、弱网风险和发送规则已整理。",
  },
  stopped: {
    label: "已停止",
    detail: "本轮已停止，你可以继续原任务。",
  },
} satisfies Record<ProjectPhase, { label: string; detail: string }>;

export const samplePhases = ["thinking", "retrieving", "analyzing", "generating", "awaiting_human", "completed"] as const;
export type SamplePhase = typeof samplePhases[number];

const activeTiming: Record<ActivePhase, number> = {
  thinking: 650, retrieving: 850, analyzing: 750, generating: 1800,
};

export function isActivePhase(phase: ProjectPhase): phase is ActivePhase {
  return phase === "thinking" || phase === "retrieving" || phase === "analyzing" || phase === "generating";
}

export function stepDelay({ phase, playing }: ProjectRun) {
  return playing && isActivePhase(phase) ? activeTiming[phase] : null;
}

export function makeSnapshot(id: number, phase: SamplePhase): ProjectRun {
  const partCount = phase === "generating" ? 1
    : phase === "awaiting_human" || phase === "completed" ? projectFindings.length : 0;
  return { id, request: projectRequest, attachments: [], phase, partCount, playing: false };
}

export function makeSubmission(id: number, request: string, attachments: readonly ProjectAttachment[] = []): ProjectRun {
  return { id, request, attachments, phase: "thinking", partCount: 0, playing: true };
}

export function advanceRun(run: ProjectRun): ProjectRun {
  if (!run.playing) return run;
  switch (run.phase) {
    case "thinking": return { ...run, phase: "retrieving" };
    case "retrieving": return { ...run, phase: "analyzing" };
    case "analyzing": return { ...run, phase: "generating", partCount: 1 };
    case "generating": {
      const partCount = Math.min(run.partCount + 1, projectFindings.length);
      return partCount === projectFindings.length
        ? { ...run, phase: "awaiting_human", partCount, playing: false }
        : { ...run, partCount };
    }
    default: return run;
  }
}

export function stopRun(run: ProjectRun): ProjectRun {
  if (!isActivePhase(run.phase)) return run;
  return { ...run, phase: "stopped", playing: false, resumePhase: run.phase };
}

export function resumeRun(run: ProjectRun): ProjectRun {
  if (run.phase !== "stopped" || !run.resumePhase) return run;
  return { ...run, phase: run.resumePhase, playing: true, resumePhase: undefined };
}

export function projectOutput(run: ProjectRun): { completed: readonly ProjectFinding[]; partial?: ProjectFinding } {
  const completed = projectFindings.slice(0, run.partCount);
  const phase = run.phase === "stopped" ? run.resumePhase : run.phase;
  const next = phase === "generating" ? projectFindings[run.partCount] : undefined;
  if (!next) return { completed };

  const { id, label } = next;
  return { completed, partial: { id, label, text: partialText[id] } };
}

export function projectOutputText(run: ProjectRun) {
  const { completed, partial } = projectOutput(run);
  const lines = completed.map(({ label, text }) => label + "：" + text);
  if (partial) lines.push(partial.label + "：" + partial.text);
  return lines.length ? [projectReplyTitle, ...lines].join("\n") : "";
}

export function attemptFor(run: ProjectRun): AgentAttemptIdentity {
  return {
    run: { conversationId: "project-material", branchId: "analysis", runId: "project-" + run.id },
    attemptId: "read-" + run.id,
  };
}

export function decisionText(decision: ConfirmationDecision) {
  return decision === "approve" ? "当前演示已采用 ⌘/Ctrl + Enter 发送，普通 Enter 换行。"
    : "本轮保留现有发送规则，快捷键方案仍可后续复核。";
}
