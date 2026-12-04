import { Button, Dialog, DialogDescription, DialogHeader, DialogPanel, DialogPopup, DialogTitle } from "@ole/ui";
import type {
  AgentDomainAction, AgentDomainContext, AgentDomainSlots, AgentMessageIdentity, ComposerReferenceKey,
} from "@ole/ui/ai";
import { useRef, useState } from "react";
import { draftAddress, enabled } from "./agent-contract-model";
import { FixtureChoice } from "./fixture-controls";

export const reference = { id: "linear-function-exercise", version: "exercise-v2", label: "一次函数练习 · 第 2 版" };
const domainAccess = {
  write: "可读可写", read: "仅可阅读", denied: "读取被拒绝", unavailable: "资源不可用", "stale-version": "固定版本失效",
} as const;
type DomainAccess = keyof typeof domainAccess;

export function useTeachingDomain(message: AgentMessageIdentity, canRead: boolean) {
  const [access, setAccess] = useState<DomainAccess>("write");
  const [panel, setPanel] = useState(false);
  const [intents, setIntents] = useState<readonly AgentDomainAction[]>([]);
  const previewTrigger = useRef<HTMLButtonElement | null>(null);
  const fallback = useRef<HTMLHeadingElement>(null);
  const permission = !canRead ? "denied" : access === "write" || access === "read" ? "allowed" : access;
  const target = { id: reference.id, version: reference.version };
  const messageContext: AgentDomainContext = { ...target, permission, source: { kind: "message", message } };
  const composerAddress = { ...draftAddress, sessionId: message.conversationId };
  const composerContext: AgentDomainContext = { ...target, permission, source: { kind: "composer", address: composerAddress } };
  const panelContext: AgentDomainContext = { ...target, permission, source: { kind: "panel", scopeId: "teaching-gallery" } };
  const matches = (value: Pick<AgentDomainContext, "id" | "version">) => value.id === reference.id && value.version === reference.version;
  const allowed = (context: AgentDomainContext) => context.permission === "allowed" && permission === "allowed" && matches(context);
  const slots = {
    renderer: (context) => allowed(context) && <p data-domain-content="">固定练习第 2 版：解释为什么纵轴截距为 1。</p>,
    actions: (context) => allowed(context) && access === "write"
      ? [enabled({ actionId: "save-teaching-example", context }, "存入教学资料")] : [],
    onAction: (intent) => {
      if (intent.actionId === "save-teaching-example" && access === "write" && allowed(intent.context)) {
        setIntents((previous) => [...previous, intent]);
      }
    },
    panel: (context, request) => allowed(context) && request.panelId === "exercise-preview"
      ? <p data-domain-panel-content="">请用表格和图像解释单位变化率。原件版本为 exercise-v2。</p> : null,
    resolveReference: (context, key) => {
      if (context.permission !== "allowed") return { state: context.permission };
      return matches(context) && matches(key) ? { state: "available", reference } : { state: "stale-version" };
    },
    guardSubmission: (context, intent) => {
      if (context.permission !== "allowed") return { state: context.permission, notice: "固定引用不可用，草稿已保留。" };
      if (!intent.parts.some((part) => part.type === "reference")) return { state: "allowed" };
      return access === "write" ? { state: "allowed" } : { state: "denied", notice: "当前只可阅读，草稿已保留。" };
    },
  } satisfies Required<AgentDomainSlots>;

  function resolveReference(key: ComposerReferenceKey) {
    const result = slots.resolveReference(composerContext, key);
    return result.state === "available" && result.reference.id === key.id && result.reference.version === key.version
      ? result.reference : null;
  }

  function actions(context: AgentDomainContext) {
    if (!allowed(context)) return null;
    return <>
      <Button type="button" variant="outline" size="sm" onClick={(event) => {
        previewTrigger.current = event.currentTarget;
        setPanel(true);
      }}>预览固定练习</Button>
      {slots.actions(context).map(({ intent, label }) =>
        <Button key={intent.actionId} type="button" variant="outline" size="sm" onClick={() => slots.onAction(intent)}>{label}</Button>)}
    </>;
  }

  function clearPermissionBoundState() {
    setPanel(false);
    setIntents([]);
  }

  return {
    canRead: permission === "allowed", composerAddress, clearPermissionBoundState, messageContext, composerContext, slots, actions, resolveReference,
    panel: <section id="contract-domain" className="agent-contract-section" aria-labelledby="contract-domain-heading">
      <h2 id="contract-domain-heading" ref={fallback} tabIndex={-1}>教学领域插槽</h2>
      <div className="agent-contract-controls">
        <FixtureChoice label="教学对象权限" items={domainAccess} value={access} onChange={(next) => {
          setAccess(next);
          if (next !== "read" && next !== "write") clearPermissionBoundState();
        }} />
        {actions(messageContext)}
      </div>
      {permission === "allowed" ? slots.renderer(messageContext) : <p data-domain-fallback="">固定练习不可用。</p>}
      <p className="text-sm tabular-nums">已受理教学操作 {permission === "allowed" ? intents.length : 0}</p>
      <pre data-domain-intents="" hidden>{permission === "allowed" ? JSON.stringify(intents) : "[]"}</pre>
      <Dialog open={panel && permission === "allowed"} onOpenChange={setPanel}>
        <DialogPopup finalFocus={() => previewTrigger.current?.isConnected ? previewTrigger.current : fallback.current}
          closeProps={{ "aria-label": "关闭固定练习预览" }} className="motion-reduce:transition-none">
          <DialogHeader>
            <DialogTitle>{permission === "allowed" ? "一次函数练习原件" : "固定资料不可用"}</DialogTitle>
            <DialogDescription>{permission === "allowed" ? "固定版本 " + reference.version : "当前权限无法访问原件。"}</DialogDescription>
          </DialogHeader>
          <DialogPanel>{slots.panel(panelContext, { panelId: "exercise-preview" })}</DialogPanel>
        </DialogPopup>
      </Dialog>
    </section>,
  };
}
