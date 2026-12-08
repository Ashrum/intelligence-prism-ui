import { Button } from "@ole/ui";
import { useEffect, useEffectEvent, useState, type RefObject } from "react";
import { GallerySelect } from "../../src/gallery-select";

export const submissionModes = { normal: "正常接收", pending: "待回执", unreceived: "未送达", bound: "附件已绑定，登记失败" };
export const teachingInputScenes = { default: "默认态", unreceived: "未送达续发", pending: "回执确认" };
export type SubmissionMode = keyof typeof submissionModes;
export type TeachingInputScene = keyof typeof teachingInputScenes;
type PresetCommand = "revise" | "import" | "uploaded" | "uploadFailed" | "refresh" | "permission";
export type TeachingInputPresetAction = PresetCommand | { submission: SubmissionMode } | { scene: TeachingInputScene };
export type TeachingInputPresetState = {
  scene: TeachingInputScene;
  submission: SubmissionMode;
  canRevise: boolean;
  canUpload: boolean;
  uploading: boolean;
  canRefresh: boolean;
  permission: boolean;
};

const readyMessage = "ole-gallery-teaching-input-presets-ready";
const stateMessage = "ole-gallery-teaching-input-presets-state";
const actionMessage = "ole-gallery-teaching-input-presets-action";
const commands = new Set<PresetCommand>(["revise", "import", "uploaded", "uploadFailed", "refresh", "permission"]);

function isSubmission(value: unknown): value is SubmissionMode {
  return typeof value === "string" && Object.hasOwn(submissionModes, value);
}

export function isTeachingInputScene(value: unknown): value is TeachingInputScene {
  return typeof value === "string" && Object.hasOwn(teachingInputScenes, value);
}

function isAction(value: unknown): value is TeachingInputPresetAction {
  if (typeof value === "string") return commands.has(value as PresetCommand);
  if (!value || typeof value !== "object") return false;
  return "scene" in value ? isTeachingInputScene(value.scene) : "submission" in value && isSubmission(value.submission);
}

function isState(value: Partial<TeachingInputPresetState> | undefined): value is TeachingInputPresetState {
  return Boolean(value && isTeachingInputScene(value.scene) && isSubmission(value.submission) && typeof value.canRevise === "boolean"
    && typeof value.canUpload === "boolean" && typeof value.uploading === "boolean"
    && typeof value.canRefresh === "boolean" && typeof value.permission === "boolean");
}

export function useTeachingInputPresetDocument(enabled: boolean, state: TeachingInputPresetState, onAction: (action: TeachingInputPresetAction) => void) {
  const reportState = useEffectEvent(() => {
    window.parent.postMessage({ type: stateMessage, state }, window.location.origin);
  });
  const applyAction = useEffectEvent(onAction);
  useEffect(() => {
    if (!enabled) return;
    function onMessage(event: MessageEvent) {
      if (event.source !== window.parent || event.origin !== window.location.origin) return;
      if (event.data?.type === readyMessage) reportState();
      if (event.data?.type === actionMessage && isAction(event.data.action)) applyAction(event.data.action);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [enabled]);
  useEffect(() => {
    if (enabled) reportState();
  }, [enabled, state]);
}

export function useTeachingInputPresetHost(frame: RefObject<HTMLIFrameElement | null>, enabled: boolean, generation: number) {
  const [snapshot, setSnapshot] = useState<{ generation: number; state: TeachingInputPresetState }>();
  useEffect(() => {
    const target = enabled ? frame.current?.contentWindow : null;
    if (!target) return;
    const origin = window.location.origin;
    function onMessage(event: MessageEvent) {
      if (event.source !== target || event.origin !== origin || event.data?.type !== stateMessage || !isState(event.data.state)) return;
      setSnapshot({ generation, state: event.data.state });
    }
    window.addEventListener("message", onMessage);
    target.postMessage({ type: readyMessage }, origin);
    return () => window.removeEventListener("message", onMessage);
  }, [enabled, frame, generation]);

  return {
    state: snapshot?.generation === generation ? snapshot.state : undefined,
    onAction(action: TeachingInputPresetAction) {
      frame.current?.contentWindow?.postMessage({ type: actionMessage, action }, window.location.origin);
    },
  };
}

export function TeachingInputPresetControls({ state, standalone = false, onAction }: {
  state: TeachingInputPresetState;
  standalone?: boolean;
  onAction: (action: TeachingInputPresetAction) => void;
}) {
  return <>
    <GallerySelect label="提交回执条件" options={submissionModes} value={state.submission}
      onValueChange={(submission) => onAction({ submission })} />
    {state.canRevise && <Button size="sm" variant="ghost" onClick={() => onAction("revise")}>模拟更新澄清问题</Button>}
    <Button size="sm" variant="outline" disabled={!state.canUpload} onClick={() => onAction("import")}>导入长文件示例</Button>
    {state.uploading && <>
      <Button size="sm" variant="outline" disabled={!state.canUpload} onClick={() => onAction("uploaded")}>完成上传</Button>
      <Button size="sm" variant="ghost" disabled={!state.canUpload} onClick={() => onAction("uploadFailed")}>模拟上传失败</Button>
    </>}
    {!standalone && <Button size="sm" variant="outline" disabled={!state.canRefresh} onClick={() => onAction("refresh")}>模拟刷新</Button>}
    <Button size="sm" variant="ghost" onClick={() => onAction("permission")}>{state.permission ? "撤销资源权限" : "恢复资源权限"}</Button>
  </>;
}
