import {
  Badge, Button, Checkbox, DrawerChannelHost, DrawerChannelProvider,
  Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle,
  SplitReviewPane, TooltipProvider, cn, useBasketDrawer, useDrawerChannel,
} from "@ole/ui";
import { AgentMessage, ConfidenceBadge } from "@ole/ui/ai";
import { Check, Plus, ShoppingBasket } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useNextFrame } from "./gallery-sandbox";
import { GallerySelect } from "./gallery-select";
import { questionDifficultyDistribution } from "./pack-e-paper-statistics";

const questions = [
  {
    id: "q-axis", title: "图像上的截距", level: "基础", points: 4,
    prompt: "直线经过 A（0，2）与 B（2，4），它与纵轴交点的纵坐标是多少？",
    options: ["0", "1", "2", "4"], answer: "C · 2",
    steps: ["纵轴上的点横坐标为 0，先找出横坐标为 0 的点 A。", "读出 A 的纵坐标 2，因此纵截距为 2。"],
    asset: "一次函数图像 · 纵截距识读", misconception: "截距符号混淆", tag: "纵截距符号",
  },
  {
    id: "q-trend", title: "解释坐标变化", level: "巩固", points: 6,
    prompt: "一条直线经过 A（1，2）与 B（3，6）。横坐标每增加 1，纵坐标增加多少？",
    options: ["1", "2", "3", "4"], answer: "B · 2",
    steps: ["从 A 到 B，横坐标增加 3 − 1 = 2，纵坐标增加 6 − 2 = 4。", "用纵坐标增量除以横坐标增量，4 ÷ 2 = 2。"],
    asset: "一次函数图像 · 单位变化量识读", misconception: "斜率变化量误读", tag: "斜率与坐标增量",
  },
] as const;

type Question = typeof questions[number];
type BasketEntry = { question: Question; selected: boolean };
type BasketPreset = "empty" | "added" | "basket-open";

const classes = { class2: "初二（2）班", class3: "初二（3）班" };
const basketId = "gallery-agent-question-basket";
const levelColor = { 基础: "var(--ole-chart-categorical-series-1)", 巩固: "var(--ole-chart-categorical-series-2)" };
const keyboardOutline = "focus-visible:ring-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const neutralAction = cn(keyboardOutline, "hover:border-border focus:not-focus-visible:border-border");

function QuestionContent({ question }: { question: Question }) {
  return <div className="grid gap-2 text-ui-body">
    <p>{question.prompt}</p>
    <ol type="A" className="grid list-[upper-alpha] grid-cols-2 gap-x-6 gap-y-1 ps-6 tabular-nums">
      {question.options.map((option) => <li key={option}>{option}</li>)}
    </ol>
  </div>;
}

function QuestionAnalysis({ question }: { question: Question }) {
  return <div className="grid gap-4 text-foreground">
    <QuestionContent question={question} />
    <section className="grid gap-1 border-t border-border pt-3">
      <h3 className="text-ui-body font-semibold">参考答案</h3>
      <p className="text-ui-body tabular-nums">{question.answer}</p>
    </section>
    <section className="grid gap-1">
      <h3 className="text-ui-body font-semibold">解析步骤</h3>
      <ol className="grid list-decimal gap-1 ps-6 text-ui-body">
        {question.steps.map((step) => <li key={step}>{step}</li>)}
      </ol>
    </section>
    <dl className="grid gap-2 border-t border-border pt-3 text-ui-meta">
      <div><dt className="font-semibold">评价图谱中的诊断资产</dt><dd className="text-muted-foreground">{question.asset}</dd></div>
      <div><dt className="font-semibold">错因模式</dt><dd className="text-muted-foreground">{question.misconception}</dd></div>
      <div><dt className="font-semibold">诊断标签</dt><dd className="text-muted-foreground">{question.tag}</dd></div>
    </dl>
  </div>;
}

