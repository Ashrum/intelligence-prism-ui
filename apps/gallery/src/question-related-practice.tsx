import { useEffect, useRef, useState } from "react";
import {
  Button, Collapsible, CollapsiblePanel, CollapsibleTrigger, Skeleton,
} from "@ole/ui";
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
    <li data-related-question-id={question.id} className="question-bank-specimen__practice-item @container grid min-w-0 content-start gap-1 py-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h5 className="question-bank-specimen__node text-ui-meta tabular-nums"><span className="sr-only">候选 </span>{number}</h5>
        <span className="text-ui-meta text-muted-foreground">{question.kind} · {question.points} 分</span>
        <Button className="question-bank-specimen__basket-action ms-auto" variant="outline" size="xs" aria-pressed={added}
          aria-label={`${added ? "移出试题篮" : "加入试题篮"}：${label}`} onClick={() => onToggleBasket(question)}>
          {added ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}{added ? "已加入" : "加入"}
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
        <CollapsibleTrigger render={<Button size="sm" variant="ghost" className="question-bank-specimen__practice-answer -ms-2" />}
          aria-label={`${label}答案与解析`}><ChevronDown aria-hidden="true" className={expanded ? "rotate-180" : undefined} />
          {expanded ? "收起解析" : "答案与解析"}
        </CollapsibleTrigger>
        <CollapsiblePanel>
          <dl className="mt-1 grid min-w-0 gap-2 rounded-lg bg-muted px-3 py-2">
            {question.parts ? <div><dt className="sr-only">分问讲解</dt><dd><QuestionParts parts={question.parts} display="solution" format={format} /></dd></div>
            : <><div><dt className="text-ui-meta text-muted-foreground">参考答案</dt>
              <dd className="question-answer-value wrap-anywhere">{option ? <><span className="me-2 font-mono">{option.id}</span>{format(option.content)}</> : format(question.answer)}</dd></div>
            <div><dt className="text-ui-meta text-muted-foreground">解析</dt><dd className="question-explanation wrap-anywhere">{format(question.explanation)}</dd></div></>}
            <div><dt className="text-ui-meta text-muted-foreground">教学用法</dt><dd className="question-body">{format(teachingUse)}</dd></div>
            <div className="text-ui-meta text-muted-foreground"><dt>练习来源</dt><dd>{question.source} · <span className="wrap-anywhere font-mono">{question.id} · {question.version}</span></dd></div>
          </dl>
        </CollapsiblePanel>
      </Collapsible>
    </li>
  );
}

// Match a collapsed candidate's row, rail and responsive height without exposing fake questions to AT.
function PracticeSkeleton() {
  return <ol aria-hidden="true" className="question-bank-specimen__timeline">
    {[1, 2, 3].map(number => <li key={number}
      className="question-bank-specimen__practice-item question-bank-specimen__placeholder grid content-start gap-2 py-2">
      <span className="question-bank-specimen__node text-ui-meta tabular-nums">{number}</span>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-3 w-16" /><Skeleton className="h-6 w-12 rounded-full" />
      </div>
      <Skeleton className="mt-1 h-3 w-4/5" /><Skeleton className="h-3 w-2/5" />
    </li>)}
  </ol>;
}

function PracticeGroups({ question, mode, onClose, history, basket, onToggleBasket }: BasketProps & {
  question: BankQuestion; mode: RelatedPracticeMode; onClose: () => void; history: PracticeHistory;
}) {
  const [requested, setRequested] = useState(history.last);
  const [ready, setReady] = useState(() => history.groups.get(history.last));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const groupHeading = useRef<HTMLSpanElement>(null);
  const pendingFocus = useRef(false);
  const busy = ready?.number !== requested && !failed;
  useEffect(() => {
    if (history.groups.has(requested)) return;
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
    }, 500);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [question, mode, history, requested, attempt]);

  useEffect(() => {
    if (pendingFocus.current && ready?.number === requested) {
      pendingFocus.current = false;
      const heading = groupHeading.current;
      if (heading?.closest("section")?.contains(document.activeElement)) heading.focus({ preventScroll: true });
    }
  }, [ready, requested]);

  function selectGroup(number: number) {
    pendingFocus.current = true;
    setFailed(false);
    setRequested(number);
    const cached = history.groups.get(number);
    if (cached) { history.last = number; setReady(cached); }
  }

  return <section data-question-related-practice={mode} aria-label={titles[mode]}
    className="question-bank-specimen__practice question-bank-specimen__inset grid min-w-0 gap-2"
    onKeyDown={(event) => { if (event.key === "Escape" && !event.defaultPrevented) { event.stopPropagation(); onClose(); } }}>
    <header className="question-bank-specimen__practice-head flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2">
        <h4 className="text-ui-action font-medium">{titles[mode]}</h4>
        <span ref={groupHeading} tabIndex={-1} className="text-ui-meta text-muted-foreground tabular-nums">
          {failed || busy ? <span role="status" aria-atomic="true">{failed ? <span className="text-error-foreground">第 {requested} 组生成失败，请重试。</span> :
            `正在生成第 ${requested} 组…`}</span> : <>第 {requested} 组 / 共 2 组</>}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <Button variant="ghost" size="sm" disabled={busy || !ready || ready.number === 1} onClick={() => selectGroup(1)}>上一组</Button>
        {failed ? <Button size="sm" variant="outline" onClick={() => {
          pendingFocus.current = true; setFailed(false); setAttempt((n) => n + 1);
        }}>重新生成</Button> : <Button size="sm" variant="ghost" disabled={busy || ready?.number === 2} onClick={() => selectGroup(2)}>换下一组</Button>}
        <Button size="sm" variant="ghost" aria-label={`关闭${titles[mode]}`} onClick={onClose}>收起</Button>
      </div>
    </header>
    {busy && <PracticeSkeleton />}
    {!busy && ready && <ol aria-label={`第 ${ready.number} 组候选练习`} className="question-bank-specimen__timeline">
      {ready.items.map((candidate, index) => <PracticeItem key={candidate.question.id} candidate={candidate} number={index + 1}
        added={basket.some(({ id, version }) => id === candidate.question.id && version === candidate.question.version)} onToggleBasket={onToggleBasket} />)}
    </ol>}
  </section>;
}

export function QuestionRelatedPracticePanel({ question, mode, onClose, basket, onToggleBasket }: BasketProps & {
  question: BankQuestion; mode: RelatedPracticeMode | null; onClose: () => void;
}) {
  const sessions = useRef(new Map<RelatedPracticeMode, PracticeHistory>());
  if (!mode) return null;
  let history = sessions.current.get(mode);
  if (!history) { history = { last: 1, groups: new Map() }; sessions.current.set(mode, history); }
  return <PracticeGroups key={mode} question={question} mode={mode} history={history}
    onClose={onClose} basket={basket} onToggleBasket={onToggleBasket} />;
}
