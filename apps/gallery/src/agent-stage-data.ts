import { projectRetrievalTarget, type ProjectEvidenceId } from "./agent-project-flow";

export const projectEvidenceGroups: Record<ProjectEvidenceId, string> = { scope: "项目范围", risk: "交互与风险" };

export const projectChecklistName = "项目核对清单";
export const projectChecklistSource = projectRetrievalTarget.fileName + " · 第 " + projectRetrievalTarget.pages.join("–") + " 页";

export const projectRecoveryRule = {
  draft: "请确认附件失败后是否继续保留编辑草稿。",
  reviewed: "附件上传失败后保留草稿，并支持就地重试。",
} as const;

export const projectChecklistVersions = {
  draft: { label: "V1 草稿", state: "unsynced", statusLabel: "待同步", filename: "项目核对清单-V1.txt", items: [
    "请确认首期是否只覆盖桌面端核心链路。",
    projectRecoveryRule.draft,
  ] },
  reviewed: { label: "V2 已确认", state: "synced", statusLabel: "已同步", filename: "项目核对清单-V2.txt", items: [
    "首期交付聚焦桌面端核心链路。",
    projectRecoveryRule.reviewed,
    "默认发送快捷键仍待确认，暂保留手动发送。",
  ] },
} as const;
