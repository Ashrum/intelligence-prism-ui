import { Button, Field, FieldDescription, FieldError, FieldLabel, Textarea } from "@ole/ui";
import { useEffect, useRef, useState, type FormEvent } from "react";

const reviewNote = [
  "第 6 题：先读图找截距，再用另一点检验解析式。",
  "第 8 题：留两分钟订正，圈出出错的步骤。",
].join("\n");

type ReviewDraftKind = "note" | "summary";
const reviewLabels = { note: "讲评备注", summary: "讲评摘要" };
const summaryLimit = 120;
const graphemes = typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
  : undefined;

function countCharacters(value: string) {
  let count = 0;
  for (const _ of graphemes?.segment(value) ?? value) count += 1;
  return count;
}

function ReviewNoteEditor({ kind, startInvalid, initialSavedNote, onSave }: {
  kind: ReviewDraftKind;
  startInvalid: boolean;
  initialSavedNote: string | undefined;
  onSave: (note: string) => void;
}) {
  const summary = kind === "summary";
  const defaultNote = startInvalid || summary ? "" : reviewNote;
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [note, setNote] = useState(initialSavedNote ?? defaultNote);
  const [attempted, setAttempted] = useState(startInvalid);
  const [savedNote, setSavedNote] = useState(initialSavedNote);
  const [composing, setComposing] = useState(false);
  const remaining = summary ? summaryLimit - countCharacters(note) : 0;
  const tooLong = remaining < 0;
  const countMessage = tooLong ? `超出 ${-remaining} 字` : `剩余 ${remaining} 字`;
  const [announcedCount, setAnnouncedCount] = useState(countMessage);
  const invalid = attempted && (tooLong || !note.trim());
  const dirty = note !== (savedNote ?? defaultNote);
  const status = dirty ? "有未保存更改" : savedNote && "草稿已保存";

  useEffect(() => {
    if (!summary || composing) return;
    const timer = window.setTimeout(() => setAnnouncedCount(countMessage), 400);
    return () => window.clearTimeout(timer);
  }, [summary, composing, countMessage]);

  function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextNote = note.trim();
    if (!nextNote || tooLong) {
      setAttempted(true);
      textarea.current?.focus();
      return;
    }

    setNote(nextNote);
    setSavedNote(nextNote);
    setAttempted(false);
    onSave(nextNote);
  }

  return (
    <form className="grid gap-3" noValidate onSubmit={saveNote}>
      <Field name={summary ? "reviewSummary" : "reviewNote"} invalid={invalid} className="gap-1.5">
        <FieldLabel>{reviewLabels[kind]}</FieldLabel>
        <Textarea
          ref={textarea}
          className="min-h-32"
          required
          placeholder={summary ? "概括本次讲评的题目和订正安排" : "记录需要讲解的题目和订正安排"}
          value={note}
          onChange={(event) => setNote(event.currentTarget.value)}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={() => setComposing(false)}
        />
        {invalid && (
          <FieldError match role="alert" className="text-error-foreground">
            {tooLong ? `请将摘要缩减到 ${summaryLimit} 字以内。` : `请输入${reviewLabels[kind]}。`}
          </FieldError>
        )}
        {summary ? (
          <FieldDescription className={tooLong ? "tabular-nums text-error-foreground" : "tabular-nums"}>
            最多 {summaryLimit} 字 · {countMessage}
          </FieldDescription>
        ) : !invalid && (
          <FieldDescription>供下节课讲评时查看。</FieldDescription>
        )}
      </Field>
      {summary && <p role="status" className="sr-only">{announcedCount}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="submit" size="sm">保存草稿</Button>
        <p role="status" className="text-ui-meta text-muted-foreground">
          {status}
        </p>
      </div>
    </form>
  );
}

export default function TextareaSpecimen({ state }: { state: string }) {
  const [saved, setSaved] = useState<Partial<Record<ReviewDraftKind, string>> & { latest: ReviewDraftKind }>({ latest: "note" });
  const startInvalid = state === "invalid";
  const readOnly = state === "readonly";
  const kind = readOnly ? saved.latest : state === "summary" ? "summary" : "note";

  return (
    <section aria-label={`${reviewLabels[kind]}示例`} className="mx-auto w-full min-w-0 max-w-sm"
      data-stage-specimen="" data-visual-scope="component">
      {readOnly ? (
        <Field readOnly className="gap-1.5">
          <FieldLabel>{reviewLabels[kind]}</FieldLabel>
          <Textarea className="min-h-32" value={saved[kind] ?? reviewNote} readOnly />
          <FieldDescription>{kind === "summary" ? "可选中并复制摘要。" : "可选中并复制备注。"}</FieldDescription>
        </Field>
      ) : (
        <ReviewNoteEditor
          key={state}
          kind={kind}
          startInvalid={startInvalid}
          initialSavedNote={startInvalid ? undefined : saved[kind]}
          onSave={(note) => setSaved((previous) => ({ ...previous, [kind]: note, latest: kind }))}
        />
      )}
    </section>
  );
}
