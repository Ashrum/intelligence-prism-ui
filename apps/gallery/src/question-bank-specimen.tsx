import { useId, useRef, useState, type ReactNode } from "react";
import {
  Button, Card,
  Tabs, TabsList, TabsPanel, TabsTab, Toolbar, ToolbarButton, ToolbarGroup,
} from "@ole/ui";
import { Check, CircleCheck, ChevronDown, GitBranch, MessageSquare, Plus, Repeat2, Star } from "lucide-react";
import { GallerySelect } from "./gallery-select";
import { bankQuestions, bankReadingParts, hasCompactNumericOptions, questionSubjects, type BankQuestion } from "./question-bank-examples";
import { bankTextRenderer } from "./question-bank-text";
import { QuestionParts } from "./question-parts";
import { QuestionStructureFigure } from "./question-structure-figure";
import { QuestionAnswerFigure } from "./question-answer-figure";
import { QuestionBankBasket, sameQuestionVersion } from "./question-bank-basket";
import { QuestionFeedbackDialog, questionFeedbackCount, type QuestionFeedbackRecord } from "./question-feedback";
import { QuestionRelatedPracticePanel } from "./question-related-practice";
import "./question-bank-specimen.css";

type Panel = "details" | "derived" | "variant";
type TeacherAction = "report" | "history";
type OpenAction = (action: TeacherAction, trigger: HTMLButtonElement) => void;

function QuestionBankDetails({ question, answerOption, tab, onTabChange, renderText, feedbackCount, onAction }: {
  question: BankQuestion;
  answerOption?: NonNullable<BankQuestion["options"]>[number];
  tab: string;
  onTabChange: (tab: string) => void;
  renderText: (text: string) => ReactNode;
  feedbackCount: number;
  onAction: OpenAction;
}) {
  return (
    <Tabs value={tab} onValueChange={onTabChange} className="min-w-0 gap-4">
      <TabsList activateOnFocus aria-label={`${question.title}详情分类`} variant="underline" size="sm"
        className="question-bank-specimen__tabs w-full min-w-0 justify-start gap-1 p-0 sm:gap-3">
        <TabsTab value="answer" className="question-bank-specimen__tab">答案与解析</TabsTab>
        <TabsTab value="teaching" className="question-bank-specimen__tab">教学定位</TabsTab>
        <TabsTab value="archive" className="question-bank-specimen__tab">题目档案</TabsTab>
      </TabsList>
      <TabsPanel value="answer" className="min-w-0">
        <div className="question-solution-layout" data-with-figure={question.answerFigure ? true : undefined}>
          {question.parts ? <QuestionParts parts={question.parts} display="solution" format={renderText} /> :
          <dl className="question-bank-specimen__solution grid min-w-0 content-start gap-3">
            <div className="question-bank-specimen__answer-line flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
              <dt className="inline-flex items-center gap-1.5 text-ui-meta font-medium"><CircleCheck aria-hidden="true" className="size-3.5" />参考答案</dt>
              <dd className="question-answer-value min-w-0 whitespace-pre-wrap wrap-anywhere">
                {answerOption ? (
                  <span className="flex min-w-0 items-baseline gap-1.5">
                    <span className="shrink-0 font-mono">{answerOption.id}</span><span aria-hidden="true" className="text-muted-foreground">·</span>
                    <span className="min-w-0" lang={question.subject === "英语" ? "en" : undefined}>{renderText(answerOption.content)}</span>
                  </span>
                ) : renderText(question.answer)}
              </dd>
            </div>
            <div className="grid min-w-0 gap-0.5 px-0.5">
              <dt className="text-ui-meta text-muted-foreground">解析</dt>
              <dd className="question-explanation whitespace-pre-wrap wrap-anywhere">{renderText(question.explanation)}</dd>
            </div>
          </dl>}
          {question.answerFigure && <QuestionAnswerFigure figure={question.answerFigure} />}
        </div>
      </TabsPanel>
      <TabsPanel value="teaching" className="min-w-0">
        <dl className="question-bank-specimen__facts">
          <div><dt>核心知识点</dt><dd>{question.knowledge}</dd></div>
          <div><dt>教材与章节</dt><dd>{question.chapter}</dd></div>
        </dl>
      </TabsPanel>
      <TabsPanel value="archive" className="min-w-0">
        <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-ui-meta">
          <span className="wrap-anywhere font-mono tabular-nums">{question.id}</span>
          <span className="font-mono text-muted-foreground">{question.version}</span>
          <span className="text-muted-foreground">可用</span>
        </div>
        <dl className="question-bank-specimen__facts">
          <div><dt>题型与结构</dt><dd>{question.kind}{question.parts && `，共 ${question.parts.length} 小问，整题计分`}{question.options && `，${question.options.length} 个选项`}</dd></div>
          <div><dt>来源</dt><dd>{question.source}</dd></div>
          <div><dt>题目名称</dt><dd>{question.title}</dd></div>
          <div><dt>本地反馈</dt><dd><Button size="sm" variant="link" className="h-auto p-0"
            onClick={(event) => onAction("history", event.currentTarget)}>查看反馈记录（{feedbackCount}）</Button></dd></div>
        </dl>
      </TabsPanel>
    </Tabs>
  );
}

