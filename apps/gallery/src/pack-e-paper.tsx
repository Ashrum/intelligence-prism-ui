import {
  Button, Card, Checkbox, Collapsible, CollapsiblePanel, CollapsibleTrigger,
  DrawerChannelHost, DrawerChannelProvider, Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle,
  SplitReviewPane, useBasketDrawer, useDrawerChannel,
} from "@ole/ui";
import { AiStateChip, Confirmation, InlineCitation, Message } from "@ole/ui/ai";
import { Check, ChevronDown, ChevronRight, Plus, ShoppingBasket } from "lucide-react";
import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { GallerySelect } from "./gallery-select";
import { SandboxControls, useNextFrame } from "./gallery-sandbox";
import { questionDifficultyDistribution } from "./pack-e-paper-statistics";
import { PreviewToolbar, PreviewToolbarPager } from "./preview-toolbar";
import "./pack-e-question-content.css";

const questions = [
  {
    id: "q-axis", title: "图像上的截距", points: 4, level: "基础",
    prompt: "直线经过 A（0，2）与 B（2，4），它与纵轴交点的纵坐标是多少？",
    options: ["0", "1", "2", "4"],
    answerIndex: 2,
    explanation: "纵轴上的点横坐标为 0。A 点的横坐标为 0，且在这条直线上，因此交点就是 A（0，2），纵坐标为 2。",
  },
  {
    id: "q-trend", title: "解释坐标变化", points: 6, level: "巩固",
    prompt: "一条直线经过 A（1，2）与 B（3，6）。横坐标每增加 1，纵坐标增加多少？",
    options: ["1", "2", "3", "4"],
    answerIndex: 1,
    explanation: "从 A 到 B，横坐标增加 3 − 1 = 2，纵坐标增加 6 − 2 = 4。这条直线的变化率为 4 ÷ 2 = 2，所以横坐标每增加 1，纵坐标增加 2。",
  },
] as const;
type Question = typeof questions[number];
type QuestionId = Question["id"];
type BasketPreset = "empty" | "added" | "basket-open";
type BasketEntry = { id: QuestionId; selected: boolean };
const findQuestion = (id: QuestionId) => questions.find((question) => question.id === id)!;
const classes = { class2: "初二（2）班", class3: "初二（3）班" };
const basketId = "gallery-question-basket";
const levelColor = { 基础: "var(--ole-chart-categorical-series-1)", 巩固: "var(--ole-chart-categorical-series-2)" };

const optionLetters = ["A", "B", "C", "D"] as const;

function QuestionContent({ question, heading, revealAnswer = false }: {
  question: Question;
  heading?: ReactNode;
  revealAnswer?: boolean;
}) {
  const compactOptions = question.options.every((option) => option.length <= 3);

  return <div className="gallery-question-content grid min-w-0 gap-2.5">
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      {heading}
      <div className="flex flex-wrap items-center gap-2 text-ui-meta text-muted-foreground">
        <span>{question.level}</span>
        <span className="tabular-nums">{question.points} 分</span>
      </div>
    </div>
    <p className="gallery-question-prompt text-ui-title">{question.prompt}</p>
    <ol type="A" aria-label="选项" className="gallery-question-options text-read-body tabular-nums"
      data-compact={compactOptions || undefined}>
      {question.options.map((option) => <li key={option}>{option}</li>)}
    </ol>
    {revealAnswer && <Collapsible key={question.id} className="gallery-question-solution grid gap-2">
      <CollapsibleTrigger render={<Button size="sm" variant="ghost" className="gallery-question-solution-trigger -ms-2 w-fit" />}>
        答案与解析<ChevronDown aria-hidden="true" />
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <dl className="grid gap-3 rounded-lg bg-muted px-4 py-3 text-read-body">
          <div>
            <dt className="text-ui-meta text-muted-foreground">标准答案</dt>
            <dd className="font-medium text-success-foreground tabular-nums">{optionLetters[question.answerIndex]}. {question.options[question.answerIndex]}</dd>
          </div>
          <div>
            <dt className="text-ui-meta text-muted-foreground">答案解析</dt>
            <dd>{question.explanation}</dd>
          </div>
        </dl>
      </CollapsiblePanel>
    </Collapsible>}
  </div>;
}

