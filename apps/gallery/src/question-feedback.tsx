import { useRef, useState, type FormEvent, type RefObject } from "react";
import {
  Button, Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPanel, DialogPopup,
  DialogTitle, Field, FieldError, FieldLabel, Select, SelectItem, SelectPopup, SelectTrigger, SelectValue, Textarea,
} from "@ole/ui";
import type { BankQuestion } from "./question-bank-examples";

const feedbackCategories = {
  stem: "题干",
  answer: "答案与解析",
  image: "图片",
  other: "其他",
};

type FeedbackCategory = keyof typeof feedbackCategories;
type FeedbackQuestion = Pick<BankQuestion, "id" | "version" | "title">;

export type QuestionFeedbackRecord = {
  id: string;
  questionId: string;
  questionVersion: string;
  category: FeedbackCategory;
  description: string;
  createdAt: string;
};

type FeedbackDialogProps = {
  question: FeedbackQuestion;
  mode: "report" | "history" | null;
  records: readonly QuestionFeedbackRecord[];
  onClose: () => void;
  onSave: (record: QuestionFeedbackRecord) => void;
  returnFocus: RefObject<HTMLButtonElement | null>;
};

const feedbackTime = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short" });

function feedbackForQuestion(records: readonly QuestionFeedbackRecord[], question: FeedbackQuestion) {
  return records.filter(({ questionId, questionVersion }) => questionId === question.id && questionVersion === question.version);
}

export function questionFeedbackCount(records: readonly QuestionFeedbackRecord[], question: FeedbackQuestion) {
  return feedbackForQuestion(records, question).length;
}

function FeedbackHeader({ title, question }: { title: string; question: FeedbackQuestion }) {
  return (
    <DialogHeader className="shrink-0 pe-14">
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription className="grid min-w-0 gap-1">
        <span className="wrap-anywhere">{question.title}</span>
        <span className="flex flex-wrap gap-x-3 text-ui-meta">
          <span className="wrap-anywhere font-mono">{question.id}</span>
          <span>版本 {question.version}</span>
        </span>
      </DialogDescription>
    </DialogHeader>
  );
}

function ReportDialog({ question, open, onClose, onSave, returnFocus }:
  Pick<FeedbackDialogProps, "question" | "onClose" | "onSave" | "returnFocus"> & { open: boolean }) {
  const [category, setCategory] = useState<FeedbackCategory | null>(null);
  const [description, setDescription] = useState("");
  const [attempted, setAttempted] = useState(false);
  const categoryTrigger = useRef<HTMLButtonElement>(null);
  const descriptionInput = useRef<HTMLTextAreaElement>(null);
  const categoryInvalid = attempted && category === null;
  const descriptionInvalid = attempted && !description.trim();

  function closeReport() {
    setCategory(null);
    setDescription("");
    setAttempted(false);
    onClose();
  }

  function saveFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextDescription = description.trim();
    if (!category || !nextDescription) {
      setAttempted(true);
      (category ? descriptionInput : categoryTrigger).current?.focus();
      return;
    }

    onSave({
      id: crypto.randomUUID(),
      questionId: question.id,
      questionVersion: question.version,
      category,
      description: nextDescription,
      createdAt: new Date().toISOString(),
    });
    closeReport();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) closeReport(); }}>
      <DialogPopup data-visual-scope="component" data-question-feedback="report" initialFocus={categoryTrigger}
        finalFocus={returnFocus} closeProps={{ "aria-label": "关闭题目反馈" }}>
        <FeedbackHeader title="题目反馈" question={question} />
        <form className="contents" noValidate onSubmit={saveFeedback}>
          <DialogPanel className="grid min-w-0 gap-4">
            <Field name="feedbackCategory" invalid={categoryInvalid}>
              <FieldLabel>问题类型</FieldLabel>
              <Select<FeedbackCategory> required items={feedbackCategories} value={category} onValueChange={setCategory}>
                <SelectTrigger ref={categoryTrigger} className="min-w-0">
                  <SelectValue placeholder="请选择问题类型" />
                </SelectTrigger>
                <SelectPopup alignItemWithTrigger={false}>
                  {(Object.keys(feedbackCategories) as FeedbackCategory[]).map((value) => (
                    <SelectItem key={value} value={value}>{feedbackCategories[value]}</SelectItem>
                  ))}
                </SelectPopup>
              </Select>
              {categoryInvalid && <FieldError match role="alert" className="text-error-foreground">请选择问题类型。</FieldError>}
            </Field>
            <Field name="feedbackDescription" invalid={descriptionInvalid}>
              <FieldLabel>反馈说明</FieldLabel>
              <Textarea ref={descriptionInput} required value={description} placeholder="请描述问题出现的位置与具体情况"
                onChange={(event) => setDescription(event.currentTarget.value)} />
              {descriptionInvalid && <FieldError match role="alert" className="text-error-foreground">请填写反馈说明。</FieldError>}
            </Field>
            <p className="text-ui-meta text-muted-foreground">反馈仅保存在本次画廊预览中。</p>
          </DialogPanel>
          <DialogFooter className="shrink-0">
            <DialogClose render={<Button type="button" variant="outline" />}>取消</DialogClose>
            <Button type="submit">保存记录</Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}

export function QuestionFeedbackDialog({ question, mode, records, onClose, onSave, returnFocus }: FeedbackDialogProps) {
  const closeHistory = useRef<HTMLButtonElement>(null);
  const history = feedbackForQuestion(records, question).reverse();

  return (
    <>
      <ReportDialog key={`${question.id}:${question.version}`} question={question} open={mode === "report"}
        onClose={onClose} onSave={onSave} returnFocus={returnFocus} />
      <Dialog open={mode === "history"} onOpenChange={(next) => { if (!next) onClose(); }}>
        <DialogPopup data-visual-scope="component" data-question-feedback="history" initialFocus={closeHistory}
          finalFocus={returnFocus} closeProps={{ "aria-label": "关闭反馈记录" }}>
          <FeedbackHeader title="反馈记录" question={question} />
          <DialogPanel>
            {history.length === 0 ? (
              <p className="text-ui-body text-muted-foreground">此版本暂无本地反馈记录。</p>
            ) : (
              <ul aria-label="本地反馈记录" className="divide-y divide-border">
                {history.map(({ id, category, description, createdAt }) => (
                  <li key={id} className="grid min-w-0 gap-1 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="text-ui-body font-medium">{feedbackCategories[category]}</p>
                      <time dateTime={createdAt} className="text-ui-meta text-muted-foreground tabular-nums">
                        {feedbackTime.format(new Date(createdAt))}
                      </time>
                    </div>
                    <p className="whitespace-pre-wrap wrap-anywhere text-ui-body">{description}</p>
                  </li>
                ))}
              </ul>
            )}
          </DialogPanel>
          <DialogFooter className="shrink-0">
            <DialogClose ref={closeHistory} render={<Button type="button" variant="outline" />}>关闭</DialogClose>
          </DialogFooter>
        </DialogPopup>
      </Dialog>
    </>
  );
}
