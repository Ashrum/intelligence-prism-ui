"use client";

import type { ComponentProps } from "react";
import { cn } from "../cn.js";
import { Accordion, AccordionItem, AccordionPanel, AccordionTrigger } from "../coss/accordion.js";
import { Meter, MeterIndicator, MeterTrack } from "../coss/meter.js";
import { PopoverPopup } from "../coss/popover.js";

export interface AgentComposerContextUsage {
  label?: string;
  usedTokens?: number;
  /** null means uncapped. Omit when the context capacity is unknown. */
  capacityTokens?: number | null;
  segments?: readonly { id: string; label: string; tokens: number }[];
}

export interface AgentComposerUsageLimit {
  id: string;
  modelGroup: string;
  /** Stable host model identity. Legacy callers may use modelGroup as the display-name key. */
  modelId?: string;
  label: string;
  /** A percentage between 0 and 100. Omit or use null when unavailable. */
  remainingPercent?: number | null;
  unlimited?: boolean;
  /** ISO 8601 timestamp with an explicit time zone. Displayed in the viewer's time zone. */
  resetAt?: string;
}

export interface AgentComposerUsage {
  sourceLabel?: string;
  context?: AgentComposerContextUsage;
  limits?: readonly AgentComposerUsageLimit[];
  tokens?: {
    label?: string;
    /** Includes any cache reads and writes. */
    input?: number;
    output?: number;
    total?: number;
    cacheRead?: number;
    cacheWrite?: number;
  };
  cost?: {
    label?: string;
    status: "recorded" | "estimated" | "unavailable";
    /** Amount in the major denomination of the given currency. */
    amount?: number | null;
    /** ISO 4217 currency code. */
    currency: string;
    /** Short attribution displayed alongside the amount. */
    sourceLabel?: string;
    detail?: string;
  };
}

const numberFormat = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
const resetFormat = new Intl.DateTimeFormat("zh-CN", {
  month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const resetTitle = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short",
});
const unknown = "暂无数据";
const labelStyle = "min-w-0 wrap-anywhere text-muted-foreground";
const rowStyle = "grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] items-baseline gap-(--ole-spacing-8)";
const numberStyle = "max-w-full text-end wrap-anywhere tabular-nums";
const accordionTriggerStyle = "items-center gap-2 px-1 py-1.5 text-ui-hint font-medium text-muted-foreground hover:bg-accent focus-visible:ring-inset motion-reduce:transition-none";

