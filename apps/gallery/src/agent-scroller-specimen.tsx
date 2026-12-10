import { Button, EmptyDescription, EmptyTitle } from "@ole/ui";
import {
  AgentMessage, AgentThread, AiMotionMatrix, PromptSuggestions,
  type MessageScrollerHandle, type MessageScrollerPosition, type MessageScrollerReadingState, type PromptSuggestion,
} from "@ole/ui/ai";
import { Fragment, memo, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { GallerySelect } from "./gallery-select";

const sessions = { lessons: "函数单元备课", review: "单元讲评复盘" };
type Session = keyof typeof sessions;
type Row = { id: string; role: "user" | "assistant"; text: string; revision?: number; chunks?: readonly string[] };

const questions = {
  lessons: ["怎样引入一次函数？", "哪一题适合让学生先观察图像？", "怎样检查学生理解了斜率？"],
  review: ["讲评课应先讲哪道题？", "怎样区分计算错误和概念误解？", "如何安排课后订正？"],
};
const notes = {
  lessons: [
    "从两种计费方案入手。让学生先比较起步价，再计算同一段路程的总价，最后把两组数据画到同一张坐标图上。",
    "保留一条经过原点的直线和一条起点不为零的直线。请学生说清横轴、纵轴和交点各表示什么，再写出关系式。",
    "给两条斜率不同的直线，请学生用同样的横向增量比较纵向变化，并用一句话解释哪条线变化更快。",
  ],
  review: [
    "先讲两种解法分歧最明显的题。把两份匿名作答并列，让学生找出最早出现分歧的步骤。",
    "抽取同一小题的两种典型作答。一种保留正确关系式但算错结果，另一种从关系列式就开始出错。请学生明确订正发生在哪一步。",
    "安排一道同结构、不同数据的迁移题，要求学生补一句理由。下节课按理由归类复核，再决定是否需要重讲。",
  ],
};
const followUps = [
  { id: "starter", label: "给我一道课堂导入题" },
  { id: "mistakes", label: "整理三条常见误区" },
  { id: "check", label: "设计一项随堂检测" },
] satisfies PromptSuggestion[];
// Fixed, trusted fixtures generated with Temml 0.13.4 renderToString (no runtime parser or HTML from users).
const math: Record<string, string> = {
  "y=kx+b": "<math><mrow><mi>y</mi><mo>=</mo><mi>k</mi><mi>x</mi><mo>+</mo><mi>b</mi></mrow></math>",
  "y=2x+3": "<math><mrow><mi>y</mi><mo>=</mo><mn>2</mn><mi>x</mi><mo>+</mo><mn>3</mn></mrow></math>",
  "y=3x+1": "<math><mrow><mi>y</mi><mo>=</mo><mn>3</mn><mi>x</mi><mo>+</mo><mn>1</mn></mrow></math>"
};
const growth = [
  "① 先看起点。用打车费用作例子：还没行驶就要付多少？请把起步价标在纵轴上。",
  "② 再看变化。每多走一千米就多付两元。让学生把表格里的相邻两行连起来，写出 $y=2x+3$，并说明每个数的单位。",
  "③ 对照两条直线。把第二种方案 $y=3x+1$ 画在同一坐标系，让同桌分别从交点两侧各选一个里程，判断哪种方案更便宜。",
  "④ 离堂检测。只改起步价，再画一次图。用 $y=kx+b$ 解释哪一部分移动了、哪一部分没变；不要只交一个数值。",
];
const starters = [
  "板书两笔车费：0 千米 3 元，1 千米 5 元。请学生预测 4 千米时的费用，并说明依据。",
  "先收集三种判断：把起步价当斜率、只比较截距、忘记限定自变量范围。用下面的例子逐一反证。",
  "给每组一张计费表，让一位学生列式、一位学生画图，再交换解释交点的含义。",
];

function readingStore() {
  let state: MessageScrollerReadingState = { following: true, distanceToEnd: 0, unreadCount: 0 };
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(next: MessageScrollerReadingState) { state = next; listeners.forEach(notify => notify()); },
    subscribe(notify: () => void) { listeners.add(notify); return () => { listeners.delete(notify); }; },
  };
}

