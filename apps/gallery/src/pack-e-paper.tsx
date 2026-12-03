import { BasketTrigger, Button, Checkbox, DrawerChannelHost, SplitReviewPane, useBasketDrawer, useDrawerChannel } from "@ole/ui";
import { AiStateChip, Confirmation, InlineCitation, Message } from "@ole/ui/ai";
import { useRef, useState, type MouseEvent } from "react";
import { GallerySelect } from "./gallery-select";
import { SandboxControls, useNextFrame } from "./gallery-sandbox";
import { questionDifficultyDistribution } from "./pack-e-paper-statistics";

const questions = [
  {
    id: "q-axis", title: "图像上的截距", points: 4, level: "基础",
    prompt: "直线经过 A（0，2）与 B（2，4），它与纵轴交点的纵坐标是多少？",
    options: ["0", "1", "2", "4"],
  },
  {
    id: "q-trend", title: "解释坐标变化", points: 6, level: "巩固",
    prompt: "一条直线经过 A（1，2）与 B（3，6）。横坐标每增加 1，纵坐标增加多少？",
    options: ["1", "2", "3", "4"],
  },
] as const;
type Question = typeof questions[number];
type QuestionId = Question["id"];
const findQuestion = (id: QuestionId) => questions.find((question) => question.id === id)!;
const classes = { class2: "初二（2）班", class3: "初二（3）班" };
const basketId = "gallery-question-basket";
const levelColor = { 基础: "var(--ole-chart-categorical-series-1)", 巩固: "var(--ole-chart-categorical-series-2)" };

function QuestionContent({ question }: { question: Question }) {
  return <div className="agent-reading grid gap-2">
    <p>{question.prompt}</p>
    <ol className="list-[upper-alpha] ps-6">{question.options.map((option) => <li key={option}>{option}</li>)}</ol>
  </div>;
}

