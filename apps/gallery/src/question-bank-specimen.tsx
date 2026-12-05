import { useId, useState, type ReactNode } from "react";
import {
  Button, Card, Collapsible, CollapsiblePanel, CollapsibleTrigger, Menu, MenuItem, MenuPopup, MenuTrigger,
  Tabs, TabsList, TabsPanel, TabsTab, Toolbar, ToolbarButton, ToolbarGroup,
} from "@ole/ui";
import { Check, ChevronDown, MoreHorizontal, Plus, Star } from "lucide-react";
import { GallerySelect } from "./gallery-select";
import { bankQuestions, questionSubjects, type BankQuestion } from "./question-bank-examples";
import { renderBankMathText } from "./question-bank-text";
import "./question-bank-specimen.css";

function QuestionBankDetails({ question, tab, onTabChange, renderText }: {
  question: BankQuestion;
  tab: string;
  onTabChange: (tab: string) => void;
  renderText: (text: string) => ReactNode;
}) {
  return (
    <Tabs value={tab} onValueChange={onTabChange} className="min-w-0 gap-4">
      <TabsList aria-label={`${question.title}详情分类`} variant="underline" size="sm"
        className="w-full min-w-0 justify-start gap-1 p-0 sm:gap-3">
        <TabsTab value="answer" className="question-bank-specimen__tab">答案与解析</TabsTab>
        <TabsTab value="teaching" className="question-bank-specimen__tab">教学定位</TabsTab>
        <TabsTab value="archive" className="question-bank-specimen__tab">题目档案</TabsTab>
      </TabsList>
      <TabsPanel value="answer" className="min-w-0">
        <dl className="question-bank-specimen__solution grid min-w-0 gap-4">
          <div className="question-bank-specimen__answer grid min-w-0 gap-x-4 gap-y-1 rounded-lg bg-success px-3.5 py-2.5 text-success-foreground">
            <dt className="text-ui-meta font-medium text-success-foreground">参考答案</dt>
            <dd className="whitespace-pre-wrap wrap-anywhere text-read-body font-semibold">{renderText(question.answer)}</dd>
          </div>
          <div className="grid min-w-0 gap-0.5 px-0.5">
            <dt className="text-ui-meta text-muted-foreground">解析</dt>
            <dd className="whitespace-pre-wrap wrap-anywhere text-read-body">{renderText(question.explanation)}</dd>
          </div>
        </dl>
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
          <span className="text-success-text">可用</span>
        </div>
        <dl className="question-bank-specimen__facts">
          <div><dt>题型与结构</dt><dd>{question.kind}{question.options && `，${question.options.length} 个选项`}</dd></div>
          <div><dt>来源</dt><dd>{question.source}</dd></div>
          <div><dt>题目名称</dt><dd>{question.title}</dd></div>
        </dl>
      </TabsPanel>
    </Tabs>
  );
}

