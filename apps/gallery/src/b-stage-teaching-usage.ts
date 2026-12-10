import type { AgentComposerPreset, AgentComposerUsage, ComposerDraft } from "@ole/ui/ai";
import { composerScenes, composerTools, resolveTeachingReference } from "./b-stage-composer-catalog";
import type { Conversation, Dispatch, InputOptions } from "./b-stage-teaching-flow";

const reasoningEfforts = [
  { id: "auto", label: "自适应", description: "根据当前请求自动选择推理深度。" },
  { id: "balanced", label: "均衡", description: "平衡响应速度与推理深度，适合日常分析。" },
  { id: "deep", label: "深度", description: "更充分地推理，适合多步问题或证据核对。" },
];

export const teachingModels = {
  basic: {
    label: "基础演示", tier: "日常", description: "适合简答、改写和备课提纲。",
    capacityTokens: 8_192,
    efforts: reasoningEfforts,
  },
  analysis: {
    label: "分析演示", tier: "进阶", description: "适合比对多份材料和逐步核查证据。",
    capacityTokens: 32_768,
    efforts: reasoningEfforts,
  },
};

const hour = 60 * 60 * 1_000;
// These budgets belong to the Gallery account example.
const quotaWindows = [
  { model: "basic", id: "basic-5h", label: "5 小时", duration: 5 * hour, budget: 2_000 },
  { model: "basic", id: "basic-weekly", label: "每周", duration: 7 * 24 * hour, budget: 8_000 },
  { model: "analysis", id: "analysis-5h", label: "5 小时", duration: 5 * hour, budget: 1_500 },
  { model: "analysis", id: "analysis-weekly", label: "每周", duration: 7 * 24 * hour, budget: 6_000 },
] as const;

// OLE Workbench 24797e94, conversation-usage.ts (introduced in 833a701b).
// Reference rates in CNY per million: https://help.aliyun.com/zh/model-studio/qwen3-8-flash
const onlinePrice = { model: "Qwen3.8-Flash", input: 0.8, output: 2.7, cached: 0.1 };

function estimateOnlineCny(input: number, output: number, reportedCacheHits = 0) {
  return ((input - reportedCacheHits) * onlinePrice.input + reportedCacheHits * onlinePrice.cached +
    output * onlinePrice.output) / 1_000_000;
}

// Gallery approximation for visible text, independent of any provider tokenizer.
function estimateTokens(text: string) {
  let ascii = 0;
  let other = 0;
  for (const character of text) {
    if (!character.trim()) continue;
    if (character.charCodeAt(0) < 128) ascii++;
    else other++;
  }
  return other + Math.ceil(ascii / 4);
}

type PromptContent = Pick<ComposerDraft, "parts" | "attachments">;
type HistoryContext = Pick<Conversation, "exchanges" | "history">;

export function estimateTeachingHistory({ exchanges, history }: HistoryContext) {
  return exchanges.slice(history.start).reduce((total, exchange) =>
    total + exchange.usage.historyTokens + estimateTokens(exchange.reply), estimateTokens(history.summary?.text ?? ""));
}

function contextBreakdown(
  content: PromptContent, history: HistoryContext, preset: AgentComposerPreset, options: InputOptions,
) {
  const toolNames = composerTools.filter(({ id }) => options.tools.includes(id)).map(({ label }) => label);
  const effortLabel = options.thinking
    ? teachingModels[options.model].efforts.find(({ id }) => id === options.effort)?.label
    : undefined;
  const responseStyle = options.responseStyle === "steps" ? "分步回答" : "简洁回答";
  const setup = estimateTokens([composerScenes[preset], effortLabel, responseStyle, ...toolNames].filter(Boolean).join(" "));
  const conversation = estimateTeachingHistory(history);
  const draft = content.parts.reduce((total, part) =>
    total + (part.type === "text" ? estimateTokens(part.text) : 0), 0);
  const references = content.parts.reduce((total, part) => {
    if (part.type !== "reference") return total;
    const source = resolveTeachingReference(part);
    return total + (source ? estimateTokens(source.label + " " + source.excerpt) : 0);
  }, 0);
  const attachments = content.attachments.reduce((total, file) => total + estimateTokens(file.name), 0);
  return { setup, conversation, draft, materials: references + attachments };
}

