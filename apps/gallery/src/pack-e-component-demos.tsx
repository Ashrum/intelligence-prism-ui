import { Avatar, AvatarFallback, Badge, Button, SplitReviewPane, ToggleGroup, ToggleGroupItem, type SplitReviewPaneMode } from "@ole/ui";
import { AiStateChip, InlineCitation, Message, MessageScroller, Tool, Trace, type AiStateTone, type MessageScrollerHandle } from "@ole/ui/ai";
import { BookOpen, ShieldCheck, Sparkles, UserCheck } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { GallerySelect } from "./gallery-select";
import { SandboxControls, useNextFrame } from "./gallery-sandbox";

const conversations = { a: "单元复习", b: "课堂导入" };
type Conversation = keyof typeof conversations;
type Row = { id: string; author: "教师" | "Agent"; content: string };
const starts = { start: "首条记录", end: "跟随最新", anchor: "第 8 条锚点" };
const discussion = {
  a: [
    "本次复习先看一次函数的哪项能力？", "先看读图。学生会计算斜率，但容易看错截距。",
    "可以把两条平行直线放在同一坐标系里。", "我想先问图像经过纵轴的哪个位置。",
    "再追问如果纵轴刻度变化，这个结论还成立吗？", "有两位学生把格数直接当成了坐标。",
    "请他们标出一个刻度，再用坐标读出交点。", "接下来可以比较斜率吗？",
    "可以。选两组横坐标相同的点，让学生写出纵坐标变化。", "我会让每组都留下判断依据。",
    "把斜率相等、截距不同的两组结果放在一起讨论。", "讨论要不要先收集个人判断？",
    "建议先写一句理由，再交换检查，这样能看到原先的想法。", "我还需要一道能检查迁移的课堂练习。",
    "可让学生根据新刻度描述另一条直线如何平移。", "这道题适合作为离堂练习。",
    "反馈时可以分别记录读刻度、找交点和解释平移。", "请把这三点整理成反馈提示。",
  ],
  b: [
    "新课导入希望学生先观察什么？", "观察两条边相同但形状不同的三角形。",
    "可以让学生用两根纸条拼一拼，再比较第三条边。", "我准备给每组两根定长纸条。",
    "先让一个端点重合，向内转动两根纸条。", "这时哪些量会变？",
    "请记录两根纸条的夹角和另两个端点间的距离。", "要不要在开始时就给出定义？",
    "可以先用学生自己的语言描述，再统一称呼。", "有学生会把转动当成长度改变。",
    "让他们把纸条移回刻度尺旁重新比一比。", "小组观察怎样汇总比较好？",
    "每组保留两次测量值，选一组说说操作中哪些量固定。", "我希望导入控制在五分钟。",
    "第一分钟独立观察，中间两分钟操作，最后两分钟交流。", "最后用什么问题承接例题？",
    "可以请学生预测两边长度相同时，第三边一定相同吗？", "请整理成课堂投影用的一句提示。",
  ],
};
const feedback = {
  a: "先读刻度，再圈出纵轴交点，最后用一句话解释直线如何平移。",
  b: "保持两根纸条长度不变，改变夹角，并描述第三条边的变化。",
};
const rowsFor = (session: Conversation): Row[] => [
  ...discussion[session].map((content, index): Row => ({
    id: `${session}-${index + 1}`, author: index % 2 ? "教师" : "Agent", content,
  })),
  { id: `${session}-reply`, author: "Agent", content: "正在输入…" },
];