function BankQuestionCard({ question, index, open, favorite, inBasket, onOpenChange, onFavorite, onBasket, basket, onToggleBasket, feedbackCount, onAction }: {
  question: BankQuestion;
  index: number;
  open: Panel | null;
  favorite: boolean;
  inBasket: boolean;
  onOpenChange: (open: Panel | null) => void;
  basket: readonly BankQuestion[];
  onToggleBasket: (question: BankQuestion) => void;
  onFavorite: () => void;
  onBasket: () => void;
  feedbackCount: number;
  onAction: OpenAction;
}) {
  const headingId = useId();
  const slotId = useId();
  const opener = useRef<HTMLButtonElement>(null);
  function toggle(panel: Panel, trigger: HTMLButtonElement) {
    opener.current = trigger;
    onOpenChange(open === panel ? null : panel);
  }
  function closePanel() {
    onOpenChange(null);
    opener.current?.focus({ preventScroll: true });
  }
  const [tab, setTab] = useState("answer");
  const accessibleTitle = `第 ${index + 1} 题 · ${question.title}`;
  const bodyLanguage = question.subject === "英语" ? "en" : undefined;
  const renderText = bankTextRenderer(question.subject);
  const { prompt, passage } = bankReadingParts(question);
  const answerId = question.answer.trim().normalize("NFKC").toUpperCase();
  const answerOption = question.response === "single" ? question.options?.find(({ id }) => id === answerId) : undefined;
  const showAnswer = open === "details" && tab === "answer";
  const compactOptions = hasCompactNumericOptions(question);

  return (
      <Card render={<article />} aria-labelledby={headingId} data-question-id={question.id} data-in-basket={inBasket || undefined}
        className="question-bank-specimen__card min-w-0">
        <header className="question-bank-specimen__header min-w-0 text-ui-meta text-muted-foreground">
          <h3 id={headingId} className="sr-only">{accessibleTitle}</h3>
          <div className="flex min-w-0 items-center gap-2.5">
            <span aria-hidden="true" className="question-bank-specimen__index font-mono font-medium tabular-nums">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="question-bank-specimen__kind font-medium whitespace-nowrap">{question.kind}</span>
            {question.parts && <span className="whitespace-nowrap">{question.parts.length} 小问</span>}
          </div>
          <div className="question-bank-specimen__metadata flex shrink-0 items-center gap-1.5 whitespace-nowrap tabular-nums">
            <span>{question.difficulty}</span><span aria-hidden="true">·</span>
            <span><span className="font-mono tabular-nums">{question.points}</span> 分</span>
          </div>
          <span className="question-bank-specimen__topic min-w-0 wrap-anywhere">{question.knowledge}</span>
        </header>
        <div className="question-bank-specimen__copy question-body min-w-0 text-foreground">
          <p lang={bodyLanguage} className="question-prompt question-bank-specimen__stem whitespace-pre-wrap wrap-anywhere">{renderText(prompt)}</p>
          {passage && <p lang={bodyLanguage} data-question-material=""
            className="question-reading question-bank-specimen__material mt-2 border-s-2 border-border py-0.5 ps-3 whitespace-pre-wrap wrap-anywhere">
            {renderText(passage)}
          </p>}
          {question.diagram && <QuestionStructureFigure diagram={question.diagram} />}
          {question.parts && <div className="mt-2"><QuestionParts parts={question.parts} display="stem" format={renderText} /></div>}
          {question.options && (
            <ol aria-label="题目选项（只读）" data-compact={compactOptions || undefined}
              className="question-bank-specimen__options mt-2.5 grid list-none gap-x-5 gap-y-1.5">
              {question.options.map(({ id, content }) => {
                const correct = showAnswer && answerOption?.id === id;

                return <li key={id} data-correct-option={correct || undefined} className="question-bank-specimen__option min-w-0 rounded-md">
                  <span className="question-bank-specimen__option-key rounded-sm font-mono text-ui-meta font-medium text-muted-foreground">{id}</span>
                  <span lang={bodyLanguage} className="min-w-0 whitespace-pre-wrap wrap-anywhere">{renderText(content)}</span>
                  {correct && <><Check aria-hidden="true" className="size-3.5 self-center" /><span className="sr-only">正确答案</span></>}
                </li>;
              })}
            </ol>
          )}
        </div>
        <Toolbar variant="subtle" aria-label={`${accessibleTitle}操作`} className="question-bank-specimen__actions flex-wrap items-center rounded-none border-0 bg-transparent p-0">
          <ToolbarGroup className="question-bank-specimen__action-group">
            <ToolbarButton render={<Button variant="ghost" size="sm" />} aria-label={`${accessibleTitle}详情`}
              aria-controls={slotId} aria-expanded={open === "details"} onClick={(e) => toggle("details", e.currentTarget)}>
              <ChevronDown aria-hidden="true" className={open === "details" ? "rotate-180" : undefined} />{open === "details" ? "收起详情" : "查看详情"}
            </ToolbarButton>
            <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-border" />
            {(["derived", "variant"] as const).map((panel) => {
              const label = panel === "derived" ? "衍生题" : "变式题";
              const Icon = panel === "derived" ? GitBranch : Repeat2;
              return <ToolbarButton key={panel} render={<Button variant="ghost" size="sm" />}
                aria-label={`${label}：${accessibleTitle}`} aria-controls={slotId} aria-expanded={open === panel}
                onClick={(e) => toggle(panel, e.currentTarget)}><Icon aria-hidden="true" />{label}</ToolbarButton>;
            })}
          </ToolbarGroup>
          <ToolbarGroup className="question-bank-specimen__action-group question-bank-specimen__save-group">
            <ToolbarButton render={<Button variant="ghost" size="sm" />} className="question-bank-specimen__favorite" aria-pressed={favorite}
              aria-label={`${favorite ? "取消收藏" : "收藏"}：${accessibleTitle}`} onClick={onFavorite}>
              <Star aria-hidden="true" className={favorite ? "fill-current" : undefined} />{favorite ? "已收藏" : "收藏"}
            </ToolbarButton>
            <ToolbarButton render={<Button variant="ghost" size="sm" />} aria-label={`反馈：${accessibleTitle}`}
              aria-haspopup="dialog" onClick={(event) => onAction("report", event.currentTarget)}>
              <MessageSquare aria-hidden="true" />{feedbackCount ? "已反馈" : "反馈"}
            </ToolbarButton>
            <ToolbarButton render={<Button variant="outline" size="sm" />}
              className="question-bank-specimen__basket-action" aria-label={`${inBasket ? "移出试题篮" : "加入试题篮"}：${accessibleTitle}`} aria-pressed={inBasket} onClick={onBasket}>
              {inBasket ? <><Check aria-hidden="true" />已加入</> : <><Plus aria-hidden="true" />加入试题篮</>}
            </ToolbarButton>
          </ToolbarGroup>
        </Toolbar>
        <div id={slotId} hidden={!open}>
          {open === "details" && <div className="question-bank-specimen__details question-bank-specimen__inset min-w-0">
            <QuestionBankDetails question={question} answerOption={answerOption} tab={tab} onTabChange={setTab}
              renderText={renderText} feedbackCount={feedbackCount} onAction={onAction} />
          </div>}
          <QuestionRelatedPracticePanel question={question} mode={open === "details" ? null : open}
            onClose={closePanel} basket={basket} onToggleBasket={onToggleBasket} />
        </div>
      </Card>
  );
}

