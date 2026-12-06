import { useEffect, useRef, useState, type RefObject } from "react";
import {
  Button, Collapsible, CollapsiblePanel, CollapsibleTrigger, Dialog, DialogDescription, DialogFooter,
  DialogHeader, DialogPanel, DialogPopup, DialogTitle, Skeleton,
} from "@ole/ui";
import { AiTaskStateChip } from "@ole/ui/ai";
import { Check, ChevronDown, Plus } from "lucide-react";
import { bankReadingParts, hasCompactNumericOptions, type BankQuestion } from "./question-bank-examples";
import { bankTextRenderer } from "./question-bank-text";
import { QuestionParts } from "./question-parts";
import { loadPracticeGroup, type PracticeCandidate } from "./question-practice-client";
import type { RelatedPracticeMode } from "./question-related-examples";
import { QuestionStructureFigure } from "./question-structure-figure";

const titles = { variant: "变式题", derived: "衍生题" };

type BasketProps = { basket: readonly BankQuestion[]; onToggleBasket: (question: BankQuestion) => void };
type CachedGroup = { number: number; items: PracticeCandidate[] };
type PracticeHistory = { last: number; groups: Map<number, CachedGroup> };

function PracticeItem({ candidate, number, added, onToggleBasket }: {
  candidate: PracticeCandidate; number: number; added: boolean; onToggleBasket: BasketProps["onToggleBasket"];
}) {
  const [expanded, setExpanded] = useState(false);
  const { question, teachingUse } = candidate;
  const { prompt, passage } = bankReadingParts(question);
  const format = bankTextRenderer(question.subject);
  const lang = question.subject === "英语" ? "en" : undefined;
  const option = question.options?.find(({ id }) => id === question.answer);
  const label = `候选 ${number}`;
  return (
    <li data-related-question-id={question.id} className="@container grid min-w-0 gap-2.5 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="font-medium text-ui-body">{label}</h3>
        <span className="text-ui-meta text-muted-foreground">{question.kind} · {question.points} 分</span>
        <Button className="ms-auto" variant={added ? "secondary" : "outline"} size="sm"
          aria-label={`${added ? "移出试题篮" : "加入试题篮"}：${label}`} onClick={() => onToggleBasket(question)}>
          {added ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}{added ? "已加入" : "加入试题篮"}
        </Button>
      </div>
      <p lang={lang} className="question-prompt whitespace-pre-wrap wrap-anywhere">{format(prompt)}</p>
      {passage && <p lang={lang} className="question-reading border-s-2 border-border ps-3 whitespace-pre-wrap wrap-anywhere">{format(passage)}</p>}
      {question.diagram && <QuestionStructureFigure diagram={question.diagram} />}
      {question.parts && <div className="question-body"><QuestionParts parts={question.parts} display="stem" format={format} /></div>}
      {question.options && <ol aria-label="题目选项" className={hasCompactNumericOptions(question)
        ? "grid max-w-sm grid-cols-2 gap-x-4 gap-y-1 @min-[23rem]:grid-cols-4"
        : "grid grid-cols-1 gap-x-4 gap-y-1 @min-[28rem]:grid-cols-2"}>
        {question.options.map(({ id, content }) => <li key={id} className="question-body flex items-baseline gap-2 wrap-anywhere">
          <span className="font-mono text-ui-meta text-muted-foreground">{id}</span><span lang={lang}>{format(content)}</span>
        </li>)}
      </ol>}
      <Collapsible open={expanded} onOpenChange={setExpanded}>
        <CollapsibleTrigger render={<Button size="sm" variant="ghost" className="-ms-2" />}
          aria-label={`${label}答案与解析`}><ChevronDown aria-hidden="true" className={expanded ? "rotate-180" : undefined} />
          {expanded ? "收起解析" : "答案与解析"}
        </CollapsibleTrigger>
        <CollapsiblePanel>
          <dl className="mt-1 grid min-w-0 gap-2 rounded-lg bg-muted/50 px-3 py-2">
            {question.parts ? <div><dt className="sr-only">分问讲解</dt><dd><QuestionParts parts={question.parts} display="solution" format={format} /></dd></div>
            : <><div><dt className="text-ui-meta text-muted-foreground">参考答案</dt>
              <dd className="question-answer-value wrap-anywhere">{option ? <><span className="me-2 font-mono">{option.id}</span>{format(option.content)}</> : format(question.answer)}</dd></div>
            <div><dt className="text-ui-meta text-muted-foreground">解析</dt><dd className="question-explanation wrap-anywhere">{format(question.explanation)}</dd></div></>}
            <div><dt className="text-ui-meta text-muted-foreground">教学用法</dt><dd className="question-body">{teachingUse}</dd></div>
            <div className="text-ui-meta text-muted-foreground"><dt>练习来源</dt><dd>{question.source} · <span className="wrap-anywhere font-mono">{question.id} · {question.version}</span></dd></div>
          </dl>
        </CollapsiblePanel>
      </Collapsible>
    </li>
  );
}

