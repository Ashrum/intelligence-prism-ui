"use client";

import { ChartNoAxesColumnIncreasing, X } from "lucide-react";
import { useRef, type ComponentProps } from "react";
import { cn } from "../cn.js";
import { Button } from "../coss/button.js";
import { Meter, MeterIndicator, MeterTrack } from "../coss/meter.js";
import { Popover, PopoverClose, PopoverPopup, PopoverTitle, PopoverTrigger, type PopoverCreateHandle } from "../coss/popover.js";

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
    detail?: string;
  };
}

const numberFormat = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
const resetFormat = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric", month: "numeric", day: "numeric",
  hour: "2-digit", minute: "2-digit", timeZoneName: "short",
});
const unknown = "暂无数据";
const title = "用量与费用";
const sectionStyle = "space-y-(--ole-spacing-8) border-t border-border pt-(--ole-spacing-12)";
const labelStyle = "min-w-0 wrap-anywhere text-muted-foreground";
const rowStyle = "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-(--ole-spacing-8)";
const numberStyle = "max-w-full text-end wrap-anywhere tabular-nums";

function nonNegative(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function count(value: number | undefined) {
  return nonNegative(value) ? numberFormat.format(value) : unknown;
}

function formatPercent(value: number) {
  if (value > 0 && value < 0.01) return "<0.01%";
  if (value > 99.99 && value < 100) return "<100%";
  if (value > 100 && value < 100.01) return ">100%";
  return `${numberFormat.format(value)}%`;
}

function contextColor(id: string) {
  if (id === "instructions-tools") return "bg-[color:var(--ole-chart-categorical-series-1)]";
  if (id === "conversation") return "bg-[color:var(--ole-chart-categorical-series-2)]";
  return "bg-[color:var(--ole-chart-categorical-series-8)]";
}

function ContextDetails({ context, summarizeOnNarrow }: {
  context: AgentComposerContextUsage;
  summarizeOnNarrow?: boolean;
}) {
  const { label, capacityTokens } = context;
  const used = nonNegative(context.usedTokens) ? context.usedTokens : undefined;
  const capacity = nonNegative(capacityTokens) ? capacityTokens : undefined;
  const capacityLabel = capacityTokens === null ? "无上限" : count(capacity);
  const ratio = used !== undefined && capacity !== undefined && capacity > 0 ? used / capacity * 100 : undefined;
  const percent = nonNegative(ratio) ? ratio : undefined;
  const segments = (context.segments ?? []).filter(({ tokens }) => nonNegative(tokens));
  const classified = segments.reduce((sum, segment) => sum + segment.tokens, 0);
  const balanced = used !== undefined && classified <= used;
  const legend = segments.map(({ id, label: name, tokens }) => ({ id, name, tokens, color: contextColor(id) }));
  if (segments.length && balanced && classified < used) {
    legend.push({ id: "_other", name: "其他已用", tokens: used - classified, color: contextColor("") });
  }
  const remaining = used !== undefined && capacity !== undefined ? Math.max(capacity - used, 0) : undefined;
  return <section className={sectionStyle} aria-label="上下文窗口">
    <div className="flex flex-wrap items-baseline justify-between gap-(--ole-spacing-4)">
      <h3 className="font-medium">上下文窗口</h3>
      {percent !== undefined && <span className="font-semibold tabular-nums">{formatPercent(percent)} 已用</span>}
    </div>
    {label && <p className={labelStyle}>{label}</p>}
    <dl className="space-y-(--ole-spacing-4)">
      <div className={rowStyle}><dt className={labelStyle}>已用 / 总量</dt>
        <dd className={numberStyle}>{count(used)} / {capacityLabel} Tokens</dd></div>
      {percent === undefined && capacityTokens !== null && <div className={rowStyle}>
        <dt className={labelStyle}>已用比例</dt><dd className={numberStyle}>{capacity === 0 ? "总量为 0" : unknown}</dd>
      </div>}
    </dl>
    {percent !== undefined && <Meter value={Math.min(percent, 100)} max={100} aria-label="上下文已用"
      aria-valuetext={`${formatPercent(percent)} 已用，${count(used)} / ${capacityLabel} Tokens`}>
      <MeterTrack className="rounded-xs">
        <MeterIndicator className="flex h-full motion-reduce:transition-none">
          {balanced && legend.map(({ id, color, tokens }) => tokens > 0 &&
            <span key={id} aria-hidden="true" className={cn("h-full basis-0", color)} style={{ flexGrow: tokens }} />)}
        </MeterIndicator>
      </MeterTrack>
    </Meter>}
    {(legend.length > 0 || remaining !== undefined) && <dl
      className={cn("space-y-(--ole-spacing-4)", summarizeOnNarrow && "max-sm:hidden")}>
      {legend.map(({ id, name, tokens, color }) => <div key={id} className={rowStyle}>
        <dt className={cn(labelStyle, "flex items-center gap-(--ole-spacing-8)")}>
          {balanced && <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-xs", color)} />}{name}
        </dt>
        <dd className={numberStyle}>{count(tokens)}</dd>
      </div>)}
      {remaining !== undefined && <div className={rowStyle}>
        <dt className={cn(labelStyle, "flex items-center gap-(--ole-spacing-8)")}>
          <span aria-hidden="true" className="size-2 shrink-0 rounded-xs bg-input" />剩余
        </dt>
        <dd className={numberStyle}>{count(remaining)}</dd>
      </div>}
    </dl>}
    {segments.length > 0 && used !== undefined && !balanced &&
      <p className={labelStyle}>分类合计超过已用总量</p>}
  </section>;
}

function ModelLimits({ limits = [] }: { limits?: readonly AgentComposerUsageLimit[] }) {
  const groups = new Map<string, AgentComposerUsageLimit[]>();
  for (const item of limits) {
    const group = groups.get(item.modelGroup);
    if (group) group.push(item);
    else groups.set(item.modelGroup, [item]);
  }
  return <section className={sectionStyle} aria-label="模型限额">
    <h3 className="font-medium">模型限额</h3>
    {!groups.size && <p className={labelStyle}>暂无模型限额数据</p>}
    {Array.from(groups, ([modelGroup, items]) => <div key={modelGroup} className="space-y-(--ole-spacing-8)">
      <p className="font-medium wrap-anywhere">{modelGroup}</p>
      <ul className="space-y-(--ole-spacing-8)">
        {items.map(({ id, label, remainingPercent, unlimited, resetAt }) => {
          const percent = !unlimited && nonNegative(remainingPercent) && remainingPercent <= 100
            ? remainingPercent
            : undefined;
          const remainingLabel = percent === undefined ? (unlimited ? "无上限" : "余量未知") : `剩余 ${formatPercent(percent)}`;
          const timestamp = resetAt && /(?:Z|[+-]\d{2}:\d{2})$/i.test(resetAt) ? Date.parse(resetAt) : NaN;
          return <li key={id} className="space-y-(--ole-spacing-4)">
            <div className={rowStyle}><span className={labelStyle}>{label}</span>
              <span className={numberStyle}>{remainingLabel}</span></div>
            {percent !== undefined && <Meter value={percent} max={100} aria-label={`${modelGroup} ${label}剩余`}
              aria-valuetext={remainingLabel}>
              <MeterTrack className="h-1.5 rounded-xs"><MeterIndicator className="h-full motion-reduce:transition-none" /></MeterTrack>
            </Meter>}
            {Number.isFinite(timestamp) ? <p className={labelStyle}>重置于 <time dateTime={resetAt}>{resetFormat.format(timestamp)}</time></p>
              : !unlimited && <p className={labelStyle}>重置时间未知</p>}
          </li>;
        })}
      </ul>
    </div>)}
  </section>;
}

function formatCost(cost: NonNullable<AgentComposerUsage["cost"]>) {
  const currency = cost.currency.trim().toUpperCase();
  if (cost.status === "unavailable" || !nonNegative(cost.amount) || !/^[A-Z]{3}$/.test(currency)) return "暂无费用数据";
  const minimum = 1e-10;
  const format = new Intl.NumberFormat("zh-CN", {
    style: "currency", currency, currencyDisplay: "code", maximumFractionDigits: 10,
  });
  const amount = cost.amount > 0 && cost.amount < minimum ? `< ${format.format(minimum)}` : format.format(cost.amount);
  return `${amount}（${cost.status === "estimated" ? "估算" : "已记录"}）`;
}

function RequestUsage({ tokens, cost, showUnreportedCache = false }: Pick<AgentComposerUsage, "tokens" | "cost"> & {
  showUnreportedCache?: boolean;
}) {
  const counts = [
    { label: nonNegative(tokens?.cacheRead) || nonNegative(tokens?.cacheWrite) ? "输入（含缓存）" : "输入", value: tokens?.input },
    { label: "输出", value: tokens?.output },
    { label: "合计", value: tokens?.total },
  ];
  const cache = [
    { label: "缓存读取", value: tokens?.cacheRead },
    { label: "缓存写入", value: tokens?.cacheWrite },
  ].filter(({ value }) => showUnreportedCache || nonNegative(value));
  return <section className={sectionStyle} aria-label="请求用量与费用">
    <h3 className="font-medium">请求用量与费用</h3>
    {tokens ? <>
      <p className={labelStyle}>{tokens.label ?? "用量"} / Tokens</p>
      <dl className="grid grid-cols-3 gap-(--ole-spacing-8)">
        {counts.map(({ label, value }) => <div key={label} className="min-w-0">
          <dt className={labelStyle}>{label}</dt><dd className="wrap-anywhere tabular-nums">{count(value)}</dd>
        </div>)}
      </dl>
    </> : <p className={labelStyle}>暂无请求用量数据</p>}
    {cache.length > 0 && <dl className="space-y-(--ole-spacing-4)">
      {cache.map(({ label, value }) => <div key={label} className={rowStyle}>
        <dt className={labelStyle}>{label}</dt><dd className={numberStyle}>{nonNegative(value) ? count(value) + " Tokens" : "未上报"}</dd>
      </div>)}
    </dl>}

    {cost?.detail && <p className={labelStyle}>{cost.detail}</p>}
  </section>;
}

function ContextSection({ context, summarizeOnNarrow }: Pick<AgentComposerUsage, "context"> & { summarizeOnNarrow?: boolean }) {
  return context ? <ContextDetails context={context} summarizeOnNarrow={summarizeOnNarrow} />
    : <section className={sectionStyle} aria-label="上下文窗口">
    <h3 className="font-medium">上下文窗口</h3><p className={labelStyle}>暂无上下文用量数据</p>
  </section>;
}

export function AgentComposerUsageSummary({ usage }: { usage: AgentComposerUsage }) {
  return <>
    <ContextSection context={usage.context} summarizeOnNarrow />
    <RequestUsage tokens={usage.tokens} showUnreportedCache />
  </>;
}

export function AgentComposerSettingsPopup(props: Pick<ComponentProps<typeof PopoverPopup>, "children" | "initialFocus" | "finalFocus">) {
  return <PopoverPopup {...props} align="end" side="top" collisionPadding={12}
    positionerClassName="w-88 max-w-[min(var(--available-width,100dvw),calc(100dvw-var(--ole-spacing-24)))]"
    viewportClassName="max-h-[min(var(--available-height,100dvh),40rem)] overscroll-y-contain"
    className="w-full min-w-0" />;
}

export function AgentComposerUsagePopover({ usage, triggerId, handle }: {
  usage: AgentComposerUsage;
  triggerId: string;
  handle: ReturnType<typeof PopoverCreateHandle>;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  return <Popover handle={handle} onOpenChange={(open, { reason }) => {
    returnFocus.current = !open && (reason === "escape-key" || reason === "close-press");
  }}>
    <PopoverTrigger ref={trigger} id={triggerId} aria-label={title} title={title}
      render={<Button type="button" variant="ghost" size="sm" className="@max-sm/agent-actions:px-(--ole-spacing-4)" />}>
      <ChartNoAxesColumnIncreasing aria-hidden="true" />
      <span className="@max-sm/agent-actions:hidden">{title}</span>
      <span className="hidden @max-sm/agent-actions:inline">用量</span>
    </PopoverTrigger>
    <AgentComposerSettingsPopup initialFocus={close}
      finalFocus={() => returnFocus.current ? trigger.current : false}>
      <div className="space-y-(--ole-spacing-12) text-sm">
        <div className="flex items-start justify-between gap-(--ole-spacing-8)">
          <div className="min-w-0 space-y-(--ole-spacing-4) py-(--ole-spacing-4)">
            <PopoverTitle className="text-base">{title}</PopoverTitle>
            {usage.sourceLabel && <p className={labelStyle}>{usage.sourceLabel}</p>}
          </div>
          <PopoverClose ref={close} aria-label="关闭用量与费用" render={<Button type="button" variant="ghost" size="icon-sm" />}>
            <X aria-hidden="true" />
          </PopoverClose>
        </div>
        <dl><div className={rowStyle}>
          <dt className={labelStyle}>{usage.cost?.label ?? "费用"}</dt>
          <dd className={cn(numberStyle, "font-semibold")}>{usage.cost ? formatCost(usage.cost) : "暂无费用数据"}</dd>
        </div></dl>
        <ContextSection context={usage.context} />
        <RequestUsage tokens={usage.tokens} cost={usage.cost} />
        <ModelLimits limits={usage.limits} />
      </div>
    </AgentComposerSettingsPopup>
  </Popover>;
}