function Readout({ store }: { store: ReturnType<typeof readingStore> }) {
  const { following, distanceToEnd, unreadCount } = useSyncExternalStore(store.subscribe, store.get, store.get);
  return <div data-reading-report="" aria-live="off" className="flex flex-wrap gap-x-3 text-xs tabular-nums text-muted-foreground">
    <span>粘底：{following ? "开" : "关"}</span><span>距底 {distanceToEnd} px</span><span>未读 {unreadCount}</span>
  </div>;
}

function richLine(text: string) {
  return text.split(/(\$[^$]+\$)/g).map((part, i) => {
    const source = part.slice(1, -1);
    return part.startsWith("$") && Object.hasOwn(math, source)
      ? <span key={i} data-renderer="temml" className="[font-family:var(--ole-typography-font-family-math)]"
          dangerouslySetInnerHTML={{ __html: math[source]! }} />
      : <Fragment key={i}>{part}</Fragment>;
  });
}

function StreamingTail({ active }: { active: boolean }) {
  const [retained, setRetained] = useState(active);
  useEffect(() => {
    if (active) { setRetained(true); return; }
    if (!retained) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setRetained(false); return; }
    const timer = window.setTimeout(() => setRetained(false), 150);
    return () => window.clearTimeout(timer);
  }, [active, retained]);
  if (!active && !retained) return null;
  return <div data-stream-tail={active ? "active" : "leaving"} aria-hidden={!active}
    className={active ? "grid grid-rows-[1fr] opacity-100" : "grid grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity] duration-150 motion-reduce:transition-none"}>
    <div className="overflow-hidden"><span className="inline-flex items-center gap-1.5 pt-1 text-ui-hint text-muted-foreground">
      <AiMotionMatrix state="generating" size="sm" shape="rounded" />正在生成
    </span></div>
  </div>;
}

const TranscriptRow = memo(function TranscriptRow({ row }: { row: Row }) {
  return <AgentMessage align={row.role === "user" ? "end" : "start"} aria-label={row.role === "user" ? "教师消息" : "Agent 回复"}>
    {row.text && <div data-stream-text="" className="grid gap-2">{row.text.split("\n\n").map((line, i) => <p key={i}>{richLine(line)}</p>)}</div>}
    {row.chunks !== undefined && <StreamingTail active={row.chunks.length > 0} />}
  </AgentMessage>;
});

function historyRows(session: Session, prefix: string): Row[] {
  return questions[session].flatMap((question, index) => [
    { id: `${prefix}-${index + 1}-q`, role: "user", text: question },
    { id: `${prefix}-${index + 1}-a`, role: "assistant", text: notes[session][index]! },
  ]);
}

function initialRows(session: Session, state: string): Row[] {
  if (state === "empty") return [];
  const rows = Array.from({ length: 18 }, (_, i): Row[] => {
    const index = i % questions[session].length;
    return [
      { id: `讨论-${i}-q`, role: "user", text: `第 ${i + 1} 组 · ${questions[session][index]}` },
      { id: `讨论-${i}-a`, role: "assistant", text: notes[session][index]! },
    ];
  }).flat();
  if (state === "streaming") rows.push({ id: "课堂步骤", role: "assistant", text: growth[0]!, chunks: growth.slice(1) });
  return rows;
}