export type TeachingInputUsage = { inputTokens: number; historyTokens: number; acceptedAt: number };

export function measureAcceptedTeachingInput(
  dispatch: Dispatch, history: HistoryContext, acceptedAt: number,
): TeachingInputUsage {
  const { intent, snapshot, options, preset } = dispatch;
  const attachments = snapshot.attachments.filter(({ id }) => intent.attachmentIds.includes(id));
  const { setup, conversation, draft, materials } = contextBreakdown({ parts: intent.parts, attachments }, history, preset, options);
  return {
    inputTokens: setup + conversation + draft + materials,
    historyTokens: draft + materials,
    acceptedAt,
  };
}

type QuotaClock = { openedAt: number; refreshedAt: number };

export function teachingUsage(
  room: Conversation, draft: ComposerDraft, conversations: readonly Conversation[], clock: QuotaClock,
): { usage: AgentComposerUsage; nextResetAt: number } {
  const breakdown = contextBreakdown({
    parts: draft.parts, attachments: draft.attachments.filter(({ status }) => status === "ready"),
  }, room, room.preset, room.options);
  const segments = [
    { id: "instructions-tools", label: "设置与工具", tokens: breakdown.setup },
    { id: "conversation", label: room.history.summary ? "会话历史与摘要" : "会话历史", tokens: breakdown.conversation },
    { id: "draft", label: "草稿", tokens: breakdown.draft },
    { id: "materials", label: "材料与引用", tokens: breakdown.materials },
  ];

  const accountUsage = conversations.flatMap((conversation) => conversation.exchanges.map((exchange) => ({
    model: exchange.options.model, acceptedAt: exchange.usage.acceptedAt, input: exchange.usage.inputTokens,
    output: estimateTokens(exchange.reply), conversation,
  })));
  const currentUsage = accountUsage.filter(({ conversation }) => conversation === room);
  const input = currentUsage.reduce((sum, item) => sum + item.input, 0);
  const output = currentUsage.reduce((sum, item) => sum + item.output, 0);

  let nextResetAt = Infinity;
  const limits = quotaWindows.map(({ model, id, label, duration, budget }) => {
    const windowIndex = Math.floor((clock.refreshedAt - clock.openedAt) / duration);
    const startsAt = clock.openedAt + windowIndex * duration;
    const resetsAt = startsAt + duration;
    nextResetAt = Math.min(nextResetAt, resetsAt);
    const consumed = accountUsage.reduce((sum, item) =>
      item.model === model && item.acceptedAt >= startsAt && item.acceptedAt < resetsAt ? sum + item.input + item.output : sum, 0);
    return {
      id, label, modelId: model, modelGroup: teachingModels[model].label,
      remainingPercent: Math.max(0, (budget - consumed) / budget * 100),
      resetAt: new Date(resetsAt).toISOString(),
    };
  });

  return {
    nextResetAt,
    usage: {
      sourceLabel: "Gallery 演示 · 用量与额度示例",
      context: {
        label: "当前上下文估算", usedTokens: segments.reduce((sum, segment) => sum + segment.tokens, 0),
        capacityTokens: teachingModels[room.options.model].capacityTokens, segments,
      },
      tokens: { label: "本会话已用", input, output, total: input + output },
      limits,
      cost: {
        amount: estimateOnlineCny(input, output),
        currency: "CNY", label: "参考费用", status: "estimated",
        sourceLabel: onlinePrice.model + " 北京区参考价",
        detail: "按 OLE 工作台的 " + onlinePrice.model + " 北京区参考价折算（人民币／百万 Token）。" +
          "输入 " + onlinePrice.input + "、输出 " + onlinePrice.output + "、缓存命中 " + onlinePrice.cached +
          "。费用 = [(输入 − 缓存命中) × 输入单价 + 缓存命中 × 缓存单价 + 输出 × 输出单价] ÷ 1,000,000。" +
          "演示用量按文字和附件名称估算。",
      },
    },
  };
}
