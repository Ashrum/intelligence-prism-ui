import { useReducer, useState } from "react";
import { Badge, Button, Collapsible, CollapsiblePanel, CollapsibleTrigger, Field, FieldLabel, Input, Timeline, type TimelineEvent } from "@ole/ui";
import { DemoSection } from "./demo-section";
import { GallerySelect } from "./gallery-select";

const sources = { all: "全部来源", intake: "材料接收", model: "模型建议", rule: "规则校验", teacher: "教师复核" };
type Source = Exclude<keyof typeof sources, "all">;
const orientations = { vertical: "纵向", horizontal: "横向" } as const;
const sample = { submission: "样例答卷 A-12", question: "第 6 题", version: "V2", fullScore: 6, suggested: 4 } as const;
const actors: Record<Source, string> = { intake: "材料接收服务", model: "批阅模型", rule: "评分规则引擎", teacher: "示例教师" };
const timeFormat = new Intl.DateTimeFormat("zh-CN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Shanghai" });
type AuditEvent = TimelineEvent & { origin: Source; before: string; after: string; basis: string; object: string; version: string };
type AuditState = { phase: "received" | "suggested" | "checked"; events: AuditEvent[]; awards: number[] };
type Action = { type: "generate" | "validate" | "undo" } | { type: "confirm"; score: number; reason: string };
const scoreLabel = (score?: number) => score === undefined ? "待人工核验" : `${score} / ${sample.fullScore} 分`;
const validScore = (score: number) => Number.isFinite(score) && score >= 0 && score <= sample.fullScore && Number.isInteger(score * 2);

function receipt(index: number, origin: Source, title: string, before: string, after: string, basis: string): AuditEvent {
  const date = new Date(Date.UTC(2026, 11, 1, 1, index));
  return { id: `A-12-Q6-V2-${index}`, title, dateTime: date.toISOString(), timeLabel: timeFormat.format(date), origin, source: sources[origin],
    actor: `操作者 · ${actors[origin]}`, object: `${sample.submission} · ${sample.question}`, version: sample.version, before, after, basis };
}
const initial: AuditState = { phase: "received", awards: [], events: [
  receipt(0, "intake", "答卷已接收", "等待答卷", "材料可读", "已匹配第 6 题答题区与 V2 评分标准。"),
] };
function advance(state: AuditState, action: Action): AuditState {
  const index = state.events.length;
  const append = (event: AuditEvent) => [...state.events, event];
  if (action.type === "generate" && state.phase === "received") return { ...state, phase: "suggested",
    events: append(receipt(index, "model", "AI 给出建议分", "暂无建议", scoreLabel(sample.suggested), "已写出对称轴，缺少由等距两点推导对称轴的过程。")) };
  if (action.type === "validate" && state.phase === "suggested") return { ...state, phase: "checked",
    events: append(receipt(index, "rule", "分值规则校验通过", "待校验", "校验通过", "建议分在 0 至 6 分范围内，符合 0.5 分步长，评分标准为 V2。")) };
  const previous = state.awards.at(-1);
  if (action.type === "confirm" && state.phase === "checked" && validScore(action.score) && action.reason.trim() && action.score !== previous) {
    return { ...state, awards: [...state.awards, action.score], events: append(receipt(index, "teacher",
      action.score === sample.suggested ? "教师采纳建议分" : "教师改判分值", scoreLabel(previous), scoreLabel(action.score), action.reason.trim())) };
  }
  if (action.type === "undo" && previous !== undefined) return { ...state, awards: state.awards.slice(0, -1), events: append(receipt(index, "teacher",
    "教师撤销上次复核", scoreLabel(previous), scoreLabel(state.awards.at(-2)), "撤销上次教师决定，恢复该决定之前的核验状态。")) };
  return state;
}

function EventEvidence({ event }: { event: AuditEvent }) {
  return <Collapsible className="min-w-0 w-full">
    <CollapsibleTrigger render={<Button size="xs" variant="link" />}>查看记录依据</CollapsibleTrigger>
    <CollapsiblePanel className="grid min-w-0 gap-1 pt-1 text-sm">
      <p>{event.object} · {event.version}</p>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1">
        <dt>操作前</dt><dd>{event.before}</dd><dt>操作后</dt><dd>{event.after}</dd><dt>依据</dt><dd>{event.basis}</dd>
      </dl>
    </CollapsiblePanel>
  </Collapsible>;
}

export function GradingTimelineDemo() {
  return <DemoSection id="grading-timeline" title="AI 批阅流转与教师复核记录" lang="zh-CN"><GradingTimelineStage /></DemoSection>;
}

function GradingTimelineStage() {
  const [state, dispatch] = useReducer(advance, initial);
  const [orientation, setOrientation] = useState<keyof typeof orientations>("vertical");
  const [source, setSource] = useState<keyof typeof sources>("all");
  const [score, setScore] = useState("");
  const [reason, setReason] = useState("");
  const latest = state.events.at(-1)!;
  const verified = state.awards.at(-1);
  const numericScore = score.trim() ? Number(score) : NaN;
  const ready = state.phase === "checked";
  return <>
    <div className="grid min-w-0 max-w-3xl gap-4">
      <p className="text-ui-hint text-muted-foreground">合成答卷 A-12 · 第 6 题 · 评分标准 V2 · 满分 6 分</p>
      <span className="sr-only" role="status" aria-atomic="true">{state.events.length > 1 && `${latest.timeLabel}，${latest.title}，${latest.after}。`}</span>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" disabled={state.phase !== "received"} onClick={() => {
          dispatch({ type: "generate" }); setScore(String(sample.suggested));
        }}>生成 AI 建议</Button>
        <Button size="sm" variant="outline" disabled={state.phase !== "suggested"} onClick={() => dispatch({ type: "validate" })}>运行规则校验</Button>
        <Badge variant={verified === undefined ? "outline" : "secondary"}>教师核验分 · {scoreLabel(verified)}</Badge>
      </div>
      <form aria-label="教师复核" className="grid min-w-0 gap-2 border-y border-border py-3" onSubmit={(event) => {
        event.preventDefault();
        if (!ready || !validScore(numericScore) || !reason.trim() || numericScore === verified) return;
        dispatch({ type: "confirm", score: numericScore, reason }); setReason("");
      }}>
        <div className="flex flex-wrap items-end gap-3">
          <Field className="w-28"><FieldLabel>核验分值</FieldLabel><Input type="number" min={0} max={sample.fullScore} step={0.5} required disabled={!ready}
            value={score} onChange={(event) => setScore(event.target.value)} /></Field>
          <Field className="min-w-0 flex-1 basis-48"><FieldLabel>复核依据</FieldLabel><Input required disabled={!ready} value={reason} onChange={(event) => setReason(event.target.value)} /></Field>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" disabled={!ready || !validScore(numericScore) || !reason.trim() || numericScore === verified}>确认复核</Button>
          <Button type="button" size="sm" variant="outline" disabled={verified === undefined} onClick={() => dispatch({ type: "undo" })}>撤销上次复核</Button>
        </div>
      </form>
      <div className="flex flex-wrap gap-3">
        <GallerySelect label="事件来源" showLabel options={sources} value={source} onValueChange={setSource} />
        <GallerySelect label="时间线方向" showLabel options={orientations} value={orientation} onValueChange={setOrientation} />
      </div>
      <Timeline label="批阅事件" orientation={orientation} events={state.events.filter((event) => source === "all" || event.origin === source)}
        empty="所选来源暂无记录" renderContent={(event) => <EventEvidence event={event} />} />
    </div>
  </>;
}