function BankQuestionCard({ question, index, open, favorite, inBasket, onOpenChange, onFavorite, onBasket }: {
  question: BankQuestion;
  index: number;
  open: boolean;
  favorite: boolean;
  inBasket: boolean;
  onOpenChange: (open: boolean) => void;
  onFavorite: () => void;
  onBasket: () => void;
}) {
  const headingId = useId();
  const [tab, setTab] = useState("answer");
  const accessibleTitle = `第 ${index + 1} 题 · ${question.title}`;
  const bodyLanguage = question.subject === "英语" ? "en" : undefined;
  const renderText = question.subject === "数学" ? renderBankMathText : String;

  return (
    <Collapsible open={open} onOpenChange={onOpenChange} className="min-w-0">
      <Card render={<article />} aria-labelledby={headingId} data-question-id={question.id}
        className="question-bank-specimen__card min-w-0 border-border">
        <header className="question-bank-specimen__header min-w-0 text-ui-meta text-muted-foreground">
          <h3 id={headingId} className="sr-only">{accessibleTitle}</h3>
          <div className="flex min-w-0 items-center gap-2.5">
            <span aria-hidden="true" className="question-bank-specimen__index rounded-md bg-primary font-mono font-medium text-primary-foreground tabular-nums">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="font-semibold whitespace-nowrap text-primary">{question.kind}</span>
          </div>
          <div className="question-bank-specimen__metadata flex shrink-0 items-center gap-2.5 whitespace-nowrap sm:gap-4">
            <span>{question.difficulty}</span>
            <span><span className="font-mono font-semibold text-foreground tabular-nums">{question.points}</span> 分</span>
          </div>
          <span className="question-bank-specimen__topic min-w-0 wrap-anywhere">{question.knowledge}</span>
        </header>
        <div className="question-bank-specimen__copy min-w-0 text-read-body text-foreground">
          <p lang={bodyLanguage} className="question-bank-specimen__stem whitespace-pre-wrap wrap-anywhere text-ui-title">{renderText(question.stem)}</p>
          {question.options && (
            <ol aria-label="题目选项（只读）" className="question-bank-specimen__options mt-4 grid list-none gap-x-7 gap-y-2">
              {question.options.map(({ id, content }) => (
                <li key={id} className="flex min-w-0 items-start gap-3">
                  <span className="question-bank-specimen__option-key shrink-0 rounded-md bg-muted font-mono text-ui-meta font-medium text-muted-foreground">{id}</span>
                  <span lang={bodyLanguage} className="min-w-0 whitespace-pre-wrap wrap-anywhere">{content}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
        <Toolbar aria-label={`${accessibleTitle}操作`} className="question-bank-specimen__actions mt-4 flex-wrap items-center gap-y-2 rounded-none border-0 bg-transparent p-0">
          <ToolbarGroup>
            <CollapsibleTrigger render={<ToolbarButton render={<Button variant="ghost" size="sm" />} />}
              aria-label={`${accessibleTitle}详情`}>
              <ChevronDown aria-hidden="true" className={open ? "rotate-180" : undefined} />详情
            </CollapsibleTrigger>
          </ToolbarGroup>
          <ToolbarGroup className="ms-auto min-w-0 flex-wrap justify-end">
            {favorite && <span className="inline-flex items-center gap-1 pe-1.5 text-ui-meta text-muted-foreground">
              <Star aria-hidden="true" className="size-3 fill-current text-primary" />已收藏
            </span>}
            <Menu>
              <MenuTrigger render={<ToolbarButton render={<Button variant="ghost" size="icon-sm" />} />}
                aria-label={`${accessibleTitle}更多操作`}>
                <MoreHorizontal aria-hidden="true" />
              </MenuTrigger>
              <MenuPopup align="end">
                <MenuItem onClick={onFavorite}>
                  <Star aria-hidden="true" className={favorite ? "fill-current" : undefined} />{favorite ? "取消收藏" : "收藏"}
                </MenuItem>
              </MenuPopup>
            </Menu>
            <ToolbarButton render={<Button variant={inBasket ? "secondary" : "outline"} size="sm" className="min-w-27" />}
              aria-label={`${inBasket ? "移出试题篮" : "加入试题篮"}：${accessibleTitle}`} aria-pressed={inBasket} onClick={onBasket}>
              {inBasket ? <><Check aria-hidden="true" />已加入</> : <><Plus aria-hidden="true" />加入试题篮</>}
            </ToolbarButton>
          </ToolbarGroup>
        </Toolbar>
        <CollapsiblePanel className="motion-reduce:transition-none">
          <div className="question-bank-specimen__details mt-3 min-w-0 rounded-xl bg-background px-3 pb-3 pt-1 sm:px-4 sm:pb-4">
            <QuestionBankDetails question={question} tab={tab} onTabChange={setTab} renderText={renderText} />
          </div>
        </CollapsiblePanel>
      </Card>
    </Collapsible>
  );
}

function toggleQuestion(ids: readonly string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
}

export default function QuestionBankSpecimen() {
  const [subject, setSubject] = useState("数学");
  const [openQuestion, setOpenQuestion] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [basket, setBasket] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const questions = bankQuestions.filter((question) => question.subject === subject);

  return (
    <section aria-label="题库题卡示例" data-stage-specimen="" data-question-bank-specimen="" data-visual-scope="component"
      className="question-bank-specimen mx-auto grid w-full min-w-0 max-w-3xl gap-4">
      <div className="flex min-w-0 items-center justify-between gap-3 px-1">
        <GallerySelect label="学科" showLabel size="sm" options={questionSubjects} value={subject} onValueChange={(value) => {
          setSubject(value);
          setOpenQuestion(null);
          setNotice("");
        }} />
        <p role="status" className="shrink-0 text-ui-meta text-muted-foreground">共 <span className="font-mono tabular-nums">{questions.length}</span> 题</p>
      </div>
      <section aria-label="题库结果" className="grid min-w-0 gap-3.5">
        {questions.map((question, index) => {
          const favorite = favorites.includes(question.id);
          const inBasket = basket.includes(question.id);

          return <BankQuestionCard key={question.id} question={question} index={index} open={openQuestion === question.id}
            favorite={favorite} inBasket={inBasket}
            onOpenChange={(open) => setOpenQuestion((current) => open ? question.id : current === question.id ? null : current)}
            onFavorite={() => {
              setFavorites((previous) => toggleQuestion(previous, question.id));
              setNotice(`第 ${index + 1} 题${favorite ? "已取消收藏" : "已收藏"}`);
            }}
            onBasket={() => {
              setBasket((previous) => toggleQuestion(previous, question.id));
              setNotice(`第 ${index + 1} 题${inBasket ? "已移出试题篮" : "已加入试题篮"}`);
            }} />;
        })}
      </section>
      <p role="status" className="sr-only">{notice}</p>
    </section>
  );
}
