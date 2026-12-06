export const projectChecklistName = "项目核对清单";
export const projectMaterialName = "项目材料.pdf";
export const projectChecklistSource = `${projectMaterialName} · 第 3–4 页`;

const projectRecoveryRule = {
  draft: "请确认附件失败后是否继续保留编辑草稿。",
  reviewed: "附件上传失败后保留草稿，并支持就地重试。",
} as const;

interface ChecklistItem {
  text: string;
  pending?: true;
}

interface ChecklistVersion {
  number: "V1" | "V2";
  label: string;
  state: "unsynced" | "synced";
  statusLabel: string;
  filename: string;
  items: readonly ChecklistItem[];
}

export const projectChecklistVersions = {
  draft: { number: "V1", label: "V1 草稿", state: "unsynced", statusLabel: "待同步", filename: "项目核对清单-V1.txt", items: [
    { text: "请确认首期是否只覆盖桌面端核心链路。", pending: true },
    { text: projectRecoveryRule.draft, pending: true },
  ] },
  reviewed: { number: "V2", label: "V2 已确认", state: "synced", statusLabel: "已同步", filename: "项目核对清单-V2.txt", items: [
    { text: "首期交付聚焦桌面端核心链路。" },
    { text: projectRecoveryRule.reviewed },
    { text: "默认发送快捷键暂保留手动发送。", pending: true },
  ] },
} satisfies Record<"draft" | "reviewed", ChecklistVersion>;
