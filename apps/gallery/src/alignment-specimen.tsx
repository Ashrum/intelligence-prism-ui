import { useState, type ReactNode } from "react";
import { Button, Tree } from "@ole/ui";
import {
  AgentMessage, AgentThread, ChainOfThought, Checkpoint, CodeBlock, InlineCitation, Reasoning, SourcesBar,
  StackTrace, Subagent, Terminal, TestResults, TodoQueue, ToolCallCard, type ToolChainProps,
} from "@ole/ui/ai";

function Action({ children, run }: { children: ReactNode; run: () => void }) {
  return <Button type="button" size="sm" variant="outline" onClick={run}>{children}</Button>;
}

const calls = [
  { id: "search", title: "检索已授权的讲评材料", state: "output-available", output: "已找到 2 份练习" },
  { id: "read", title: "读取第 12 题评分点", state: "output-available", output: "统一单位、列式、约分" },
] satisfies ToolChainProps["steps"];

function Anchor() {
  const [round, setRound] = useState(0);
  const rows = Array.from({ length: round + 4 }, (_, id) => [
    { id: "q" + id, question: true, text: "第 " + (id + 9) + " 题，怎样带学生核对单位？" },
    { id: "a" + id, question: false, text: "先圈出题目中的数量与单位，再画出长度相同的纸带。请两组同学分别解释每格表示多少，并相互核对。" },
  ]).flat();
  return <>
    <AgentThread className="h-80">
      <AgentThread.Viewport conversationKey="lesson" rows={rows} turnAnchorId={round ? "q" + (round + 3) : undefined}
        renderRow={row => <AgentMessage userBubbleTone="neutral" align={row.question ? "end" : "start"}>{row.text}</AgentMessage>} />
    </AgentThread>
    <Action run={() => setRound(n => n + 1)}>追加下一题，定位到提问</Action>
  </>;
}

function Restore() {
  const [restored, setRestored] = useState(false);
  return <>
    <AgentMessage align="end" userBubbleTone="neutral">先保留分数加法的讲评提纲。</AgentMessage>
    <AgentMessage>一、比较分数单位　 二、通分　 三、检查结果</AgentMessage>
    <Checkpoint turnId="outline" label="讲评提纲已保存" disabled={restored} onRestore={id => setRestored(id === "outline")} />
    {restored ? <Action run={() => setRestored(false)}>重新演示后续对话</Action> :
      <AgentMessage align="end" userBubbleTone="neutral">再追加一道迁移题。</AgentMessage>}
  </>;
}

function FileChanges() {
  const [expanded, expand] = useState(["lesson"]);
  const [value, select] = useState<string | null>("guide");
  return <>
    <Tree label="本轮变更" dataKey="files" variant="files" nodes={[
      { id: "lesson", label: "分数加法", children: [
        { id: "guide", label: "讲评提纲.md" }, { id: "sheet", label: "分组练习.md" },
      ] },
    ]} changes={{ guide: "modified", sheet: "added" }} value={value} onValueChange={select}
      expandedIds={expanded} onExpandedChange={expand} />
    {value === "guide" ? <CodeBlock language="讲评提纲.md" lineNumbers changes={{ 2: "removed", 3: "added" }}
      code={"比较分数单位\n直接相加\n先通分再相加"} /> :
      <CodeBlock language="分组练习.md" changes={{ 1: "added" }} code="请画图说明 1/2 + 1/3 的计算过程。" />}
  </>;
}

function Evidence({ links }: { links: boolean }) {
  const [allowed, allow] = useState(true);
  const [selected, select] = useState(false);
  const access = allowed ? "public" : "revoked";
  return <>
    {links ? <SourcesBar defaultOpen access={access} sources={[
      { id: "a", label: "AI Elements · Sources", href: "https://ui.shadcn.com/docs/ai-elements/base/sources", anchors: [] },
      { id: "b", label: "AI Elements · Inline Citation", href: "https://ui.shadcn.com/docs/ai-elements/base/inline-citation", anchors: [] },
      { id: "guide", label: "本地讲评提纲", anchors: [{ id: "p3", label: "第 3 页" }] },
    ]} onSelect={() => select(true)} /> :
      <AgentMessage>第二组先把两张纸带平均分成六份，见 <InlineCitation access={access}
        label="课堂记录 · 第 3 页" portalReady preview="两组学生分别涂出三格和两格，共五格。"
        onOpen={() => select(true)} />。</AgentMessage>}
    {allowed && selected && <p role="status">已定位到第 3 页 · 纸带示意图</p>}
    <Action run={() => { allow(!allowed); select(false); }}>{allowed ? "撤回访问权限" : "恢复访问权限"}</Action>
  </>;
}