export function QuestionBasketExample() {
  const nextFrame = useNextFrame();
  const basket = useBasketDrawer({ id: basketId, title: "题篮", size: "md" });
  const drawer = useDrawerChannel();
  const [detail, setDetail] = useState<Question>();
  const [items, setItems] = useState<QuestionId[]>([]);
  const [selection, setSelection] = useState<QuestionId[]>([]);
  const [expired, setExpired] = useState(false);
  const [target, setTarget] = useState<keyof typeof classes>("class2");
  const [receipt, setReceipt] = useState("");
  const source = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const selectAllRef = useRef<HTMLButtonElement>(null);
  const messageLink = useRef<Record<QuestionId, HTMLButtonElement | null>>({ "q-axis": null, "q-trend": null });

  const isAvailable = (id: QuestionId) => id !== "q-axis" || !expired;
  const eligible = items.filter(isAvailable);
  const picked = eligible.filter((id) => selection.includes(id)).map(findQuestion);
  const total = picked.reduce((sum, { points }) => sum + points, 0);
  const difficulties = questionDifficultyDistribution(picked);

  function openQuestion(question: Question) {
    source.current = messageLink.current[question.id];
    setDetail(question);
    nextFrame(() => heading.current?.focus({ preventScroll: true }));
  }

  function add(id: QuestionId) {
    if (!isAvailable(id) || items.includes(id)) return;
    setItems((previous) => [...previous, id]);
    setSelection((previous) => [...previous, id]);
    setReceipt("");
  }

  function remove(id: QuestionId) {
    setItems((previous) => previous.filter((item) => item !== id));
    setSelection((previous) => previous.filter((item) => item !== id));
    nextFrame(() => selectAllRef.current?.focus({ preventScroll: true }));
  }

  function openBasketDetail(id: QuestionId, event: MouseEvent<HTMLButtonElement>) {
    const trigger = event.currentTarget;
    drawer.pushChild(basketId, { id, host: basketId, kind: "business", mode: "readonly", size: "md", title: findQuestion(id).title },
      { focusTarget: () => trigger });
  }

  return <div className="agent-fixture-stack">
    <header className="agent-controls">
      <BasketTrigger label="题篮" count={items.length} onClick={() => basket.onOpenChange(true)} />
    </header>
    <SandboxControls>
      <Button size="sm" variant="outline" onClick={() => {
        if (!expired) setSelection((selected) => selected.filter((id) => id !== "q-axis"));
        setExpired(!expired);
      }}>{expired ? "恢复第一题版本" : "模拟第一题题版失效"}</Button>
    </SandboxControls>
    <div className="agent-scroll-stage agent-question-stage" data-question-open={detail ? "" : undefined}>
      <SplitReviewPane mode={detail ? "secondary" : "primary"}
        primary={<div className="agent-pane">
          {questions.map((question) => <Message key={question.id} author="Agent" footer={<InlineCitation
            ref={(element) => { messageLink.current[question.id] = element; }}
            label={question.title} onOpen={() => openQuestion(question)} />}>
            <p>{question.id === "q-axis" ? "先检查学生读截距的依据。" : "接着用变化率核对他们的判断。"}</p>
          </Message>)}
          {receipt && <p role="status">{receipt}</p>}
        </div>}
        secondary={detail && <section className="agent-pane" aria-label="题目详情">
          <header className="agent-controls justify-between">
            <h2 ref={heading} tabIndex={-1} className="text-block-title">{detail.title}</h2>
            <Button size="sm" variant="outline" onClick={() => {
              setDetail(undefined);
              nextFrame(() => source.current?.focus({ preventScroll: true }));
            }}>返回原消息</Button>
          </header>
          {isAvailable(detail.id) ? <>
            <QuestionContent question={detail} />
            <Button className="w-fit" size="sm" disabled={items.includes(detail.id)} onClick={() => add(detail.id)}>
              {items.includes(detail.id) ? "已加入题篮" : "加入题篮"}
            </Button>
          </> : <p role="status">该固定题版已失效。请先核对当前可用题版。</p>}
        </section>} />
    </div>
    <DrawerChannelHost closeLabel="关闭题篮" backLabel="返回题篮" renderView={(view) => {
      if (view.id !== basketId) return <div className="grid gap-3 p-4"><QuestionContent question={findQuestion(view.id as QuestionId)} /></div>;
      return <div className="grid gap-3 p-4">
        {items.length === 0 ? <p role="status">题篮为空。打开原消息中的题目即可加入。</p> : <>
          <label className="agent-controls min-h-6">
            <Checkbox ref={selectAllRef} checked={eligible.length > 0 && picked.length === eligible.length}
              indeterminate={picked.length > 0 && picked.length < eligible.length}
              disabled={!eligible.length} onCheckedChange={(checked) => setSelection(checked ? eligible : [])} />
            选择全部可用题
          </label>
          <ul className="grid gap-2">
            {items.map((id) => {
              const { title, points } = findQuestion(id);
              const available = isAvailable(id);
              return <li key={id} className="flex min-w-0 flex-wrap items-center gap-2 border-b border-border pb-2">
                <label className="flex min-h-6 min-w-6 items-center justify-center">
                  <Checkbox aria-label={`选择${title}`} checked={available && selection.includes(id)} disabled={!available}
                    onCheckedChange={(checked) => setSelection((previous) => checked ? [...previous, id] : previous.filter((item) => item !== id))} />
                </label>
                <Button variant="link" size="xs" disabled={!available}
                  onClick={(event) => openBasketDetail(id, event)}>{title}</Button>
                <span className="text-sm text-muted-foreground tabular-nums">{points} 分</span>
                {!available && <AiStateChip tone="warning">题版失效</AiStateChip>}
                <Button size="xs" variant="ghost" className="ms-auto" aria-label={`移出${title}`} onClick={() => remove(id)}>移出</Button>
              </li>;
            })}
          </ul>
          <section className="grid gap-2" aria-label="已选题目统计">
            <p className="tabular-nums" role="status">已选 {picked.length} 题 / {total} 分</p>
            <div className="flex overflow-hidden rounded-sm" aria-hidden="true">
              {difficulties.map(({ level, percentage }) => <span key={level} className="h-2" style={{ width: `${percentage}%`, background: levelColor[level] }} />)}
            </div>
            <ul className="agent-controls text-sm tabular-nums" aria-label="难度图例">
              {difficulties.map(({ level, count }) => <li key={level} className="agent-controls">
                <span className="size-3 rounded-sm" style={{ background: levelColor[level] }} aria-hidden="true" />
                {level} {count} 题
              </li>)}
            </ul>
          </section>
        </>}
      </div>;
    }} renderFooter={(view) => view.id === basketId && <div className="grid w-full gap-2">
      <p className="text-sm tabular-nums">已选 {picked.length}/{items.length} 题 · {total} 分</p>
      <div className="agent-controls">
        <GallerySelect label="编排班级" options={classes} value={target} onValueChange={setTarget} />
        <Button size="sm" disabled={picked.length === 0} onClick={() => {
          setDetail(undefined);
          setReceipt(`已将 ${picked.map(({ title }) => title).join("、")} 送入${classes[target]}的合成编排草稿（${total} 分）。`);
          basket.onOpenChange(false);
        }}>进入编排</Button>
      </div>
    </div>} />
  </div>;
}

