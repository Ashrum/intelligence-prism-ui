import { Avatar, AvatarFallback, Badge, Button, SplitReviewPane, ToggleGroup, ToggleGroupItem, type SplitReviewPaneMode } from "@ole/ui";
import { AiStateChip, InlineCitation, Message, MessageScroller, Tool, Trace, type AiStateTone, type MessageScrollerHandle } from "@ole/ui/ai";
import { BookOpen } from "lucide-react";
import { useRef, useState } from "react";
import { GallerySelect } from "./gallery-select";

const conversations = { a: "单元复习", b: "课堂导入" };
type Conversation = keyof typeof conversations;
type Row = { id: string; content: string };
const starts = { start: "首条记录", end: "跟随最新", anchor: "第 8 条锚点" };
const rowsFor = (session: Conversation): Row[] => [
  ...Array.from({ length: 18 }, (_, index) => ({
    id: `${session}-${index + 1}`, content: `${conversations[session]} · 课堂记录 ${index + 1}。请记录判断的依据，再对照同组数据。`,
  })),
  { id: `${session}-reply`, content: "正在输入…" },
];

export function MessageScrollerExample() {
  const [session, setSession] = useState<Conversation>("a");
  const [start, setStart] = useState<keyof typeof starts>("end");
  const [rows, setRows] = useState({ a: rowsFor("a"), b: rowsFor("b") });
  const [position, setPosition] = useState("");
  const scroller = useRef<MessageScrollerHandle>(null);
  const insertion = useRef(0);
  function change(update: (current: Row[]) => Row[]) {
    setRows((current) => ({ ...current, [session]: update(current[session]) }));
    setPosition("");
  }
  return <div className="agent-fixture-stack">
    <div className="agent-controls">
      <GallerySelect label="会话" options={conversations} value={session} onValueChange={(next) => { setSession(next); setPosition(""); }} />
      <GallerySelect label="初始位置" options={starts} value={start} onValueChange={(next) => { setStart(next); setPosition(""); }} />
      <Button size="sm" variant="outline" onClick={() => {
        const id = ++insertion.current;
        change((current) => [{ id: `before-${id}`, content: `更早的课堂记录 ${id}` }, ...current]);
      }}>前插历史</Button>
      <Button size="sm" variant="outline" onClick={() => change((current) => current.map((row) => row.id === `${session}-reply`
        ? { ...row, content: "回复已完成，保持同一行标识。" } : row))}>替换输入中</Button>
      <Button size="sm" variant="outline" onClick={() => change((current) => current.map((row) => row.id === `${session}-reply`
        ? { ...row, content: row.content + "\n" + "可回看图像，记录在讨论时容易忽略的条件。\n".repeat(10) } : row))}>增长末行</Button>
      <Button size="sm" variant="outline" onClick={() => scroller.current?.scrollToEnd()}>主动回底</Button>
      <Button size="sm" variant="ghost" onClick={() => {
        const current = scroller.current?.getPosition();
        setPosition(typeof current === "object" ? `首见行 ${current.rowId} · 偏移 ${Math.round(current.offset)} px` : current === "end" ? "当前跟随最新消息" : "当前位于首条记录");
      }}>查看当前锚点</Button>
    </div>
    {position && <p role="status" className="text-sm text-muted-foreground tabular-nums">{position}</p>}
    <div className="agent-scroll-stage">
      <MessageScroller ref={scroller} conversationKey={`${session}-${start}`} rows={rows[session]}
        initialPosition={start === "anchor" ? { rowId: `${session}-8`, offset: 0 } : start}
        renderRow={(row) => <Message author="Agent"><p className="whitespace-pre-wrap">{row.content}</p></Message>} />
    </div>
  </div>;
}

const messageOptions = { agent: "Agent · 左侧", teacher: "教师 · 右侧", body: "仅正文", long: "长中英文与页脚" };