function toggleQuestion(ids: readonly string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
}

export default function QuestionBankSpecimen() {
  const [subject, setSubject] = useState("数学");
  const [expanded, setExpanded] = useState<{ id: string; panel: Panel } | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [basket, setBasket] = useState<BankQuestion[]>([]);
  const [records, setRecords] = useState<QuestionFeedbackRecord[]>([]);
  const [target, setTarget] = useState<BankQuestion>(bankQuestions[0]!);
  const [action, setAction] = useState<TeacherAction | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [notice, setNotice] = useState("");
  const questions = bankQuestions.filter((question) => question.subject === subject);

  function toggleBasket(question: BankQuestion) {
    const matches = (item: BankQuestion) => sameQuestionVersion(item, question);
    const removing = basket.some(matches);
    setBasket((previous) => previous.some(matches) ? previous.filter((item) => !matches(item)) : [...previous, question]);
    setNotice(`${question.title}${removing ? "已移出试题篮" : "已加入试题篮"}`);
  }

  return (
    <section aria-label="题库题卡示例" data-stage-specimen="" data-question-bank-specimen="" data-visual-scope="component"
      className="question-bank-specimen mx-auto grid w-full min-w-0 gap-3.5">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 px-1">
        <GallerySelect label="学科" showLabel size="sm" options={questionSubjects} value={subject} onValueChange={(value) => {
          setSubject(value);
          setExpanded(null);
          setNotice("");
        }} />
        <p role="status" className="shrink-0 text-ui-meta text-muted-foreground">共 <span className="font-mono tabular-nums">{questions.length}</span> 题</p>
        <div className="ms-auto"><QuestionBankBasket items={basket} onRemove={toggleBasket} /></div>
      </div>
      <section aria-label="题库结果" className="grid min-w-0 gap-3.5">
        {questions.map((question, index) => {
          const key = `${question.id}@${question.version}`;
          const favorite = favorites.includes(key);
          const inBasket = basket.some((item) => sameQuestionVersion(item, question));

          return <BankQuestionCard key={question.id} question={question} index={index} open={expanded?.id === question.id ? expanded.panel : null}
            favorite={favorite} inBasket={inBasket}
            feedbackCount={questionFeedbackCount(records, question)}
            onAction={(next, button) => {
              trigger.current = button;
              setTarget(question);
              setAction(next);
            }}
            onOpenChange={(panel) => setExpanded(panel ? { id: question.id, panel } : null)}
            basket={basket} onToggleBasket={toggleBasket}
            onFavorite={() => {
              setFavorites((previous) => toggleQuestion(previous, key));
              setNotice(`第 ${index + 1} 题${favorite ? "已取消收藏" : "已收藏"}`);
            }}
            onBasket={() => toggleBasket(question)} />;
        })}
      </section>
      <QuestionFeedbackDialog question={target} mode={action === "report" || action === "history" ? action : null}
        onClose={() => setAction(null)} returnFocus={trigger} records={records} onSave={(record) => {
          setRecords((previous) => [...previous, record]);
          setNotice("反馈已保存，可在题目档案中查看。");
        }} />
      <p role="status" className={notice.startsWith("反馈已保存") ? "text-ui-meta text-muted-foreground" : "sr-only"}>{notice}</p>
    </section>
  );
}