export function MessageScrollerExample() {
  const [session, setSession] = useState<Conversation>("a");
  const [start, setStart] = useState<keyof typeof starts>("end");
  const [rows, setRows] = useState({ a: rowsFor("a"), b: rowsFor("b") });
  const [position, setPosition] = useState("");
  const scroller = useRef<MessageScrollerHandle>(null);
  const insertion = useRef(0);
  const received = useRef(0);
  function change(update: (current: Row[]) => Row[]) {
    setRows((current) => ({ ...current, [session]: update(current[session]) }));
    setPosition("");
  }
  return <div className="agent-fixture-stack">
    <div className="agent-controls">
      <GallerySelect label="会话" options={conversations} value={session} onValueChange={(next) => { setSession(next); setPosition(""); }} />
      <SandboxControls>
      <GallerySelect label="初始位置" options={starts} value={start} onValueChange={(next) => { setStart(next); setPosition(""); }} />
      <Button size="sm" variant="outline" onClick={() => {
        const id = ++insertion.current;
        change((current) => [{ id: `before-${id}`, author: "教师", content: `更早的课堂记录 ${id} · 请保留本组讨论的判断依据。` }, ...current]);
      }}>前插历史</Button>
      <Button size="sm" variant="outline" onClick={() => change((current) => current.map((row) => row.id === `${session}-reply`
        ? { ...row, content: feedback[session] } : row))}>替换输入中</Button>
      <Button size="sm" variant="outline" onClick={() => change((current) => current.map((row, index) => index === current.length - 1
        ? { ...row, content: row.content + "\n" + feedback[session] + "\n请让每组写下一条依据。\n全班交流时先读观察结果，再讨论理由。" } : row))}>增长末行</Button>
      <Button size="sm" variant="outline" onClick={() => {
        const id = ++received.current;
        change((current) => [...current, { id: `${session}-new-${id}`, author: "Agent", content: `补充建议 ${id} · ${feedback[session]}` }]);
      }}>收到新消息</Button>
      </SandboxControls>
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
        renderRow={(row) => <Message author={row.author} align={row.author === "教师" ? "end" : "start"}><p className="whitespace-pre-wrap">{row.content}</p></Message>} />
    </div>
  </div>;
}

const messageOptions = { agent: "Agent · 左侧", teacher: "教师 · 右侧", body: "仅正文", long: "长中英文与页脚" };

export function MessageExample() {
  const [variant, setVariant] = useState<keyof typeof messageOptions>("agent");
  const [opened, setOpened] = useState("");
  const human = variant === "teacher";
  return <div className="agent-fixture-stack">
    <SandboxControls>
      <GallerySelect label="消息变体" options={messageOptions} value={variant} onValueChange={(next) => { setVariant(next); setOpened(""); }} />
    </SandboxControls>
    <div className="agent-fixture-section">
      <Message align={human ? "end" : "start"} author={variant === "body" ? undefined : human ? "教师" : "Agent"}
        avatar={variant === "body" ? undefined : <Avatar aria-hidden="true"><AvatarFallback>{human ? "师" : "A"}</AvatarFallback></Avatar>}
        footer={variant === "body" ? undefined : <>
          <InlineCitation label="课堂讲义.pdf" onOpen={() => setOpened("课堂讲义.pdf")} />
          <InlineCitation label="练习固定版 · V1" onOpen={() => setOpened("练习固定版 · V1")} />
        </>}>
        <p>{human ? "请用两道题检查学生能否从图像读出截距。" : variant === "long"
          ? "一起检查课堂叙述的可读性。A longer English passage remains readable when it wraps across a narrow working surface. 可以使用页脚中的材料和固定版引用。"
          : "从横坐标变化和纵坐标变化入手，让学生先描述观察，再解释原因。"}</p>
      </Message>
    </div>
    {opened && <p role="status">合成端口已打开 {opened}。</p>}
  </div>;
}

const traceOptions = { summary: "仅状态", disclosure: "可开合", controlled: "宿主控制与多操作" };
const disclosureStyles = { subtle: "轻量行", card: "卡片" };
type DisclosureStyle = keyof typeof disclosureStyles;

export function TraceExample() {
  const [variant, setVariant] = useState<keyof typeof traceOptions>("disclosure");
  const [style, setStyle] = useState<DisclosureStyle>("subtle");
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState("");
  return <div className="agent-fixture-stack">
    <SandboxControls>
      <GallerySelect label="过程变体" options={traceOptions} value={variant} onValueChange={(next) => { setVariant(next); setOpen(false); setAction(""); }} />
      <GallerySelect label="过程样式" options={disclosureStyles} value={style} onValueChange={setStyle} />
      {variant === "controlled" && <Button size="sm" variant="outline" onClick={() => setOpen(!open)}>{open ? "宿主收起" : "宿主展开"}</Button>}
    </SandboxControls>
    <Trace key={variant} variant={style} title="读取习题与教学素材的处理过程" icon={<BookOpen />} status={<AiStateChip tone="info">已读取</AiStateChip>}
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
  const [status, setStatus] = useState<keyof typeof toolOptions>("pending");
  const [style, setStyle] = useState<DisclosureStyle>("subtle");
  const [refresh, setRefresh] = useState(0);
  return <div className="agent-fixture-stack">
    <SandboxControls>
      <GallerySelect label="工具状态" options={toolOptions} value={status} onValueChange={setStatus} />
      <GallerySelect label="工具样式" options={disclosureStyles} value={style} onValueChange={setStyle} />
    </SandboxControls>
    <Tool variant={style} title="读取课堂练习记录" icon={<BookOpen />}
      state={status === "noState" ? undefined : { label: toolOptions[status], tone: toolColors[status] }}
      actions={status === "failed" ? <Button size="xs" variant="outline" onClick={() => { setRefresh(refresh + 1); setStatus("complete"); }}>重试工具</Button> : undefined}>
      <p>工具摘要包含两个知识点、三道题和一项待核对的来源。</p>
    </Tool>
    {refresh > 0 && <p role="status">已重试 {refresh} 次。</p>}
  </div>;
}

