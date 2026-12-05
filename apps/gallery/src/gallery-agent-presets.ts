import { useEffect, useState } from "react";

export const galleryLocationChange = "gallery-location-change";
export const agentSpecimenPresetMessage = "ole-gallery-agent-preset";
export const agentSpecimenPresetReady = "ole-gallery-agent-preset-ready";

export const agentMessageScenes = {
  ready: "可用动作",
  reading: "无动作",
  copying: "动作处理中",
  unavailable: "动作不可用",
} as const;

export const agentComposerScenes = {
  draft: "草稿与上下文",
  error: "附件失败恢复",
  streaming: "流式推理",
  sent: "多轮完成态",
} as const;

export const agentTraceScenes = {
  thinking: "正在思考",
  retrieving: "正在检索",
  analyzing: "正在分析",
  generating: "正在生成",
  awaiting_human: "等待人工处理",
  completed: "已确认完成",
  running: "运行中，阶段待确认",
  history: "历史回复已完成",
  stopped: "已停止",
} as const;

export const agentToolScenes = {
  "input-streaming": "正在接收输入",
  running: "运行中",
  "approval-required": "等待确认",
  "output-available": "结果可用",
  error: "调用失败",
} as const;

const agentSpecimenPresets = {
  "ai-message": { requiresVariant: true, label: "消息操作状态", initial: "ready", options: agentMessageScenes },
  "ai-composer": { requiresVariant: true, label: "输入状态", initial: "draft", options: agentComposerScenes },
  "ai-trace": { requiresVariant: true, label: "运行快照", initial: "retrieving", options: agentTraceScenes },
  "ai-tool": { requiresVariant: true, label: "工具状态", initial: "output-available", options: agentToolScenes },
} as const;

type PresetId = keyof typeof agentSpecimenPresets;
type PresetState<Id extends PresetId> = keyof (typeof agentSpecimenPresets)[Id]["options"] & string;

export function agentSpecimenPresetFor(id: string, params: URLSearchParams) {
  if (!Object.hasOwn(agentSpecimenPresets, id)) return;
  const preset = agentSpecimenPresets[id as PresetId];
  if (preset.requiresVariant && params.get("demo") !== "agent") return;
  return preset;
}

export function readAgentSpecimenState<Id extends PresetId>(id: Id, params: URLSearchParams): PresetState<Id> | undefined;
export function readAgentSpecimenState(id: string, params: URLSearchParams): string | undefined;
export function readAgentSpecimenState(id: string, params: URLSearchParams) {
  const preset = agentSpecimenPresetFor(id, params);
  const state = params.get("state");
  return preset && state && Object.hasOwn(preset.options, state) ? state : undefined;
}

// A shared link captures the scenario choice, with no transient edits or receipts.
export function applyAgentSpecimenState(id: string, state: string) {
  const next = new URL(window.location.href);
  next.searchParams.set("state", state);
  if (readAgentSpecimenState(id, next.searchParams) !== state) return false;
  if (next.href !== window.location.href) {
    window.history.replaceState(window.history.state, "", next);
    window.dispatchEvent(new CustomEvent(galleryLocationChange, { detail: { focusOwner: "control" } }));
  }
  return true;
}

export function useAgentSpecimenState<Id extends PresetId>(id: Id, initial: PresetState<Id>) {
  const [state, setState] = useState(() => readAgentSpecimenState(id, new URLSearchParams(window.location.search)) ?? initial);

  useEffect(() => {
    if (window.parent === window) return;
    function receivePreset(event: MessageEvent) {
      if (event.source !== window.parent || event.origin !== window.location.origin) return;
      const { type, id: target, state: selection } = event.data ?? {};
      if (type === agentSpecimenPresetMessage && target === id && typeof selection === "string" &&
          applyAgentSpecimenState(id, selection)) {
        const next = readAgentSpecimenState(id, new URLSearchParams(window.location.search));
        if (next) setState(next);
      }
    }
    window.addEventListener("message", receivePreset);
    window.parent.postMessage({ type: agentSpecimenPresetReady, id }, window.location.origin);
    return () => window.removeEventListener("message", receivePreset);
  }, [id]);

  function changeState(next: PresetState<Id>) {
    setState(next);
    if (applyAgentSpecimenState(id, next) && window.parent !== window) {
      window.parent.postMessage({ type: agentSpecimenPresetMessage, id, state: next }, window.location.origin);
    }
  }

  return [state, changeState] as const;
}
