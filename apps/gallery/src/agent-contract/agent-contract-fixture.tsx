import { Button, PortalScope } from "@ole/ui";
import {
  AiStateChip, AiTaskStateChip, Attachment, CodeBlock, GenerationControls, InlineCitation, Message, MessageActions,
  MessageScroller, Reasoning,
  type AgentActionView, type AgentGenerationAction, type AgentMessage, type AgentMessageAction,
  type AgentMessageContentSlots, type AgentMessagePart,
} from "@ole/ui/ai";
import { useEffect, useRef, useState } from "react";
import {
  batch, enabled, history, identify, projectFixtureRun, scenarioLabels, type FixtureAnnouncement, type RunScenario,
} from "./agent-contract-model";
import { ToolsAndApprovals } from "./agent-contract-tools";
import { ComposerExamples } from "./agent-contract-composer";
import { useTeachingDomain } from "./agent-contract-domain";
import { FixtureChoice } from "./fixture-controls";
import "@ole/ui/styles/ai-task-state-chip.css";
import "./agent-contract.css";

const lessonCode = "const slope = (3 - 1) / (1 - 0);";
const plainText = '已收到部分回答。课堂标记 <em data-fixture-html="true">按文本阅读</em>。';
const fallbackText = {
  unreadable: "此消息的读取权限已撤销。",
  redacted: "此消息已脱敏。",
  unavailable: "消息的固定版本已失效。",
};
const visibilityOptions = { readable: "可读快照", unreadable: "撤销读取权限", redacted: "脱敏", unavailable: "固定版本失效" } as const;
type Visibility = keyof typeof visibilityOptions;