const toneOptions = { neutral: "neutral · 等待教师", ai: "ai · 模型建议", info: "info · 正在读取", success: "success · 登记完成", warning: "warning · 需要核对", error: "error · 读取失败" };

const verificationVersions = { V1: "V1", V2: "V2" };
type VerificationVersion = keyof typeof verificationVersions;
const verificationObject = "课堂练习 Q-01";
const verificationSamples = {
  V1: { excerpt: "在 y = 2x + 3 中，令 x = 0，得到纵截距 3。", basis: "作答写出了代入条件与纵截距。", suggestedScore: 8, maxScore: 10 },
  V2: { excerpt: "在 y = 2x + 5 中，令 x = 0，得到纵截距 5。", basis: "作答按修订后的题目写出了代入条件与纵截距。", suggestedScore: 9, maxScore: 10 },
};
const verificationKinds = [
  { kind: "ai-suggested", label: "AI 建议通过", icon: Sparkles, action: "生成合成 AI 建议" },
  { kind: "rule-verified", label: "规则校验通过", icon: ShieldCheck, action: "运行样例规则校验" },
  { kind: "human-verified", label: "人工已核验", icon: UserCheck, action: "确认样例人工核验" },
] as const;
type VerificationKind = typeof verificationKinds[number]["kind"];
type VerificationRecord = { object: string; version: VerificationVersion; basis: string; recordedAt: string; actor?: string };
type VerificationLog = Partial<Record<VerificationKind, VerificationRecord>>;

export function StateChipExample() {
  const [tone, setTone] = useState<AiStateTone>("neutral");
  const [allowed, setAllowed] = useState(true);
  const [registeredTone, setRegisteredTone] = useState<AiStateTone>();
  const [version, setVersion] = useState<VerificationVersion>("V1");
  const [records, setRecords] = useState<Partial<Record<VerificationVersion, VerificationLog>>>({});
  const [ruleError, setRuleError] = useState<VerificationVersion>();
  const sample = verificationSamples[version];
  const currentRecords = records[version];

  function record(kind: VerificationKind) {
    const { basis, suggestedScore, maxScore } = sample;
    const scoreInRange = Number.isFinite(suggestedScore) && suggestedScore >= 0 && suggestedScore <= maxScore;
    if (kind === "rule-verified" && !scoreInRange) {
      setRuleError(version);
      return;
    }
    const receipt: VerificationRecord = { object: verificationObject, version, recordedAt: new Date().toISOString(), basis };
    if (kind === "ai-suggested") receipt.basis = `合成模型建议 ${suggestedScore} / ${maxScore} 分。${basis}`;
    if (kind === "rule-verified") receipt.basis = `样例规则仅核对建议分值，${suggestedScore} 分在 0–${maxScore} 分范围内。`;
    if (kind === "human-verified") receipt.actor = "示例教师（合成）";
    setRecords((current) => ({ ...current, [version]: { ...current[version], [kind]: receipt } }));
  }

  return <div className="agent-fixture-stack">
    <SandboxControls>
      <GallerySelect label="状态 tone" options={toneOptions} value={tone} onValueChange={setTone} />
      <Button size="sm" variant="outline" onClick={() => setAllowed(!allowed)}>{allowed ? "禁用登记动作" : "恢复登记动作"}</Button>
    </SandboxControls>
    <section className="agent-fixture-section grid gap-3">
      <div className="agent-controls">
        <AiStateChip tone={tone}>{toneOptions[tone].split(" · ")[1]}</AiStateChip>
        <Button size="sm" disabled={!allowed} onClick={() => setRegisteredTone(tone)}>登记状态</Button>
      </div>
      {registeredTone === tone && <p role="status">已登记所选状态。</p>}
    </section>
    <section className="agent-fixture-section grid gap-3" aria-label="核验依据">
      <div className="agent-controls">
        <h2 className="text-block-title">核验依据</h2>
        <GallerySelect label="核验对象版本" options={verificationVersions} value={version} onValueChange={setVersion} />
      </div>
      <p className="text-ui-meta text-muted-foreground">合成样例 · {verificationObject} · {version}</p>
      <p className="agent-reading">{sample.excerpt}</p>
      <div className="agent-controls">
        {verificationKinds.map(({ kind, action }) =>
          <Button key={kind} size="sm" variant="outline" onClick={() => record(kind)}>{action}</Button>)}
      </div>
      {ruleError === version && <p role="status">样例规则校验失败，建议分值超出范围。</p>}
      <div aria-live="polite">
        {currentRecords ? <ul className="grid gap-2">
          {verificationKinds.map(({ kind, label, icon: Icon }) => {
            const evidence = currentRecords[kind];
            if (!evidence) return null;
            return <li key={kind} className="grid justify-items-start gap-1">
              <Badge variant={kind}><Icon aria-hidden="true" />{label}</Badge>
              <p className="text-ui-meta text-muted-foreground tabular-nums">{evidence.object} · {evidence.version}{evidence.actor && ` · ${evidence.actor}`} · <time dateTime={evidence.recordedAt}>{new Date(evidence.recordedAt).toLocaleString("zh-CN")}</time></p>
              <p className="text-sm tabular-nums">{evidence.basis}</p>
            </li>;
          })}
        </ul> : <p className="text-sm text-muted-foreground">当前版本尚无样例核验记录。</p>}
      </div>
    </section>
  </div>;
}

