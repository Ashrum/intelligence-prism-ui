export const stageStates = {
  "ai-teaching-input": { draft: "草稿", "attachment-error": "附件失败", streaming: "生成中", sent: "已发送" },
  "date-picker": { ready: "默认", open: "已展开", range: "日期范围", disabled: "禁用", error: "校验错误", related: "表单联动" },
  "exam-stepper": { draft: "草稿", confirm: "确认", created: "已创建" },
} as const;

export type StageId = keyof typeof stageStates;
export type StageWidth = "auto" | "720" | "960";

export function isStageId(id: string): id is StageId {
  return Object.hasOwn(stageStates, id);
}

export function stageOptions(id: StageId, url: URL): { state: string; width: StageWidth } {
  const [fragment, query] = url.hash.slice(1).split("?");
  const hashParams = new URLSearchParams(query);
  const fromHash = fragment === id || fragment === "browse" && hashParams.get("sample") === id;
  const params = fromHash && query !== undefined ? hashParams : url.searchParams;
  const state = params.get("state") ?? "";
  const width = params.get("width");
  return {
    state: Object.hasOwn(stageStates[id], state) ? state : Object.keys(stageStates[id])[0]!,
    width: width === "720" || width === "960" ? width : "auto",
  };
}

export function stageOptionsUrl(url: URL, id: StageId, state: string, width: StageWidth) {
  const next = new URL(url);
  const [fragment, query] = next.hash.slice(1).split("?");
  const hasHashOptions = query !== undefined && (fragment === id || fragment === "browse");
  const params = hasHashOptions ? new URLSearchParams(query) : next.searchParams;
  params.set("state", state);
  if (width === "auto") params.delete("width");
  else params.set("width", width);
  if (hasHashOptions) next.hash = fragment + "?" + params;
  return next;
}
