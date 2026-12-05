import { Button, Field, FieldDescription, FieldError, FieldLabel, Textarea } from "@ole/ui";
import { useRef, useState, type FormEvent } from "react";

const reviewNote = [
  "第 6 题：先读图找截距，再用另一点检验解析式。",
  "第 8 题：留两分钟订正，圈出出错的步骤。",
].join("\n");

function ReviewNoteEditor({ startInvalid }: { startInvalid: boolean }) {
  const initialNote = startInvalid ? "" : reviewNote;
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [note, setNote] = useState(initialNote);
  const [attempted, setAttempted] = useState(startInvalid);
  const [savedNote, setSavedNote] = useState<string>();
  const invalid = attempted && !note.trim();
  const dirty = note !== (savedNote ?? initialNote);
  const status = dirty ? "有未保存更改" : savedNote && "草稿已保存";

  function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextNote = note.trim();
    if (!nextNote) {
      setAttempted(true);
      textarea.current?.focus();
      return;
    }

    setNote(nextNote);
    setSavedNote(nextNote);
    setAttempted(false);
  }

  return (
    <form className="grid gap-3" noValidate onSubmit={saveNote}>
      <Field name="reviewNote" invalid={invalid} className="gap-1.5">
        <FieldLabel>讲评备注</FieldLabel>
        <Textarea
          ref={textarea}
          className="min-h-32"
          required
          placeholder="记录需要讲解的题目和订正安排"
          value={note}
          onChange={(event) => setNote(event.currentTarget.value)}
        />
        {invalid ? (
          <FieldError match role="alert" className="text-error-foreground">请输入讲评备注。</FieldError>
        ) : (
          <FieldDescription>供下节课讲评时查看。</FieldDescription>
        )}
      </Field>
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
  return (
    <section aria-label="讲评备注示例" className="mx-auto w-full min-w-0 max-w-sm"
      data-stage-specimen="" data-visual-scope="component">
      {state === "readonly" ? (
        <Field readOnly className="gap-1.5">
          <FieldLabel>讲评备注</FieldLabel>
          <Textarea className="min-h-32" value={reviewNote} readOnly />
          <FieldDescription>本次讲评已归档，可选中并复制备注。</FieldDescription>
        </Field>
      ) : (
        <ReviewNoteEditor key={state} startInvalid={state === "invalid"} />
      )}
    </section>
  );
}