function BasketAddButton({ added, onAdd }: { added: boolean; onAdd: () => void }) {
  return <Button size="sm" variant="outline" aria-disabled={added || undefined}
    className={cn(neutralAction,
      "aria-disabled:not-data-loading:border-success-border aria-disabled:not-data-loading:bg-success aria-disabled:not-data-loading:text-success-foreground")}
    onClick={added ? undefined : onAdd}>
    {added ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
    {added ? "已加入题篮" : "加入题篮"}
  </Button>;
}

function QuestionBasketConversation({ preset }: { preset: BasketPreset }) {
  const titleId = useId();
  const nextFrame = useNextFrame();
  const basket = useBasketDrawer({ id: basketId, title: "题篮", size: "md" });
  const drawer = useDrawerChannel();
  const [items, setItems] = useState<BasketEntry[]>(() => preset === "empty" ? [] : [{ question: questions[0], selected: true }]);
  const [detail, setDetail] = useState<Question>();
  const [target, setTarget] = useState<keyof typeof classes>("class2");
  const [receipt, setReceipt] = useState("");
  const basketTrigger = useRef<HTMLButtonElement>(null);
  const analysisTrigger = useRef<HTMLButtonElement>(null);
  const analysisHeading = useRef<HTMLHeadingElement>(null);
  const childHeading = useRef<HTMLHeadingElement>(null);
  const basketContent = useRef<HTMLDivElement>(null);
  const selectAll = useRef<HTMLButtonElement>(null);
  const emptyAction = useRef<HTMLButtonElement>(null);
  const openOnMount = useRef(preset === "basket-open");

  useEffect(() => {
    if (!openOnMount.current) return;
    openOnMount.current = false;
    basketTrigger.current?.focus();
    basket.onOpenChange(true);
  }, [basket]);

  const picked = items.filter(({ selected }) => selected).map(({ question }) => question);
  const total = picked.reduce((sum, { points }) => sum + points, 0);
  const basketTotal = items.reduce((sum, { question }) => sum + question.points, 0);
  const difficulties = questionDifficultyDistribution(picked);
  const inBasket = (question: Question) => items.some((entry) => entry.question.id === question.id);

  function add(question: Question) {
    setItems((previous) => previous.some((entry) => entry.question.id === question.id)
      ? previous : [...previous, { question, selected: true }]);
  }

  function remove(question: Question) {
    // Keep focus inside the drawer while the focused row unmounts.
    basketContent.current?.focus({ preventScroll: true });
    setItems((previous) => previous.filter((entry) => entry.question.id !== question.id));
    nextFrame(() => (selectAll.current ?? emptyAction.current)?.focus());
  }

  function openAnalysis(question: Question, trigger: HTMLButtonElement) {
    analysisTrigger.current = trigger;
    setDetail(question);
    nextFrame(() => analysisHeading.current?.focus());
  }

  function openBasketAnalysis(question: Question, trigger: HTMLButtonElement) {
    drawer.pushChild(basketId, {
      id: question.id, host: basketId, kind: "business", mode: "readonly", size: "md",
      title: question.title, focusTarget: () => childHeading.current,
    }, { focusTarget: () => trigger });
  }

  return <section data-stage-specimen="" aria-labelledby={titleId}
    className="@container mx-auto grid w-full max-w-[48rem] min-w-0 gap-6 px-2 py-3 text-foreground">
    <AgentMessage variant="conversation" align="end" aria-label="教师消息">
      结合初二（2）班一次函数读图薄弱点，挑两道基础与巩固分层题，我要加入题篮编排课堂练习。
    </AgentMessage>
    <AgentMessage variant="conversation" align="start" aria-label="Agent 回复">
      <div className="grid min-w-0 gap-4">
        <p><ConfidenceBadge level="fact" label="依据评价图谱" className="me-2"
          detail="选题依据为初二（2）班随堂练习关联的诊断资产，覆盖纵截距识读与斜率变化量。" />
          这两道题分别练习读取纵截距和计算单位变化量，可以按由易到难的顺序编排。</p>
        <header className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-y border-border py-2">
          <h2 id={titleId} className="text-ui-body font-semibold">
            一次函数选题 <span className="text-ui-meta font-normal text-muted-foreground">· 八年级数学</span>
          </h2>
          <Button ref={basketTrigger} size="sm" className={cn(keyboardOutline, "tabular-nums")} aria-haspopup="dialog"
            aria-expanded={basket.open} onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              basket.onOpenChange(true);
            }}>
            <ShoppingBasket aria-hidden="true" />题篮 {items.length} 题 · {basketTotal} 分
          </Button>
        </header>
        <p role="status" className={receipt ? "flex items-center gap-2 rounded-md border border-success-border bg-success p-3 text-ui-body text-success-foreground tabular-nums" : "sr-only"}>
          {receipt && <><Check className="size-4 shrink-0" aria-hidden="true" />{receipt}</>}
        </p>
        <SplitReviewPane mode={detail ? "secondary" : "primary"}
          primary={<div className="grid min-w-0 gap-3 p-1 @lg:grid-cols-2">
            {questions.map((question) => <article key={question.id} aria-labelledby={`${titleId}-${question.id}`}
              className="flex min-w-0 flex-col gap-3 rounded-[14px] border border-border bg-card p-4 text-foreground shadow-(--ole-shadow-tooltip) focus-within:border-ring/40">
              <header className="grid gap-1.5">
                <h3 id={`${titleId}-${question.id}`} className="text-ui-body font-semibold">{question.title}</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">{question.level}</Badge>
                  <span className="text-ui-meta text-muted-foreground tabular-nums">{question.points} 分</span>
                </div>
                <p className="text-ui-meta text-muted-foreground">诊断标签：{question.tag} · 错因模式：{question.misconception}</p>
              </header>
              <QuestionContent question={question} />
              <footer className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-3">
                <Button variant="ghost" size="sm" className={neutralAction}
                  onClick={(event) => openAnalysis(question, event.currentTarget)}>查看解析</Button>
                <BasketAddButton added={inBasket(question)} onAdd={() => add(question)} />
              </footer>
            </article>)}
          </div>}
          secondary={detail && <section aria-label="题目解析" className="grid min-w-0 gap-4 px-1 pb-2 text-foreground">
            <header className="flex flex-wrap items-center justify-between gap-2">
              <h3 ref={analysisHeading} tabIndex={-1} className="text-ui-title font-semibold">{detail.title}</h3>
              <Button variant="outline" size="sm" className={neutralAction} onClick={() => {
                setDetail(undefined);
                nextFrame(() => analysisTrigger.current?.focus());
              }}>返回题目列表</Button>
            </header>
            <QuestionAnalysis question={detail} />
            <footer><BasketAddButton added={inBasket(detail)} onAdd={() => add(detail)} /></footer>
          </section>} />
      </div>
    </AgentMessage>
    <DrawerChannelHost closeLabel="关闭题篮" backLabel="返回题篮" returnFocus={() => basketTrigger.current}
      renderView={(view) => {
        if (!basket.isView(view)) {
          const question = questions.find(({ id }) => id === view.id);
          return question && <section className="grid min-w-0 gap-3 p-4 text-foreground">
            <h2 ref={childHeading} tabIndex={-1} className="text-ui-title font-semibold">题目解析</h2>
            <QuestionAnalysis question={question} />
          </section>;
        }
        return <div ref={basketContent} tabIndex={-1} className="grid min-w-0 gap-3 p-4 text-foreground">
          {items.length === 0 ? <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon"><ShoppingBasket aria-hidden="true" /></EmptyMedia>
              <EmptyTitle>题篮为空</EmptyTitle>
              <EmptyDescription>从题卡加入要编排的课堂练习题。</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button ref={emptyAction} variant="outline" className={cn(neutralAction, "max-[599px]:min-h-11")}
                onClick={() => basket.onOpenChange(false)}>返回选题</Button>
            </EmptyContent>
          </Empty> : <>
            <p className="text-ui-body font-semibold tabular-nums">题篮合计 {items.length} 题 · {basketTotal} 分</p>
            <label className="flex min-h-6 w-fit items-center gap-2 text-ui-body">
              <Checkbox ref={selectAll} checked={picked.length === items.length}
                indeterminate={picked.length > 0 && picked.length < items.length}
                onCheckedChange={(selected) => setItems((previous) => previous.map((entry) => ({ ...entry, selected })))} />
              选择全部
            </label>
            <ul aria-label="题篮题目" className="divide-y divide-border border-y border-border">
              {items.map(({ question, selected }) => <li key={question.id} className="flex min-w-0 items-center gap-2 py-2">
                <label className="flex min-h-6 min-w-6 items-center justify-center">
                  <Checkbox aria-label={`选择${question.title}`} checked={selected}
                    onCheckedChange={(checked) => setItems((previous) => previous.map((entry) =>
                      entry.question.id === question.id ? { ...entry, selected: checked } : entry))} />
                </label>
                <div className="min-w-0 flex-1">
                  <Button variant="link" size="sm" className={cn(keyboardOutline, "min-w-0 max-w-full justify-start whitespace-normal px-0 text-start")}
                    onClick={(event) => openBasketAnalysis(question, event.currentTarget)}>{question.title}</Button>
                  <p className="text-ui-meta text-muted-foreground tabular-nums">{question.level} · {question.points} 分</p>
                </div>
                <Button size="sm" variant="ghost" className={neutralAction} aria-label={`移出${question.title}`}
                  onClick={() => remove(question)}>移出</Button>
              </li>)}
            </ul>
            <section className="grid gap-2" aria-label="已选题目统计">
              <p className="text-ui-body font-semibold tabular-nums" role="status">已选 {picked.length} 题 / {total} 分</p>
              <div className="flex h-2 overflow-hidden rounded-sm bg-muted" aria-hidden="true">
                {difficulties.map(({ level, percentage }) =>
                  <span key={level} style={{ width: `${percentage}%`, background: levelColor[level] }} />)}
              </div>
              <ul aria-label="难度图例" className="flex flex-wrap gap-x-4 gap-y-1 text-ui-meta text-muted-foreground tabular-nums">
                {difficulties.map(({ level, count }) => <li key={level} className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="size-2.5 rounded-sm" style={{ background: levelColor[level] }} />
                  {level} {count} 题
                </li>)}
              </ul>
            </section>
          </>}
        </div>;
      }}
      renderFooter={(view) => basket.isView(view) && items.length > 0 ? <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-2 text-foreground">
        <GallerySelect showLabel label="编排班级" size="sm" options={classes} value={target} onValueChange={setTarget}
          triggerClassName={cn(keyboardOutline, "max-[599px]:min-h-11")} />
        <Button size="sm" className={cn(keyboardOutline, "max-[599px]:min-h-11")} disabled={picked.length === 0} onClick={() => {
          setReceipt(`已为${classes[target]}生成编排草稿：${picked.length} 题 · ${total} 分`);
          basket.onOpenChange(false);
        }}>进入编排草稿</Button>
      </div> : undefined} />
  </section>;
}

export default function QuestionBasketStage({ state }: { state: string }) {
  const preset = state === "added" || state === "basket-open" ? state : "empty";
  return <TooltipProvider>
    <DrawerChannelProvider key={preset}><QuestionBasketConversation preset={preset} /></DrawerChannelProvider>
  </TooltipProvider>;
}