export default function AgentScrollerSpecimen({ state }: { state: string }) {
  const [session, setSession] = useState<Session>("lessons");
  const [sessionsRows, setSessionsRows] = useState(() => ({
    lessons: initialRows("lessons", state), review: initialRows("review", state),
  }));
  const [store] = useState(readingStore);
  const positions = useRef<Partial<Record<Session, MessageScrollerPosition>>>({});
  const serial = useRef(0);
  const viewport = useRef<MessageScrollerHandle>(null);
  const endControl = useRef<HTMLButtonElement>(null);
  const rows = sessionsRows[session];
  const streaming = rows.find((row) => row.chunks?.length);

  useEffect(() => {
    if (!streaming?.chunks?.length) return;
    const timer = window.setTimeout(() => {
      const [chunk, ...rest] = streaming.chunks!;
      setSessionsRows((current) => ({
        ...current,
        [session]: current[session].map((row) => row.id === streaming.id
          ? { ...row, text: [row.text, chunk].filter(Boolean).join("\n\n"), chunks: rest, revision: row.revision === undefined ? undefined : row.revision + 1 }
          : row),
      }));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [session, streaming]);

  function changeRows(update: (current: Row[]) => Row[]) {
    setSessionsRows((current) => ({ ...current, [session]: update(current[session]) }));
  }

  function switchSession(next: Session) {
    positions.current[session] = viewport.current?.getPosition();
    setSession(next);
  }

  function startTurn(item: PromptSuggestion) {
    const id = ++serial.current;
    endControl.current?.focus({ preventScroll: true });
    viewport.current?.scrollToEnd();
    changeRows((current) => [...current,
      { id: `提问-${id}`, role: "user", text: item.label },
      { id: `回复-${id}`, role: "assistant", revision: 0, text: "", chunks: [starters[followUps.findIndex(prompt => prompt.id === item.id)] ?? growth[0]!, ...growth.slice(1)] },
    ]);
  }

  return <AgentThread data-stage-specimen="" aria-label="研讨对话滚动样例"
    className="mx-auto w-full max-w-[48rem] overflow-hidden rounded-xl border border-border bg-background">
    <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-border bg-muted px-3 py-2"
      role="group" aria-label="对话滚动操作">
      <GallerySelect label="会话" size="sm" options={sessions} value={session} onValueChange={switchSession} />
      <Button size="sm" variant="ghost" disabled={!rows.length} onClick={() => {
        const earlier = historyRows(session, `历史 ${++serial.current}`);
        changeRows((current) => [...earlier, ...current]);
      }}>载入历史</Button>
      <Button size="sm" variant="ghost" disabled={!rows.length} onClick={() => {
        const next = { id: `新消息-${++serial.current}`, role: "assistant", text: notes[session][serial.current % 3]! } as const;
        changeRows((current) => [...current, next]);
      }}>追加消息</Button>
      <Button size="sm" variant="ghost" disabled={!rows.length || !!streaming} onClick={() => {
        const next = { id: `流式回复-${++serial.current}`, role: "assistant", revision: 0, text: growth[0]!, chunks: growth.slice(1) } as const;
        changeRows((current) => [...current, next]);
      }}>流式增长</Button>
      <Button ref={endControl} size="sm" variant="ghost" onClick={() => viewport.current?.scrollToEnd()}>跳到底部</Button>
      <Readout store={store} />
    </div>
    <div className="relative min-h-0 h-[clamp(16rem,52dvh,36rem)] min-w-0 px-1 py-2">
      <AgentThread.Viewport ref={viewport} conversationKey={session} rows={rows} showUnreadCount busy={!!streaming}
        initialPosition={positions.current[session]} endLabel="回到底部" onReadingStateChange={store.set}
        renderScrollButton={props => <AgentThread.ScrollButton {...props}
          label={streaming && props.unreadCount ? "正在输出 · 回到底部" : props.label} />}
        empty={<AgentThread.Empty>
          <div>
            <EmptyTitle>开始一节课的研讨</EmptyTitle>
            <EmptyDescription>选一个问题，和 Agent 一起准备课堂。</EmptyDescription>
          </div>
          <PromptSuggestions items={followUps} onSelect={startTurn} className="justify-center" />
        </AgentThread.Empty>}
        renderRow={row => <TranscriptRow row={row} />} />
    </div>
  </AgentThread>;
}