// The Gallery is the host for this fixed Markdown fixture and its highlighted code.
// Text is always inserted as React text. Only the fixture's heading and code shape is interpreted.
const contentSlots: Required<AgentMessageContentSlots> = {
  renderText: (part) => {
    if (part.format === "plain") return <p data-plain-reply="">{part.text}</p>;
    const [heading = "", explanation = ""] = part.text.split("\n");
    return <div data-host-markdown="" className="agent-contract-stack">
      <h3 className="font-semibold">{heading.replace(/^## /, "")}</h3>
      <p>{explanation}</p>
      <CodeBlock language="JavaScript" code={lessonCode}
        highlighted={<><strong className="text-foreground">const</strong>{lessonCode.slice(5)}</>} />
    </div>;
  },
  renderFallback: (item) => <p data-message-fallback={item.visibility} tabIndex={0}>
    {item.fallbackLabel ?? fallbackText[item.visibility]}
  </p>,
};

function useAnnouncementFixture(conversationId: string, visible: boolean) {
  const timeout = useRef<number | undefined>(undefined);
  const pending = useRef(new Map<string, FixtureAnnouncement>());
  const announced = useRef(new Map<string, Set<string>>());
  const [text, setText] = useState("");
  function clearPending() {
    window.clearTimeout(timeout.current);
    timeout.current = undefined;
    pending.current.clear();
  }
  useEffect(() => clearPending, []);

  function reset() {
    clearPending();
    setText("");
  }

  function enqueue(events: readonly FixtureAnnouncement[]) {
    if (!visible) return;
    const seen = announced.current.get(conversationId) ?? new Set<string>();
    announced.current.set(conversationId, seen);
    for (const event of events) {
      if (!seen.has(event.eventKey)) pending.current.set(event.eventKey, event);
    }
    if (timeout.current !== undefined || pending.current.size === 0) return;
    timeout.current = window.setTimeout(() => {
      timeout.current = undefined;
      const sorted = [...pending.current.values()].sort((left, right) => left.priority - right.priority);
      pending.current.clear();
      sorted.forEach(({ eventKey }) => seen.add(eventKey));
      setText(sorted.map((event) => event.text).join(" "));
    }, 300);
  }
  return { text: visible ? text : "", enqueue, reset };
}

function TaskIndicator({ projection }: { projection: ReturnType<typeof projectFixtureRun>["projection"] }) {
  return <div className="agent-contract-controls" data-agent-run-labels="">
    {projection.primary && <AiTaskStateChip key={projection.primary.key} {...projection.primary.props} />}
    {projection.labels.map(({ key, tone, text }) => <AiStateChip key={key} tone={tone}>{text}</AiStateChip>)}
  </div>;
}

function LegacyMessageLog() {
  const [rows, setRows] = useState(() => Array.from({ length: 7 }, (_, index) => ({ id: String(index + 1) })));
  return <details data-legacy-log="">
    <summary>旧消息滚动与默认播报</summary>
    <Button type="button" variant="outline" size="sm" className="my-2"
      onClick={() => setRows((current) => [...current, { id: String(current.length + 1) }])}>添加旧消息</Button>
    <div className="agent-contract-legacy-log">
      <MessageScroller conversationKey="legacy-log" ariaLabel="旧聊天日志" rows={rows}
        renderRow={({ id }) => <Message author="教师">旧课堂记录 {id}</Message>} />
    </div>
  </details>;
}

export function AgentContractFixture({ theme = "light", initialScenario = "streaming" }: {
  theme?: "light" | "dark"; initialScenario?: RunScenario;
}) {
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
  const [conversationId, setConversationId] = useState("functions-lesson");
  const [visibility, setVisibility] = useState<Visibility>("readable");
  const [scenario, setScenario] = useState(initialScenario);
  const [locked, setLocked] = useState<AgentGenerationAction["kind"] | null>(null);
  const [tokens, setTokens] = useState(0);
  const [controlledReasoning, setControlledReasoning] = useState(false);
  const [generationIntents, setGenerationIntents] = useState<readonly AgentGenerationAction[]>([]);
  const [messageIntents, setMessageIntents] = useState<readonly AgentMessageAction[]>([]);
  const [copied, setCopied] = useState("");
  const authorized = visibility === "readable";
  const { run, attempt, message } = identify(conversationId);
  const { lifecycle, projection, tool, approval, placement, reasonPhase } = projectFixtureRun(attempt, message, scenario, locked);
  const active = placement === "active";
  const announcer = useAnnouncementFixture(conversationId, authorized && active);
  const domain = useTeachingDomain(message, visibility === "readable");
  const runActions = authorized && active ? projection.actions : [];
  const outputState = lifecycle?.output?.state;
  const hasReply = outputState !== undefined && outputState !== "none" && outputState !== "unknown";

  const responseParts: readonly AgentMessagePart[] = [
    { key: "plain", type: "text", visibility: "readable", format: "plain", text: plainText },
    { key: "markdown", type: "text", visibility: "readable", format: "markdown", text: "## 对照函数表\n将横坐标增加 1 时的函数值写入练习。" },
    { key: "citation", type: "citation", visibility: "readable", citation: {
      label: "课程提纲 · 第 2 版", preview: "教材第四章：一次函数。", portalReady: !!portal,
    } },
    { key: "file", type: "attachment", visibility: "readable", attachment: {
      state: "preview-unavailable", name: "函数表原件.pdf", versionLabel: "原件第 2 版",
      identity: { conversationId, messageId: message.messageId, fileId: "function-table", version: "v2" },
    } },
    { key: "domain", type: "domain-slot", visibility: "readable", context: domain.messageContext },
    { key: "part-fallback", type: "text", visibility: "redacted", fallbackLabel: "一个片段已脱敏。" },
  ];
  const reasoningPart: AgentMessagePart | null = reasonPhase ? {
    key: "reason", type: "reasoning", visibility: "readable", phase: reasonPhase,
    text: "先用相邻坐标估算变化率。" + " 再核对一次。".repeat(tokens),
  } : null;
  const parts = [
    ...(reasoningPart ? [reasoningPart] : []),
    ...(hasReply ? responseParts : []),
  ];
  const row: AgentMessage = authorized
    ? { key: "lesson-reply", schemaVersion: 1, visibility: "readable", identity: message, role: "assistant", sourceAttempt: attempt, parts }
    : { key: "lesson-reply", schemaVersion: 1, visibility };
  const regenerate = runActions.find(
    (action): action is AgentActionView<Extract<AgentMessageAction, { kind: "regenerate-message" }>> => action.intent.kind === "regenerate-message",
  );
  const messageActions: readonly AgentActionView<AgentMessageAction>[] = authorized && active && hasReply
    ? [enabled({ kind: "copy", source: message }, "复制授权文本"), ...(regenerate ? [regenerate] : [])]
    : [];

  function changeScenario(next: RunScenario) {
    if (next === "stale" || next === "historyConflict") {
      announcer.reset();
      setCopied("");
    }
    setLocked(null);
    setScenario(next);
  }

  function clearConversationAccess() {
    announcer.reset();
    domain.clearPermissionBoundState();
    setCopied("");
    setGenerationIntents([]);
    setMessageIntents([]);
    setLocked(null);
  }

  function onRunAction(intent: AgentGenerationAction) {
    const action = runActions.find((item) => item.intent === intent);
    if (action?.availability !== "enabled") return;
    setGenerationIntents((previous) => [...previous, intent]);
    if (intent.kind === "pause-receiving") changeScenario(scenario === "stopUncertain" ? "paused" : "localPause");
    else if (intent.kind === "recover-observation") changeScenario(scenario === "paused" ? "stopUncertain" : "streaming");
    else setLocked(intent.kind);
  }

  function onMessageAction(intent: AgentMessageAction) {
    if (!authorized || !active || !hasReply) return;
    setMessageIntents((previous) => [...previous, intent]);
    if (intent.kind === "regenerate-message") {
      onRunAction(intent);
      return;
    }
    const text = parts.flatMap((part) => part.visibility === "readable" && part.type === "text" ? [part.text] : []).join("\n");
    setCopied(text);
    void navigator.clipboard?.writeText(text).catch(() => undefined);
  }

  function renderPart(part: AgentMessagePart) {
    if (part.visibility !== "readable") return contentSlots.renderFallback(part);
    switch (part.type) {
      case "text": return contentSlots.renderText(part, message);
      case "reasoning": return <Reasoning title="解题推理" phase={part.phase}>{part.text}</Reasoning>;
      case "citation": return <InlineCitation {...part.citation} />;
      case "attachment": return <Attachment {...part.attachment} />;
      case "domain-slot": return domain.slots.renderer(part.context) || <p>教学对象不可用。</p>;
      case "tool-call": return null;
      case "confirmation": return null;
    }
  }

  return <div data-agent-contract="" data-ole-context={theme} className="agent-contract">
    <PortalScope container={portal} oleContext={theme}>
      <div className="agent-contract-stack">
        <section id="contract-message" className="agent-contract-section" data-reply-placement={placement} aria-labelledby="contract-message-heading">
          <h2 id="contract-message-heading">课前备课对话</h2>
          <nav aria-label="候选示例" className="agent-contract-controls">
            <Button variant="ghost" size="sm" render={<a href="#contract-tools" />}>工具与审批</Button>
            <Button variant="ghost" size="sm" render={<a href="#contract-composer" />}>发送与回执</Button>
            <Button variant="ghost" size="sm" render={<a href="#contract-domain" />}>教学插槽</Button>
            <Button variant="ghost" size="sm" render={<a href="#contract-history" />}>历史记录</Button>
          </nav>
          <div className="agent-contract-controls" data-agent-scenario-controls="">
            <FixtureChoice label="消息权限" items={visibilityOptions} value={visibility} onChange={(next) => {
              if (next !== "readable") clearConversationAccess();
              setVisibility(next);
            }} />
            <Button type="button" variant="outline" size="sm" onClick={() => setTokens((count) => count + 1)}>追加流式片段</Button>
          </div>
          <div className="agent-contract-log">
            <MessageScroller conversationKey={conversationId} ariaLabel="教学对话记录" announcement="off" rows={[{ id: row.key }]}
              renderRow={() => <Message author="教学 Agent" aria-label="一次函数回答" data-agent-message=""
                footer={authorized && active && hasReply && <Button type="button" variant="ghost" size="sm" onClick={() => setControlledReasoning((open) => !open)}>切换受控推理</Button>}
                messageActions={<MessageActions actions={messageActions} onAction={onMessageAction}
                  domainActions={authorized && active && hasReply ? domain.actions(domain.messageContext) : undefined} />}>
                <div className="agent-contract-stack">
                  {row.visibility === "readable"
                    ? row.parts.length ? row.parts.map((part) => <div key={part.key} className="min-w-0">{renderPart(part)}</div>)
                      : <p>等待回答正文。</p>
                    : contentSlots.renderFallback(row)}
                </div>
              </Message>} />
          </div>
          {authorized && active && hasReply && <Reasoning title="参考核验（受控）" phase="complete" open={controlledReasoning}
            onOpenChange={setControlledReasoning}>对照固定版本的课堂练习。</Reasoning>}
          <pre data-copy-record="" hidden>{copied}</pre>
          <pre data-message-intents="" hidden>{authorized && JSON.stringify(messageIntents)}</pre>
        </section>
        <section id="contract-flow" className="agent-contract-section" aria-labelledby="contract-flow-heading">
          <h2 id="contract-flow-heading">运行、接收与回执</h2>
          <FixtureChoice label="运行快照" items={scenarioLabels} value={scenario} onChange={changeScenario} />
          <div data-run-projection="" data-run-phase={authorized ? lifecycle?.phase.state : undefined}
            data-observation={authorized ? lifecycle?.observation?.state : undefined} data-reply={authorized ? lifecycle?.output?.state : undefined}>
            {visibility === "readable" && <TaskIndicator projection={projection} />}
          </div>
          <GenerationControls actions={runActions} onAction={onRunAction} />
          <details>
            <summary>运行操作记录</summary>
            <pre data-generation-intents="" className="whitespace-pre-wrap wrap-anywhere">{visibility === "readable" && JSON.stringify(generationIntents, null, 2)}</pre>
          </details>
        </section>
        <section id="contract-announcement" className="agent-contract-section" aria-labelledby="contract-announcement-heading">
          <h2 id="contract-announcement-heading">会话播报</h2>
          <div className="agent-contract-controls">
            <Button type="button" variant="outline" size="sm" onClick={() => announcer.enqueue(batch)}>接收同批状态</Button>
            <Button type="button" variant="outline" size="sm" onClick={() => announcer.enqueue(batch)}>重放相同快照</Button>
            <Button type="button" variant="outline" size="sm" onClick={() => {
              clearConversationAccess();
              setTokens(0);
              setControlledReasoning(false);
              setVisibility("readable");
              setScenario(initialScenario);
              setConversationId((id) => id === "functions-lesson" ? "archived-functions-lesson" : "functions-lesson");
            }}>切换会话</Button>
          </div>
          <p data-agent-announcer="" role="status" aria-live="polite" aria-atomic="true" className="text-sm">{announcer.text}</p>
          <LegacyMessageLog />
        </section>
        <ToolsAndApprovals key={conversationId + ":" + visibility + ":" + (approval?.state ?? "separate")}
          tool={authorized ? tool : null} run={run} readable={authorized} interactive={active}
          blockingApproval={approval} onBlockingResolution={() => changeScenario("streaming")}
          announce={(event) => announcer.enqueue([event])} />
        <ComposerExamples key={conversationId} domain={domain} portalReady={!!portal}
          announce={(event) => announcer.enqueue([event])} runControls={lifecycle ? runActions : []} onRunAction={onRunAction} />
        {domain.panel}
        <section id="contract-history" className="agent-contract-section" aria-labelledby="contract-history-heading">
          <h2 id="contract-history-heading">历史回执与部分结果</h2>
          <div className="agent-contract-history">
            {history.map((entry) => <Message key={entry.id} data-history-group={entry.id} author={entry.title}>
              <p>{entry.text}</p>
              <AiStateChip tone={entry.tone}>{entry.title.split(" · ")[0]}</AiStateChip>
            </Message>)}
          </div>
        </section>
      </div>
    </PortalScope>
    <div ref={setPortal} data-agent-scope-portal="" />
  </div>;
}