const citationModes = { preview: "预览后打开", direct: "直接打开", only: "仅预览", waiting: "Portal 未就绪", disabled: "禁用", denied: "无读取授权" };

export function InlineCitationExample({ portalReady }: { portalReady: boolean }) {
  const nextFrame = useNextFrame();
  const [variant, setVariant] = useState<keyof typeof citationModes>("preview");
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  return <div className="agent-fixture-stack">
    <SandboxControls>
      <GallerySelect label="引用变体" options={citationModes} value={variant} onValueChange={(next) => { setVariant(next); setOpen(false); }} />
    </SandboxControls>
    <div className="agent-fixture-section grid gap-3">
      <InlineCitation key={variant} ref={trigger} className="w-fit" label="课堂练习固定版 · V1"
        disabled={variant === "disabled" || variant === "denied"}
        preview={variant === "direct" || variant === "denied" ? undefined : "来源：初二（2）班课堂练习。固定版包含两道题。"}
        portalReady={portalReady && variant !== "waiting"}
        onOpen={variant === "only" || variant === "denied" ? undefined : () => {
          setOpen(true);
          nextFrame(() => heading.current?.focus({ preventScroll: true }));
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
  const openSecondary = useRef<HTMLButtonElement>(null);
  const secondaryHeading = useRef<HTMLHeadingElement>(null);
  const focusDestination = useRef<"primary" | "secondary" | null>(null);

  useLayoutEffect(() => {
    if (focusDestination.current !== mode) return;
    focusDestination.current = null;
    (mode === "primary" ? openSecondary : secondaryHeading).current?.focus({ preventScroll: true });
  }, [mode]);

  function switchPane(next: "primary" | "secondary") {
    focusDestination.current = next;
    setMode(next);
  }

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
    <div className="agent-scroll-stage agent-resizable-stage">
      <SplitReviewPane mode={mode} secondaryPercentage={proportion} onSecondaryPercentageChange={setProportion}
        primaryMinSize={112} secondaryMinSize={124}
        primary={<section className="agent-pane"><h2 className="text-block-title">主对话</h2><Button ref={openSecondary} size="xs" variant="outline" className="w-fit" onClick={() => switchPane("secondary")}>看右侧</Button></section>}
        secondary={<section className="agent-pane"><h2 ref={secondaryHeading} tabIndex={-1} className="text-block-title focus-visible:outline-2 focus-visible:outline-ring">右侧工作面</h2><Button size="xs" variant="outline" className="w-fit" onClick={() => switchPane("primary")}>回对话</Button></section>} />
    </div>
  </div>;
}