type FixedVersion = { number: number; order: readonly QuestionId[]; linked: boolean };

export function PaperVersionsExample() {
  const nextFrame = useNextFrame();
  const [order, setOrder] = useState<QuestionId[]>(questions.map(({ id }) => id));
  const [versions, setVersions] = useState<FixedVersion[]>([]);
  const [loseLink, setLoseLink] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [activeVersion, setActiveVersion] = useState<number>();
  const [questionIndex, setQuestionIndex] = useState<number>();
  const [associationWrites, setAssociationWrites] = useState(0);
  const [receipt, setReceipt] = useState("");
  const source = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const versionLink = useRef(new Map<number, HTMLButtonElement>());
  const questionLink = useRef(new Map<number, HTMLButtonElement>());
  const active = versions.find(({ number }) => number === activeVersion);
  const activeQuestionId = active && questionIndex !== undefined ? active.order[questionIndex] : undefined;
  const activeQuestion = activeQuestionId ? findQuestion(activeQuestionId) : undefined;
  const lastVersion = versions.at(-1);
  const dirty = !lastVersion || order.some((id, index) => id !== lastVersion.order[index]);

  function move(index: number, displacement: -1 | 1) {
    const target = index + displacement;
    const moving = order[index];
    const adjacent = order[target];
    if (!moving || !adjacent) return;
    const next = [...order];
    next[index] = adjacent;
    next[target] = moving;
    setOrder(next);
  }

  function save() {
    if (!confirm || !dirty) return;
    const number = versions.length + 1;
    setVersions((current) => [...current, { number, order: [...order], linked: !loseLink }]);
    if (!loseLink) setAssociationWrites((current) => current + 1);
    setReceipt(loseLink ? `已保存 V${number}。写入原会话关联失败，可只重试关联。` : `已保存 V${number}，原会话关联完成。`);
    setConfirm(false);
  }

  function associate(version: FixedVersion) {
    if (version.linked) return;
    setVersions((current) => current.map((item) => item.number === version.number ? { ...item, linked: true } : item));
    setAssociationWrites((current) => current + 1);
    setReceipt(`V${version.number} 已关联原消息，版本保存次数未增加。`);
  }

  function readVersion(version: FixedVersion) {
    source.current = versionLink.current.get(version.number) ?? null;
    setActiveVersion(version.number);
    setQuestionIndex(undefined);
    nextFrame(() => heading.current?.focus({ preventScroll: true }));
  }

  function readQuestion(index: number) {
    setQuestionIndex(index);
    nextFrame(() => heading.current?.focus({ preventScroll: true }));
  }

  function back() {
    if (questionIndex !== undefined) {
      const index = questionIndex;
      setQuestionIndex(undefined);
      nextFrame(() => questionLink.current.get(index)?.focus({ preventScroll: true }));
    } else {
      setActiveVersion(undefined);
      nextFrame(() => source.current?.focus({ preventScroll: true }));
    }
  }

  return <div className="agent-fixture-stack">
    <p className="text-sm text-muted-foreground tabular-nums" role="status">
      已保存 {versions.length} 个版本 · 已关联 {associationWrites} 次。{receipt}
    </p>
    <div className="agent-scroll-stage agent-paper-stage">
      <SplitReviewPane mode={active ? "secondary" : "primary"}
        primary={<div className="agent-pane">
          <h2 className="text-block-title">课堂练习编排</h2>
          <ol className="grid gap-2">
            {order.map((id, index) => <li key={id} className="flex flex-wrap items-center gap-2 border-b border-border pb-2">
              <span className="flex-1">{index + 1} · {findQuestion(id).title}</span>
              <Button size="xs" variant="outline" disabled={index === 0 || confirm} aria-label={`上移${findQuestion(id).title}`} onClick={() => move(index, -1)}>上移</Button>
              <Button size="xs" variant="outline" disabled={index === order.length - 1 || confirm}
                aria-label={`下移${findQuestion(id).title}`} onClick={() => move(index, 1)}>下移</Button>
            </li>)}
          </ol>
          <div className="agent-controls">
            <SandboxControls><Button size="sm" variant="outline" aria-pressed={loseLink} disabled={confirm} onClick={() => setLoseLink(!loseLink)}>
              {loseLink ? "恢复关联端口" : "模拟关联失败"}
            </Button></SandboxControls>
            <Button size="sm" disabled={!dirty || confirm} onClick={() => setConfirm(true)}>保存为固定版</Button>
          </div>
          {confirm && <Confirmation title={`确认保存 V${versions.length + 1}`} state="pending" statusLabel="待确认" approveLabel="确认保存" denyLabel="取消"
            onDecision={(decision) => { if (decision === "approve") save(); else setConfirm(false); }}>
            固定当前题目顺序，并向原会话写入关联。
          </Confirmation>}
          {versions.length > 0 && <Message author="原消息" footer={versions.map((version) => version.linked
            ? <InlineCitation key={version.number} ref={(element) => {
                if (element) versionLink.current.set(version.number, element); else versionLink.current.delete(version.number);
              }} label={`课堂练习 · V${version.number}`} onOpen={() => readVersion(version)} />
            : <Button key={version.number} size="sm" variant="outline" onClick={() => associate(version)}>仅重试 V{version.number} 关联</Button>)}>
            <p>打开原消息记录的固定版查看保存时的顺序。</p>
          </Message>}
        </div>}
        secondary={active && <section className="agent-pane" aria-label="固定试卷版本">
          <header className="agent-controls justify-between">
            <h2 className="text-block-title" ref={heading} tabIndex={-1}>
              {activeQuestion ? activeQuestion.title : `课堂练习 · V${active.number}`}
            </h2>
            <Button size="sm" variant="outline" onClick={back}>{activeQuestion ? "返回固定版" : "返回原消息"}</Button>
          </header>
          {activeQuestion && questionIndex !== undefined ? <>
            <p className="text-sm text-muted-foreground tabular-nums">V{active.number} · 第 {questionIndex + 1} / {active.order.length} 题</p>
            <QuestionContent question={activeQuestion} />
            <div className="agent-controls">
              <Button size="sm" variant="outline" disabled={questionIndex === 0} onClick={() => readQuestion(questionIndex - 1)}>上一题</Button>
              <Button size="sm" variant="outline" disabled={questionIndex >= active.order.length - 1} onClick={() => readQuestion(questionIndex + 1)}>下一题</Button>
            </div>
          </> : <ol className="grid gap-2">
            {active.order.map((id, index) => <li key={id}>
              <Button ref={(element) => { if (element) questionLink.current.set(index, element); else questionLink.current.delete(index); }}
                variant="link" size="sm" onClick={() => readQuestion(index)}>{index + 1} · {findQuestion(id).title}</Button>
            </li>)}
          </ol>}
        </section>} />
    </div>
  </div>;
}