function nonNegative(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function count(value: number | undefined) {
  return nonNegative(value) ? numberFormat.format(value) : unknown;
}

export function formatPercent(value: number) {
  if (value > 0 && value < 1) return "< 1%";
  if (value > 99.99 && value < 100) return "<100%";
  if (value > 100 && value < 100.01) return ">100%";
  return `${numberFormat.format(value)}%`;
}

function summarizeContext(context: AgentComposerContextUsage) {
  const { label, capacityTokens } = context;
  const used = nonNegative(context.usedTokens) ? context.usedTokens : undefined;
  const capacity = nonNegative(capacityTokens) ? capacityTokens : undefined;
  const capacityLabel = capacityTokens === null ? "无上限" : count(capacity);
  const ratio = used !== undefined && capacity !== undefined && capacity > 0 ? used / capacity * 100 : undefined;
  const percent = nonNegative(ratio) ? ratio : undefined;
  const legend = (context.segments ?? []).filter(({ tokens }) => nonNegative(tokens));
  const classified = legend.reduce((sum, segment) => sum + segment.tokens, 0);
  const balanced = used !== undefined && classified <= used;
  if (legend.length && balanced && classified < used) {
    legend.push({ id: "_other", label: "其他已用", tokens: used - classified });
  }
  const remaining = used !== undefined && capacity !== undefined ? Math.max(capacity - used, 0) : undefined;
  return { label, used, capacity, capacityLabel, percent, legend, remaining, balanced };
}

type ContextSummary = ReturnType<typeof summarizeContext>;

function ContextMeter({ context }: { context: ContextSummary }) {
  const { label, used, capacity, capacityLabel, percent } = context;
  const amount = `${count(used)} / ${capacityLabel} Tokens`;
  return <section aria-label="上下文窗口" className="space-y-(--ole-spacing-4)">
    <div className={rowStyle}>
      <span className="min-w-0 wrap-anywhere font-medium">{label ?? "上下文窗口"}</span>
      {percent !== undefined && <span className={cn(numberStyle, "font-semibold")}>{formatPercent(percent)} 已用</span>}
      {capacity === 0 && <span className={labelStyle}>总量为 0</span>}
    </div>
    <p className={cn(labelStyle, "tabular-nums")}>{amount}</p>
    {percent !== undefined && <Meter value={Math.min(percent, 100)} max={100} aria-label="上下文已用"
      aria-valuetext={`${formatPercent(percent)} 已用，${amount}`}>
      <MeterTrack className="h-1.5 rounded-xs bg-muted">
        <MeterIndicator className={cn("h-full bg-[color:var(--ole-accent-blue-ui)]",
          percent > 0 && "min-w-(--ole-spacing-4)")} />
      </MeterTrack>
    </Meter>}
  </section>;
}

export function formatCost(cost: NonNullable<AgentComposerUsage["cost"]>) {
  const currency = cost.currency.trim().toUpperCase();
  if (cost.status === "unavailable" || !nonNegative(cost.amount) || !/^[A-Z]{3}$/.test(currency)) return "暂无费用数据";
  const amount = new Intl.NumberFormat("zh-CN", {
    style: "currency", currency, currencyDisplay: currency === "CNY" ? "narrowSymbol" : "code",
  }).format(cost.amount);
  return `${amount} (${cost.status === "estimated" ? "估算" : "已记录"})`;
}

function billingLines(cost: NonNullable<AgentComposerUsage["cost"]>) {
  const { detail, sourceLabel } = cost;
  if (!sourceLabel && !detail) return [];
  // Older providers send metadata and a worked formula together in plain text.
  const basis = sourceLabel?.match(/^(.+?)\s+([^\s]+区)参考价$/u);
  const rates = detail?.match(/输入\s+(\d+(?:\.\d+)?)[、，]\s*输出\s+(\d+(?:\.\d+)?)[、，]\s*缓存命中\s+(\d+(?:\.\d+)?)/u);
  const demo = detail?.includes("演示用量按文字和附件名称估算。");
  const currency = cost.currency.trim().toUpperCase();
  if (basis && rates && demo && /^[A-Z]{3}$/.test(currency)
    && /[／/]百万 Token/u.test(detail ?? "") && rates.slice(1).every((rate) => nonNegative(Number(rate)))) {
    const unit = new Intl.NumberFormat("zh-CN", {
      style: "currency", currency, currencyDisplay: currency === "CNY" ? "narrowSymbol" : "code",
      minimumFractionDigits: 0, maximumFractionDigits: 10,
    });
    return [
      `计价基准：${basis[1]} (${basis[2]})`,
      `单价 / 百万 Token：输入 ${unit.format(Number(rates[1]))} · 输出 ${unit.format(Number(rates[2]))} · 缓存命中 ${unit.format(Number(rates[3]))}`,
      "演示环境按文本及附件名估算，仅供参考",
    ];
  }
  const notes = (detail ?? "").split(/(?<=[。；\n])/u).map((line) => line.trim())
    .filter((line) => line && !/^(?:费用\s*[=＝]|未舍入参考值)/u.test(line));
  return [...(sourceLabel ? [sourceLabel] : []), ...notes];
}

function UsageDetails({ context, tokens }: Pick<AgentComposerUsage, "tokens"> & { context?: ContextSummary }) {
  const cache = [
    { label: "缓存读取", value: tokens?.cacheRead },
    { label: "缓存写入", value: tokens?.cacheWrite },
  ];
  return <>
    <dl className="space-y-(--ole-spacing-4)">
      {context?.legend.map(({ id, label, tokens: value }) => <div key={id} className={rowStyle}>
        <dt className={labelStyle}>{label}</dt>
        <dd className={numberStyle}>{count(value)} Tokens</dd>
      </div>)}
      {context?.remaining !== undefined && <div className={rowStyle}>
        <dt className={labelStyle}>剩余</dt>
        <dd className={numberStyle}>{count(context.remaining)} Tokens</dd>
      </div>}
      {cache.filter(({ value }) => nonNegative(value)).map(({ label, value }) => <div key={label} className={rowStyle}>
        <dt className={labelStyle}>{label}</dt><dd className={numberStyle}>{count(value)} Tokens</dd>
      </div>)}
    </dl>
    {context && context.legend.length > 0 && context.used !== undefined && !context.balanced &&
      <p className={labelStyle}>分类合计超过已用总量</p>}
    {cache.some(({ value }) => nonNegative(value)) &&
      <p className={labelStyle}>已上报的缓存读写计入输入。</p>}
  </>;
}

export function AgentComposerUsagePanel({ usage, model }: { usage: AgentComposerUsage; model?: {id: string; label: string} }) {
  const { tokens, cost, limits = [] } = usage;
  const context = usage.context ? summarizeContext(usage.context) : undefined;
  const isSelected = (item: AgentComposerUsageLimit) => !!model && (item.modelId ? item.modelId === model.id : item.modelGroup === model.label);
  const current = limits.filter(isSelected);
  const ordered = model ? [...current, ...limits.filter(item => !isSelected(item))] : limits;
  const quotaSummary = summarizeLimits(model ? current : limits);
  const billing = cost ? billingLines(cost) : [];
  const counts = [
    { label: "输入", value: tokens?.input },
    { label: "输出", value: tokens?.output },
    { label: "合计", value: tokens?.total },
  ];
  return <div data-slot="agent-composer-usage-content" className="space-y-(--ole-spacing-8) text-xs tabular-nums">
    {context ? <ContextMeter context={context} /> : <p className={labelStyle}>暂无上下文用量数据</p>}
    <section aria-label="请求用量" className="space-y-(--ole-spacing-4) border-t border-border pt-(--ole-spacing-8)">
      {tokens ? <>
        <p className={labelStyle}>{tokens.label ?? "请求用量"} / Tokens</p>
        <dl className="grid grid-cols-3 gap-(--ole-spacing-8)">
          {counts.map(({ label, value }) => <div key={label} className="min-w-0">
            <dt className={cn(labelStyle, "text-[11px]")}>{label}</dt>
            <dd className="wrap-anywhere text-sm font-semibold text-foreground tabular-nums">{count(value)}</dd>
          </div>)}
        </dl>
      </> : <p className={labelStyle}>暂无请求用量数据</p>}
    </section>
    <section data-slot="agent-composer-usage-cost" aria-label="费用" className="space-y-(--ole-spacing-4) border-t border-border pt-(--ole-spacing-8)">
      {cost && billing.length > 0 ? <details>
        <summary className="flex cursor-pointer list-none items-center gap-(--ole-spacing-8) rounded-sm focus-visible:ring-2 focus-visible:ring-ring">
          <span className={cn(labelStyle, "flex-1")}>{cost.label ?? "参考费用"}</span>
          <span className={cn(numberStyle, "font-semibold")}>{formatCost(cost)}</span>
          <span className="inline-grid size-5 shrink-0 place-items-center rounded-full border border-input text-muted-foreground" aria-hidden="true">?</span>
          <span className="sr-only">计费说明</span>
        </summary>
        <div data-slot="agent-composer-billing"
          className="mt-(--ole-spacing-4) space-y-(--ole-spacing-2) rounded-sm bg-muted px-(--ole-spacing-8) py-(--ole-spacing-4) text-[11px] leading-relaxed wrap-anywhere text-muted-foreground">
          {billing.map((line, index) => <p key={index}>{line}</p>)}
        </div>
      </details> : <div className={rowStyle}>
        <span className={labelStyle}>{cost?.label ?? "参考费用"}</span>
        <span className={cn(numberStyle, "font-semibold")}>{cost ? formatCost(cost) : "暂无费用数据"}</span>
      </div>}
    </section>
    <Accordion className="border-t border-border pt-1">
      <AccordionItem value="details" className="border-border">
        <AccordionTrigger data-slot="agent-composer-usage-details-trigger" className={accordionTriggerStyle}>
          用量明细
        </AccordionTrigger>
        <AccordionPanel data-slot="agent-composer-usage-details" className="space-y-1 px-1 py-1.5 text-xs">
          <UsageDetails context={context} tokens={tokens} />
        </AccordionPanel>
      </AccordionItem>
      <AccordionItem value="quota">
        <AccordionTrigger data-slot="agent-composer-limits-trigger" aria-label="模型额度" aria-description={quotaSummary}
          className={accordionTriggerStyle}>
          <span className="min-w-0 flex-1">模型额度</span>
          <span aria-hidden="true" className="text-xs font-normal text-muted-foreground tabular-nums">{quotaSummary}</span>
        </AccordionTrigger>
        <AccordionPanel className="px-1 py-1.5">
          <UsageLimits limits={ordered} />
        </AccordionPanel>
      </AccordionItem>
    </Accordion>
  </div>;
}

function remainingQuota({ remainingPercent, unlimited }: AgentComposerUsageLimit) {
  return !unlimited && nonNegative(remainingPercent) && remainingPercent <= 100 ? remainingPercent : undefined;
}

function summarizeLimits(limits: readonly AgentComposerUsageLimit[]) {
  if (!limits.length) return unknown;
  let lowest: number | undefined;
  for (const limit of limits) {
    const remaining = remainingQuota(limit);
    if (remaining !== undefined && (lowest === undefined || remaining < lowest)) lowest = remaining;
  }
  if (lowest !== undefined) return `剩余 ${formatPercent(lowest)}`;
  return limits.every(({ unlimited }) => unlimited) ? "无上限" : "余量未知";
}

function UsageLimits({ limits }: { limits: readonly AgentComposerUsageLimit[] }) {
  const groups = new Map<string, AgentComposerUsageLimit[]>();
  for (const item of limits) {
    const group = groups.get(item.modelGroup);
    if (group) group.push(item);
    else groups.set(item.modelGroup, [item]);
  }
  return <section data-slot="agent-composer-limits-content" aria-label="模型额度" className="space-y-(--ole-spacing-8) text-xs">
    {!groups.size && <p className={labelStyle}>暂无模型限额数据</p>}
    {Array.from(groups, ([modelGroup, items]) => <div key={modelGroup} data-slot="agent-composer-limit-group"
      className="space-y-(--ole-spacing-4) border-border not-first:border-t not-first:pt-(--ole-spacing-8)">
      <h3 className="wrap-anywhere font-medium text-foreground">{modelGroup}</h3>
      <ul className="space-y-(--ole-spacing-6)">
        {items.map((item) => {
          const { id, label, unlimited, resetAt } = item;
          const remaining = remainingQuota(item);
          const state = remaining !== undefined ? `剩余 ${formatPercent(remaining)}` : unlimited ? "无上限" : "余量未知";
          const timestamp = resetAt && /(?:Z|[+-]\d{2}:\d{2})$/i.test(resetAt) ? Date.parse(resetAt) : NaN;
          return <li key={id} data-slot="agent-composer-limit-row" className="space-y-1">
            <div className={rowStyle}>
              <span className="min-w-0 truncate tabular-nums" title={label}>{label}
                {Number.isFinite(timestamp) ? <> · <time dateTime={resetAt} title={resetTitle.format(timestamp)}>{resetFormat.format(timestamp)} 重置</time></>
                  : !unlimited && " · 重置时间未知"}
              </span>
              <span className={numberStyle}>{state}</span>
            </div>
            {remaining !== undefined && <Meter value={remaining} max={100}
              aria-label={`${modelGroup} ${label}剩余`} aria-valuetext={state}>
              <MeterTrack className="h-1 rounded-full bg-muted">
                <MeterIndicator className={cn("h-full motion-reduce:transition-none", remaining < 20 ? "bg-[color:var(--ole-feedback-warning-ui)]" : "bg-muted-foreground")} />
              </MeterTrack>
            </Meter>}
          </li>;
        })}
      </ul>
    </div>)}
  </section>;
}

export function AgentComposerSettingsPopup(props: Pick<ComponentProps<typeof PopoverPopup>, "children" | "initialFocus" | "finalFocus" | "anchor">) {
  return <PopoverPopup {...props} align="end" side="top" collisionPadding={12}
    positionerClassName="w-80 max-w-[min(var(--available-width,100dvw),calc(100dvw-var(--ole-spacing-24)))] motion-reduce:transition-none"
    viewportClassName="max-h-[var(--available-height,100dvh)] overscroll-y-contain motion-reduce:**:transition-none"
    className="w-full min-w-0 motion-reduce:transition-none" />;
}
