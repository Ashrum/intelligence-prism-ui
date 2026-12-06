import { useRef, useState, type RefObject } from "react";
import {
  Button, Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle,
} from "@ole/ui";
import { Plus } from "lucide-react";
import { bankReadingParts, type BankQuestion } from "./question-bank-examples";
import { relatedPracticeQuestion, type RelatedPracticeMode } from "./question-related-examples";
import { renderBankMathText } from "./question-bank-text";

export type { RelatedPracticeMode } from "./question-related-examples";

const modeLabels = {
  variant: {
    title: "变式题",
    description: "保留考点和题型，换一组条件或材料练习同一种方法。",
  },
  derived: {
    title: "衍生题",
    description: "沿用原题的材料或方法，增加一个值得继续追问的教学目标。",
  },
};

function ComparisonQuestion({ question, heading, provenance }: {
  question: BankQuestion;
  heading: string;
  provenance: string;
}) {
  const { prompt, passage } = bankReadingParts(question);
  const renderText = question.subject === "数学" ? renderBankMathText : String;
  const language = question.subject === "英语" ? "en" : undefined;
  const answerOption = question.options?.find(({ id }) => id === question.answer);

  return (
    <section aria-label={heading} className="min-w-0">
      <h3 className="mb-2 text-ui-title font-semibold">{heading}</h3>
      <p className="mb-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-ui-meta text-muted-foreground">
        <span>{question.kind}</span>
        <span>{question.knowledge}</span>
      </p>
      <p lang={language} className="whitespace-pre-wrap wrap-anywhere text-read-body">{renderText(prompt)}</p>
      {passage && (
        <p lang={language} className="question-reading mt-2 border-s-2 border-border ps-3 whitespace-pre-wrap wrap-anywhere">
          {renderText(passage)}
        </p>
      )}
      {question.options && (
        <ol aria-label="题目选项" className="mt-3 grid list-none gap-1.5 text-read-body">
          {question.options.map(({ id, content }) => (
            <li key={id} className="flex min-w-0 gap-2">
              <span className="shrink-0 font-mono text-muted-foreground">{id}</span>
              <span lang={language} className="wrap-anywhere">{renderText(content)}</span>
            </li>
          ))}
        </ol>
      )}
      <dl className="mt-4 grid gap-2.5 border-t border-border pt-3">
        <div>
          <dt className="text-ui-meta text-muted-foreground">参考答案</dt>
          <dd className="question-answer-value wrap-anywhere">
            {answerOption && <span className="me-2 font-mono">{answerOption.id}</span>}
            <span lang={language}>{renderText(answerOption?.content ?? question.answer)}</span>
          </dd>
        </div>
        <div>
          <dt className="text-ui-meta text-muted-foreground">解析</dt>
          <dd className="question-explanation wrap-anywhere">{renderText(question.explanation)}</dd>
        </div>
        <div className="text-ui-meta text-muted-foreground">
          <dt>{provenance}</dt>
          <dd className="flex flex-wrap gap-x-2 gap-y-0.5">
            <span>{question.source}</span>
            <span className="wrap-anywhere font-mono">{question.id} · {question.version}</span>
          </dd>
        </div>
      </dl>
    </section>
  );
}

export function QuestionRelatedPracticeDialog({ question, mode, onClose, returnFocus, basket, onToggleBasket }: {
  question: BankQuestion;
  mode: RelatedPracticeMode | null;
  onClose: () => void;
  returnFocus: RefObject<HTMLElement | null>;
  basket: readonly BankQuestion[];
  onToggleBasket: (question: BankQuestion) => void;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const [shownMode, setShownMode] = useState(mode);
  // Keep the selected comparison visible during the public Dialog's exit animation.
  if (mode && mode !== shownMode) setShownMode(mode);
  if (!shownMode) return null;

  const { title, description } = modeLabels[shownMode];
  const practice = relatedPracticeQuestion(question, shownMode);
  const candidate = practice?.question;
  const inBasket = candidate ? basket.some((item) => item.id === candidate.id && item.version === candidate.version) : false;

  return (
    <Dialog open={mode !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogPopup data-visual-scope="component" data-question-related-practice={shownMode}
        className="sm:max-w-4xl" closeProps={{ "aria-label": "关闭题目对照", ref: closeButton }}
        initialFocus={closeButton} finalFocus={returnFocus}>
        <DialogHeader className="shrink-0 pe-14">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogPanel className="@container min-w-0">
          {practice ? (
            <>
              <p className="mb-4 border-b border-border pb-3 text-ui-meta text-muted-foreground">
                <span className="me-2 font-medium text-foreground">教学用法</span>{practice.teachingUse}
              </p>
              <div className="grid min-w-0 gap-4 @min-[40rem]:grid-cols-2">
                <ComparisonQuestion question={question} heading="原题" provenance="原题来源" />
                <div data-related-question-id={practice.question.id}
                  className="min-w-0 border-t border-border pt-4 @min-[40rem]:border-t-0 @min-[40rem]:border-s @min-[40rem]:ps-4 @min-[40rem]:pt-0">
                  <ComparisonQuestion question={practice.question} heading={title}
                    provenance={practice.fromWorkbench ? "变式来源 · 工作台本地题库样例" : "练习来源"} />
                </div>
              </div>
            </>
          ) : (
            <p className="text-read-body text-muted-foreground">当前原题版本没有配套的{title}样例。</p>
          )}
        </DialogPanel>
        <DialogFooter className="shrink-0">
          <DialogClose render={<Button variant="outline" />}>关闭</DialogClose>
          {candidate && (
            <Button variant={inBasket ? "secondary" : "default"} onClick={() => onToggleBasket(candidate)}>
              {!inBasket && <Plus aria-hidden="true" />}
              {inBasket ? "移出试题篮" : "加入试题篮"}
            </Button>
          )}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