export function MessageExample() {
  const [variant, setVariant] = useState<keyof typeof messageOptions>("agent");
  const [opened, setOpened] = useState("");
  const human = variant === "teacher";
  return <div className="agent-fixture-stack">
    <GallerySelect label="消息变体" options={messageOptions} value={variant} onValueChange={(next) => { setVariant(next); setOpened(""); }} />
    <div className="agent-fixture-surface">
      <Message align={human ? "end" : "start"} author={variant === "body" ? undefined : human ? "教师" : "Agent"}
        avatar={variant === "body" ? undefined : <Avatar aria-hidden="true"><AvatarFallback>{human ? "师" : "A"}</AvatarFallback></Avatar>}
        footer={variant === "body" ? undefined : <>
          <InlineCitation label="课堂讲义.pdf" onOpen={() => setOpened("课堂讲义.pdf")} />
          <InlineCitation label="练习固定版 · V1" onOpen={() => setOpened("练习固定版 · V1")} />
        </>}>
        <p className="agent-reading">{human ? "请用两道题检查学生能否从图像读出截距。" : variant === "long"
          ? "一起检查课堂叙述的可读性。A longer English passage remains readable when it wraps across a narrow working surface. 可以使用页脚中的材料和固定版引用。"
          : "从横坐标变化和纵坐标变化入手，让学生先描述观察，再解释原因。"}</p>
      </Message>
    </div>
    {opened && <p role="status">合成端口已打开 {opened}。</p>}
  </div>;
}

const traceOptions = { summary: "仅状态", disclosure: "可开合", controlled: "宿主控制与多操作" };

export function TraceExample() {
  const [variant, setVariant] = useState<keyof typeof traceOptions>("disclosure");
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState("");
  return <div className="agent-fixture-stack">
    <div className="agent-controls">
      <GallerySelect label="过程变体" options={traceOptions} value={variant} onValueChange={(next) => { setVariant(next); setOpen(false); setAction(""); }} />
      {variant === "controlled" && <Button size="sm" variant="outline" onClick={() => setOpen(!open)}>{open ? "宿主收起" : "宿主展开"}</Button>}
    </div>
    <Trace key={variant} title="读取习题与教学素材的处理过程" icon={<BookOpen />} status={<AiStateChip tone="info">已读取</AiStateChip>}
      open={variant === "controlled" ? open : undefined} onOpenChange={variant === "controlled" ? setOpen : undefined}
      actions={variant === "controlled" ? <>
        <Button size="xs" variant="ghost" onClick={() => setAction("已核对来源版本 V1。")}>来源</Button>
        <Button size="xs" variant="ghost" onClick={() => setAction("已查看过程日志。")}>日志</Button>
      </> : undefined}>
      {variant !== "summary" && <p>已读取两份教学材料，当前保留原件版本。</p>}
    </Trace>
    {action && <p role="status">{action}</p>}
  </div>;
}

const toolOptions = { pending: "待确认", complete: "已完成", failed: "失败", noState: "省略状态" };
const toolColors: Record<Exclude<keyof typeof toolOptions, "noState">, AiStateTone> = { pending: "warning", complete: "success", failed: "error" };

export function ToolExample() {
  const [variant, setVariant] = useState<keyof typeof toolOptions>("pending");
  const [refresh, setRefresh] = useState(0);
  return <div className="agent-fixture-stack">
    <GallerySelect label="工具状态" options={toolOptions} value={variant} onValueChange={setVariant} />
    <Tool title="读取课堂练习记录" icon={<BookOpen />}
      state={variant === "noState" ? undefined : { label: toolOptions[variant], tone: toolColors[variant] }}
      actions={variant === "failed" ? <Button size="xs" variant="outline" onClick={() => { setRefresh(refresh + 1); setVariant("complete"); }}>重试工具</Button> : undefined}>
      <p>工具摘要包含两个知识点、三道题和一项待核对的来源。</p>
    </Tool>
    {refresh > 0 && <p role="status">已重试 {refresh} 次。</p>}
  </div>;
}

const toneOptions = { neutral: "neutral · 等待教师", ai: "ai · 模型建议", info: "info · 正在读取", success: "success · 登记完成", warning: "warning · 需要核对", error: "error · 读取失败" };