function PracticeGroups({ question, mode, active, history, basket, onToggleBasket }: BasketProps & {
  question: BankQuestion; mode: RelatedPracticeMode; active: boolean; history: PracticeHistory;
}) {
  const [requested, setRequested] = useState(history.last);
  const [ready, setReady] = useState(() => history.groups.get(history.last));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const groupHeading = useRef<HTMLParagraphElement>(null);
  const pendingFocus = useRef(false);
  const busy = ready?.number !== requested && !failed;
  useEffect(() => {
    if (!active || history.groups.has(requested)) return;
    const controller = new AbortController();
    // Allow teachers to inspect the waiting state in a fast, local-only Gallery preview.
    const timer = window.setTimeout(async () => {
      try {
        const items = await loadPracticeGroup(question, mode, requested, controller.signal);
        if (controller.signal.aborted) return;
        const result = { number: requested, items };
        history.groups.set(requested, result);
        history.last = requested;
        setReady(result);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }, 950);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [question, mode, active, history, requested, attempt]);

  useEffect(() => {
    if (active && pendingFocus.current && ready?.number === requested) {
      pendingFocus.current = false;
      groupHeading.current?.focus();
    }
  }, [active, ready, requested]);

  function selectGroup(number: number) {
    pendingFocus.current = true;
    setFailed(false);
    setRequested(number);
    const cached = history.groups.get(number);
    if (cached) { history.last = number; setReady(cached); }
  }

  return <>
    <DialogHeader className="shrink-0 pe-14">
      <DialogTitle>{titles[mode]}</DialogTitle>
      <DialogDescription>画廊模拟 AI 生成 · 每组 3 题，可逐题加入试题篮</DialogDescription>
    </DialogHeader>
    <DialogPanel className="min-w-0">
      <div role="status" aria-live="polite" aria-atomic="true">
        {busy && <AiTaskStateChip state="generating" label={`正在生成第 ${requested} 组${titles[mode]}…`} announcement="off" />}
        {failed && <p className="text-ui-body text-error-foreground">第 {requested} 组生成失败，请重试。</p>}
        {!busy && !failed && ready && <span className="sr-only">第 {ready.number} 组已就绪，共 3 题。</span>}
      </div>
      {busy && !ready && <div aria-hidden="true" className="mt-2 grid divide-y divide-border">
        {[1, 2, 3].map((slot) => <div key={slot} className="grid gap-3 py-5">
          <Skeleton animated={false} className="h-3 w-20" /><Skeleton animated={false} className="h-4 w-4/5" />
          <Skeleton animated={false} className="h-3 w-1/2" />
        </div>)}
      </div>}
      {ready && <>
        <p ref={groupHeading} tabIndex={-1} className="mb-3 mt-1 text-ui-meta text-muted-foreground">
          第 {ready.number} 组 / 共 2 组
        </p>
        <ol aria-label={`第 ${ready.number} 组候选练习`} className="divide-y divide-border">
          {ready.items.map((candidate, index) => <PracticeItem key={candidate.question.id} candidate={candidate}
            number={index + 1} added={basket.some(({ id, version }) => id === candidate.question.id && version === candidate.question.version)}
            onToggleBasket={onToggleBasket} />)}
        </ol>
      </>}
    </DialogPanel>
    <DialogFooter className="shrink-0">
      {ready && <Button variant="outline" disabled={busy || ready.number === 1} onClick={() => selectGroup(ready.number - 1)}>上一组</Button>}
      {failed ? <Button onClick={() => {
        pendingFocus.current = true;
        setFailed(false);
        setAttempt((n) => n + 1);
      }}>重新生成</Button>
        : <Button variant="outline" disabled={busy || ready?.number === 2} onClick={() => selectGroup(2)}>换下一组</Button>}
    </DialogFooter>
  </>;
}

export function QuestionRelatedPracticeDialog({ question, mode, onClose, returnFocus, basket, onToggleBasket }: BasketProps & {
  question: BankQuestion; mode: RelatedPracticeMode | null; onClose: () => void; returnFocus: RefObject<HTMLElement | null>;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const sessions = useRef(new Map<string, PracticeHistory>());
  const [shownMode, setShownMode] = useState(mode);
  if (mode && mode !== shownMode) setShownMode(mode);
  if (!shownMode) return null;
  const key = `${question.id}@${question.version}/${shownMode}`;
  let history = sessions.current.get(key);
  if (!history) { history = { last: 1, groups: new Map() }; sessions.current.set(key, history); }
  return (
    <Dialog open={mode !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogPopup data-visual-scope="component" data-question-related-practice={shownMode} className="sm:max-w-2xl"
        closeProps={{ "aria-label": `关闭${titles[shownMode]}`, ref: closeButton }} initialFocus={closeButton} finalFocus={returnFocus}>
        <PracticeGroups key={key} question={question} mode={shownMode} history={history} active={mode !== null}
          basket={basket} onToggleBasket={onToggleBasket} />
      </DialogPopup>
    </Dialog>
  );
}