function BasketAddButton({ added, questionTitle, onAdd }: {
  added: boolean;
  questionTitle?: string;
  onAdd: () => void;
}) {
  const label = added ? "已加入题篮" : "加入题篮";
  return <Button size="sm" variant={added ? "ghost" : "outline"}
    aria-label={questionTitle ? `${label}：${questionTitle}` : undefined}
    aria-disabled={added || undefined} data-basket-state={added ? "added" : "available"}
    onClick={added ? undefined : onAdd}>
    {added ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
    {label}
  </Button>;
}

export function QuestionBasketStage({ state }: { state: string }) {
  const preset = state === "added" || state === "basket-open" ? state : "empty";
  return <DrawerChannelProvider key={preset}>
    <QuestionBasketExample preset={preset} showVersionControl={false} />
  </DrawerChannelProvider>;
}

export function QuestionBasketExample({ preset = "empty", showVersionControl = true }: {
  preset?: BasketPreset;
  showVersionControl?: boolean;
} = {}) {
  const titleId = useId();
  const basketTotalId = useId();
  const nextFrame = useNextFrame();
  const basket = useBasketDrawer({ id: basketId, title: "题篮", size: "md" });
  const drawer = useDrawerChannel();
  const [detail, setDetail] = useState<Question>();
  const [items, setItems] = useState<BasketEntry[]>(() => preset === "empty" ? [] : [{ id: "q-axis", selected: true }]);
  const [expired, setExpired] = useState(false);
  const [target, setTarget] = useState<keyof typeof classes>("class2");
  const [receipt, setReceipt] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const basketTrigger = useRef<HTMLButtonElement>(null);
  const emptyAction = useRef<HTMLButtonElement>(null);
  const basketSummary = useRef<HTMLParagraphElement>(null);
  const selectAllRef = useRef<HTMLButtonElement>(null);
  const messageLink = useRef<Record<QuestionId, HTMLButtonElement | null>>({ "q-axis": null, "q-trend": null });
  const openOnMount = useRef(preset === "basket-open");

  useEffect(() => {
    if (!openOnMount.current) return;
    openOnMount.current = false;
    basketTrigger.current?.focus({ preventScroll: true });
    basket.onOpenChange(true);
  }, [basket]);

  const isAvailable = (id: QuestionId) => id !== "q-axis" || !expired;
  const eligible = items.filter(({ id }) => isAvailable(id));
  const picked = eligible.filter(({ selected }) => selected).map(({ id }) => findQuestion(id));
  const total = picked.reduce((sum, { points }) => sum + points, 0);
  const basketTotal = items.reduce((sum, { id }) => sum + findQuestion(id).points, 0);
  const difficulties = questionDifficultyDistribution(picked);
  const inBasket = (id: QuestionId) => items.some((entry) => entry.id === id);

  function openQuestion(question: Question) {
    setDetail(question);
    nextFrame(() => heading.current?.focus({ preventScroll: true }));
  }

  function add(id: QuestionId) {
    if (!isAvailable(id) || inBasket(id)) return;
    setItems((previous) => previous.some((entry) => entry.id === id) ? previous : [...previous, { id, selected: true }]);
    setReceipt("");
  }

  function remove(id: QuestionId) {
    setItems((previous) => previous.filter((entry) => entry.id !== id));
    nextFrame(() => {
      const destination = selectAllRef.current?.disabled ? undefined : selectAllRef.current;
      (destination ?? emptyAction.current ?? basketSummary.current)?.focus({ preventScroll: true });
    });
  }

  function openBasketDetail(id: QuestionId, event: MouseEvent<HTMLButtonElement>) {
    const trigger = event.currentTarget;
    drawer.pushChild(basketId, { id, host: basketId, kind: "business", mode: "readonly", size: "md", title: findQuestion(id).title },
      { focusTarget: () => trigger });
  }

  return <div className="gallery-question-stage"><Card render={<section />} aria-labelledby={titleId}
    className="gallery-question-basket mx-auto min-w-0 rounded-(--ole-radius-floating) border-border" data-stage-specimen="">
    <header className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2.5 sm:px-4">
      <div>
        <h3 id={titleId} className="text-ui-title font-semibold">一次函数选题</h3>
        <p className="text-ui-meta text-muted-foreground">八年级数学</p>
      </div>
      <Button ref={basketTrigger} size="sm" aria-label={`题篮（${items.length}）`} aria-describedby={basketTotalId}
        aria-haspopup="dialog" aria-expanded={basket.open} onClick={() => basket.onOpenChange(true)}>
        <ShoppingBasket aria-hidden="true" />
        题篮 <span className="tabular-nums">{items.length} 题 · {basketTotal} 分</span>
      </Button>
      <p id={basketTotalId} className="sr-only" role="status">题篮合计 {items.length} 题 · {basketTotal} 分</p>
    </header>
    {showVersionControl && <SandboxControls>
      <Button size="sm" variant="outline" onClick={() => {
        if (!expired) setItems((previous) => previous.map((entry) => entry.id === "q-axis" ? { ...entry, selected: false } : entry));
        setExpired(!expired);
      }}>{expired ? "恢复第一题版本" : "模拟第一题题版失效"}</Button>
    </SandboxControls>}
    <div className="min-w-0">
      <SplitReviewPane mode={detail ? "secondary" : "primary"}
        primary={!detail && <div className="min-w-0">
          <div className="gallery-question-basket-list grid min-w-0">
            {questions.map((question) => <article key={question.id} className="gallery-question-card flex min-w-0 flex-col gap-3">
              <QuestionContent question={question} heading={<h4 className="min-w-0 flex-1">
                <InlineCitation className="-ms-1 min-h-7 w-max max-w-full justify-start border-transparent bg-transparent px-1 text-start text-ui-body font-medium hover:underline"
                  label={<><span className="min-w-0 wrap-anywhere">{question.title}</span><ChevronRight aria-hidden="true" /></>}
                  ref={(element) => { messageLink.current[question.id] = element; }}
                  onOpen={() => openQuestion(question)} />
              </h4>} />
              <footer className="mt-auto pt-1">
                {isAvailable(question.id) ? <BasketAddButton questionTitle={question.title} added={inBasket(question.id)}
                  onAdd={() => add(question.id)} /> : <AiStateChip tone="warning">题版失效</AiStateChip>}
              </footer>
            </article>)}
          </div>
          {receipt && <p role="status" className="border-t border-border px-3 py-2.5 text-sm sm:px-4">{receipt}</p>}
        </div>}
        secondary={detail && <section className="gallery-question-card grid min-w-0 gap-3" aria-label="题目详情">
          <header className="agent-controls justify-between gap-3">
            <h4 ref={heading} tabIndex={-1} className="text-ui-body font-semibold">{detail.title}</h4>
            <Button size="sm" variant="outline" onClick={() => {
              const id = detail.id;
              setDetail(undefined);
              nextFrame(() => messageLink.current[id]?.focus({ preventScroll: true }));
            }}>返回原消息</Button>
          </header>
          {isAvailable(detail.id) ? <>
            <QuestionContent question={detail} revealAnswer />
            <footer className="pt-1"><BasketAddButton added={inBasket(detail.id)} onAdd={() => add(detail.id)} /></footer>
          </> : <p role="status">该固定题版已失效。请先核对当前可用题版。</p>}
        </section>} />
    </div>
    <DrawerChannelHost closeLabel="关闭题篮" backLabel="返回题篮" returnFocus={() => basketTrigger.current} renderView={(view) => {
      if (view.id !== basketId) {
        const question = findQuestion(view.id as QuestionId);
        return <div className="p-4">{isAvailable(question.id) ?
          <QuestionContent question={question} revealAnswer /> :
          <p role="status">该固定题版已失效。请先核对当前可用题版。</p>}</div>;
      }
      return <div className="grid gap-3 p-4">
        {items.length === 0 ? <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon"><ShoppingBasket aria-hidden="true" /></EmptyMedia>
            <EmptyTitle>题篮为空</EmptyTitle>
            <EmptyDescription>从题卡加入题目，再选择需要编排的题。</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button ref={emptyAction} variant="outline" onClick={() => {
              setDetail(undefined);
              basket.onOpenChange(false);
            }}>返回选题</Button>
          </EmptyContent>
        </Empty> : <>
          <p ref={basketSummary} tabIndex={-1} className="text-sm text-muted-foreground tabular-nums">
            题篮合计 {items.length} 题 · {basketTotal} 分
          </p>
          <label className="agent-controls min-h-6">
            <Checkbox ref={selectAllRef} checked={eligible.length > 0 && picked.length === eligible.length}
              indeterminate={picked.length > 0 && picked.length < eligible.length}
              disabled={!eligible.length} onCheckedChange={(checked) => setItems((previous) => previous.map((entry) =>
                ({ ...entry, selected: checked && isAvailable(entry.id) })))} />
            选择全部可用题
          </label>
          <ul className="grid gap-2">
            {items.map(({ id, selected }) => {
              const { title, points } = findQuestion(id);
              const available = isAvailable(id);
              return <li key={id} className="flex min-w-0 flex-wrap items-center gap-2 border-b border-border pb-2">
                <label className="flex min-h-6 min-w-6 items-center justify-center">
                  <Checkbox aria-label={`选择${title}`} checked={available && selected} disabled={!available}
                    onCheckedChange={(checked) => setItems((previous) => previous.map((entry) =>
                      entry.id === id ? { ...entry, selected: checked } : entry))} />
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
    }} renderFooter={(view) => view.id === basketId && items.length > 0 && <div className="grid w-full gap-2">
      <p className="text-sm tabular-nums">已选 {picked.length}/{items.length} 题 · {total} 分</p>
      <div className="agent-controls">
        <GallerySelect label="编排班级" options={classes} value={target} onValueChange={setTarget} />
        <Button size="sm" className="max-[599px]:min-h-11" disabled={picked.length === 0} onClick={() => {
          setDetail(undefined);
          setReceipt(`已将 ${picked.map(({ title }) => title).join("、")} 送入${classes[target]}的合成编排草稿（${total} 分）。`);
          basket.onOpenChange(false);
        }}>进入编排</Button>
      </div>
    </div>} />
  </Card></div>;
}

type FixedVersion = { number: number; order: readonly QuestionId[]; linked: boolean };

export function PaperVersionsExample() {
  const nextFrame = useNextFrame();
  const questionContentId = useId();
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
            <div id={questionContentId}>
              <QuestionContent question={activeQuestion} revealAnswer />
            </div>
            <PreviewToolbar label="固定试卷工具栏" orientation="horizontal">
              <PreviewToolbarPager groupLabel="相邻题导航" previousLabel="上一题" nextLabel="下一题"
                current={questionIndex} count={active.order.length} controls={questionContentId} onChange={readQuestion}
                status={`V${active.number} · 第 ${questionIndex + 1} / ${active.order.length} 题`} />
            </PreviewToolbar>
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