export function StateChipExample() {
  const [tone, setTone] = useState<AiStateTone>("neutral");
  const [allowed, setAllowed] = useState(true);
  const [checked, setChecked] = useState(false);
  return <div className="agent-fixture-stack">
    <div className="agent-controls">
      <GallerySelect label="状态 tone" options={toneOptions} value={tone} onValueChange={setTone} />
      <Button size="sm" variant="outline" onClick={() => setAllowed(!allowed)}>{allowed ? "禁用登记动作" : "恢复登记动作"}</Button>
    </div>
    <section className="agent-fixture-surface grid gap-3">
      <div className="agent-controls">
        <AiStateChip tone={tone}>{toneOptions[tone].split(" · ")[1]}</AiStateChip>
        <Button size="sm" disabled={!allowed} onClick={() => setChecked(true)}>登记状态</Button>
      </div>
      <div className="agent-controls" aria-label="核验依据">
        <Badge variant="ai-suggested">模型建议</Badge>
        <Badge variant="rule-verified">规则校验</Badge>
        <Badge variant="human-verified">人工核验</Badge>
      </div>
      {checked && <p role="status">已登记所选状态。</p>}
    </section>
  </div>;
}

const citationModes = { preview: "预览后打开", direct: "直接打开", only: "仅预览", waiting: "Portal 未就绪", disabled: "禁用", denied: "无读取授权" };

export function InlineCitationExample({ portalReady }: { portalReady: boolean }) {
  const [variant, setVariant] = useState<keyof typeof citationModes>("preview");
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  return <div className="agent-fixture-stack">
    <GallerySelect label="引用变体" options={citationModes} value={variant} onValueChange={(next) => { setVariant(next); setOpen(false); }} />
    <div className="agent-fixture-surface grid gap-3">
      <InlineCitation key={variant} ref={trigger} className="w-fit" label="课堂练习固定版 · V1"
        disabled={variant === "disabled" || variant === "denied"}
        preview={variant === "direct" || variant === "denied" ? undefined : "来源：初二（2）班课堂练习。固定版包含两道题。"}
        portalReady={portalReady && variant !== "waiting"}
        onOpen={variant === "only" || variant === "denied" ? undefined : () => {
          setOpen(true);
          requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
        }} />
      {open && <section className="grid gap-2">
        <h2 ref={heading} tabIndex={-1} className="text-block-title">已打开固定版 V1</h2>
        <p>这是当前引用的合成对象。</p>
        <Button size="sm" variant="outline" className="w-fit" onClick={() => { setOpen(false); trigger.current?.focus(); }}>返回引用</Button>
      </section>}
    </div>
  </div>;
}

export function SplitReviewPaneExample() {
  const [mode, setMode] = useState<SplitReviewPaneMode>("split");
  const [proportion, setProportion] = useState(55);
  return <div className="agent-fixture-stack">
    <div className="agent-controls">
      <ToggleGroup aria-label="分栏模式" variant="default" size="sm" multiple={false} value={[mode]}
        onValueChange={([next]) => { if (next) setMode(next as SplitReviewPaneMode); }}>
        <ToggleGroupItem value="primary">主区</ToggleGroupItem>
        <ToggleGroupItem value="split">并排</ToggleGroupItem>
        <ToggleGroupItem value="secondary">右侧</ToggleGroupItem>
      </ToggleGroup>
      <Button size="sm" variant="outline" disabled={mode !== "split"} onClick={() => setProportion(55)}>恢复偏好比例</Button>
      <span role="status" className="text-sm text-muted-foreground tabular-nums">右侧偏好 {Math.round(proportion)}%</span>
    </div>
    <div className="agent-scroll-stage">
      <SplitReviewPane mode={mode} secondaryPercentage={proportion} onSecondaryPercentageChange={setProportion}
        primaryMinSize={112} secondaryMinSize={124}
        primary={<section className="agent-pane"><h2 className="text-block-title">主对话</h2><Button size="xs" variant="outline" className="w-fit" onClick={() => setMode("secondary")}>看右侧</Button></section>}
        secondary={<section className="agent-pane"><h2 className="text-block-title">右侧工作面</h2><Button size="xs" variant="outline" className="w-fit" onClick={() => setMode("primary")}>回对话</Button></section>} />
    </div>
  </div>;
}