function Thought() {
  const [phase, set] = useState<"streaming" | "complete" | "interrupted">("streaming");
  return <>
    <Reasoning title="整理讲评依据" phase={phase} durationMs={phase === "complete" ? 3200 : undefined}>
      已核对评分点，按分数单位归纳错因模式。
    </Reasoning>
    <div className="flex flex-wrap gap-2">
      <Action run={() => set("complete")}>完成</Action>
      <Action run={() => set("interrupted")}>中断</Action>
      <Action run={() => set("streaming")}>重新开始</Action>
    </div>
  </>;
}

function Todos() {
  const [finished, finish] = useState(false);
  return <>
    <TodoQueue items={[
      { id: "read", title: "核对题目与评分点", status: "done" },
      { id: "sort", title: "整理错因模式", status: finished ? "done" : "running" },
      { id: "write", title: "撰写迁移题", status: finished ? "running" : "pending" },
    ]} />
    <Action run={() => finish(!finished)}>{finished ? "重置待办" : "完成错因整理"}</Action>
  </>;
}

function Output() {
  const [count, setCount] = useState(1);
  const lines = ["读取讲评提纲…", "已检查 3 个评分点", "检查通过"];
  const done = count === lines.length;
  return <>
    <Terminal defaultOpen command="lesson check fractions.md" output={lines.slice(0, count).join("\n")} exitCode={done ? 0 : undefined} />
    <Action run={() => setCount(done ? 1 : count + 1)}>{done ? "重新演示" : "追加输出"}</Action>
  </>;
}

function Stack() {
  const [line, setLine] = useState<number>();
  return <>
    <StackTrace defaultOpen error="缺少评分点编号" frames={[
      { name: "validateRubric()", file: "rubric.ts", line: 28, column: 6 },
      { name: "buildLesson()", file: "lesson.ts", line: 14 },
    ]} onLocate={frame => setLine(frame.line)} />
    {line && <span role="status">已选择第 {line} 行</span>}
  </>;
}

function Pattern({ state }: { state: string }) {
  switch (state) {
    case "anchor": return <Anchor />;
    case "checkpoint": return <Restore />;
    case "files": return <FileChanges />;
    case "preview": case "links": return <Evidence links={state === "links"} />;
    case "reasoning": return <Thought />;
    case "todos": return <Todos />;
    case "terminal": return <Output />;
    case "stack": return <Stack />;
    case "steps": return <ChainOfThought title="整理第 12 题的讲评要点" defaultOpen steps={[
      { id: "goal", kind: "summary", title: "确认范围", text: "仅使用本班已提交的练习。" },
      { id: "tools", kind: "tools", title: "核对评分点", calls },
      { id: "sample", kind: "code", title: "示例算式", code: "1/2 + 1/3 = 3/6 + 2/6 = 5/6" },
    ]} />;
    case "subagent": return <Subagent title="委派给讲评材料助手" state="completed" calls={calls}
      defaultOpen result="已整理 3 个评分点和 2 份练习。" />;
    case "payload": return <ToolCallCard disclosure="trace" title="读取第 12 题" defaultOpen toolCall={{
      identity: { attempt: { run: { conversationId: "lesson", branchId: "main", runId: "read" }, attemptId: "1" }, toolCallId: "rubric" },
      status: "output-available", input: { state: "complete", text: '{"question":12}' },
      output: { state: "complete", text: '{"points":3,"topic":"分数加法"}' },
    }} inputFields={[{ label: "题号", value: 12 }]} outputFields={[{ label: "评分点", value: "3 项" }]} />;
    case "results": return <TestResults suites={[
      { id: "lesson", name: "讲评材料校验", tests: [
        { id: "title", name: "标题完整", state: "passed" },
        { id: "match", name: "评分点编号一致", state: "failed", error: "第 12 题 · 预期 3 个编号，实际 2 个" },
      ] },
      { id: "print", name: "打印版", tests: [{ id: "pdf", name: "导出 PDF", state: "skipped" }] },
    ]} />;
  }
}

export default function AlignmentStage({ state }: { state: string }) {
  return <section data-stage-specimen="" className="mx-auto grid w-full max-w-xl min-w-0 justify-items-stretch gap-4 px-3 py-6 text-foreground">
    <Pattern state={state} />
  </section>;
}
