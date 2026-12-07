import { Button, EmptyDescription, EmptyTitle } from "@ole/ui";
import {
  AgentMessage, AgentThread, AiMotionMatrix, PromptSuggestions,
  type MessageScrollerHandle, type MessageScrollerPosition, type PromptSuggestion,
} from "@ole/ui/ai";
import { useEffect, useRef, useState } from "react";
import { GallerySelect } from "./gallery-select";

const sessions = { lessons: "函数单元备课", review: "单元讲评复盘" };
type Session = keyof typeof sessions;
type Row = { id: string; role: "user" | "assistant"; text: string; chunks?: readonly string[] };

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
const growth = [
  "先让学生用自己的话解释题意，再记录两组能比较的数据。",
  "把两份匿名作答投到同一页，请学生指出依据并补全缺失的步骤。",
  "最后换一组数据独立作答。用学生的解释判断下一节课是否需要重讲。",
];

function historyRows(session: Session, prefix: string): Row[] {
  return questions[session].flatMap((question, index) => [
    { id: `${prefix}-${index + 1}-q`, role: "user", text: question },
    { id: `${prefix}-${index + 1}-a`, role: "assistant", text: notes[session][index]! },
  ]);
}

function initialRows(session: Session, state: string): Row[] {
  if (state === "empty") return [];
  const rows = [...historyRows(session, "前次研讨"), ...historyRows(session, "本次研讨")];
  if (state === "streaming") rows.push({ id: "课堂步骤", role: "assistant", text: growth[0]!, chunks: growth.slice(1) });
  return rows;
}

export default function AgentScrollerSpecimen({ state }: { state: string }) {
  const [session, setSession] = useState<Session>("lessons");
  const [sessionsRows, setSessionsRows] = useState(() => ({
    lessons: initialRows("lessons", state), review: initialRows("review", state),
  }));
  const [anchor, setAnchor] = useState<MessageScrollerPosition>();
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
          ? { ...row, text: [row.text, chunk].filter(Boolean).join("\n\n"), chunks: rest }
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
    setAnchor(undefined);
    setSession(next);
  }

  function startTurn(item: PromptSuggestion) {
    const id = ++serial.current;
    endControl.current?.focus({ preventScroll: true });
    viewport.current?.scrollToEnd();
    changeRows((current) => [...current,
      { id: `提问-${id}`, role: "user", text: item.label },
      { id: `回复-${id}`, role: "assistant", text: "", chunks: [notes[session][followUps.indexOf(item)]!, ...growth.slice(1)] },
    ]);
  }

  return <AgentThread data-stage-specimen="" aria-label="研讨对话滚动样例">
    <div className="mx-auto flex w-full max-w-[48rem] min-w-0 flex-wrap items-center gap-1.5 rounded-[10px] bg-muted/45 px-2.5 py-1.5"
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
        const next = { id: `流式回复-${++serial.current}`, role: "assistant", text: growth[0]!, chunks: growth.slice(1) } as const;
        changeRows((current) => [...current, next]);
      }}>流式增长</Button>
      <Button ref={endControl} size="sm" variant="ghost" onClick={() => viewport.current?.scrollToEnd()}>跳到底部</Button>
      <Button size="sm" variant="ghost" onClick={() => setAnchor(viewport.current?.getPosition())}>读取位置</Button>
      <output className="min-w-0 wrap-anywhere text-xs tabular-nums text-muted-foreground">
        {anchor === "end" ? "最新消息" : anchor === "start" ? "会话开头"
          : anchor && `${anchor.rowId} · ${Math.round(anchor.offset)} px`}
      </output>
    </div>
    <div className="h-[clamp(22rem,56dvh,36rem)] pt-2">
      <AgentThread.Viewport ref={viewport} conversationKey={session} rows={rows} showUnreadCount busy={!!streaming}
        initialPosition={positions.current[session]} endLabel="返回最新消息"
        renderScrollButton={(props) => <AgentThread.ScrollButton {...props} />}
        empty={<AgentThread.Empty>
          <div>
            <EmptyTitle>开始一节课的研讨</EmptyTitle>
            <EmptyDescription>选一个问题，和 Agent 一起准备课堂。</EmptyDescription>
          </div>
          <PromptSuggestions items={followUps} onSelect={startTurn} className="justify-center" />
        </AgentThread.Empty>}
        renderRow={(row) => <AgentMessage align={row.role === "user" ? "end" : "start"}
          aria-label={row.role === "user" ? "教师消息" : "Agent 回复"}>
          {row.chunks?.length ? <span className="inline-flex items-center gap-1.5 text-ui-hint text-muted-foreground">
            <AiMotionMatrix state="generating" size="sm" shape="rounded" /><span>正在生成</span>
          </span> : null}
          {row.text && <p className="whitespace-pre-wrap">{row.text}</p>}
        </AgentMessage>} />
    </div>
  </AgentThread>;
}
