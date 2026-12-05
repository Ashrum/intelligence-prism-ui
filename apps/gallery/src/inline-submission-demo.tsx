import { Button, Field, FieldDescription, FieldError, FieldLabel, Input, type ProcessAction } from "@ole/ui";
import { useId, useLayoutEffect, useRef, useState, type ComponentProps, type Ref } from "react";
import { ShowcaseFrame } from "./showcase-frame";
import "./forms-paper-pilots.css";

export const assignmentDraftExample = { title: "一次函数复习" };

export function useTitleSubmission<Draft extends { title: string }>(initialDraft: Draft) {
  const [draft, setDraft] = useState(initialDraft);
  const [pendingAction, setPendingAction] = useState<ProcessAction>();
  const [receipt, setReceipt] = useState<{ action: ProcessAction; draft: Draft; count: number }>();
  const [invalidAttempts, setInvalidAttempts] = useState(0);
  const live = useRef(initialDraft);
  const saved = useRef(initialDraft);
  const titleInput = useRef<HTMLInputElement>(null);
  const request = useRef<{ timer: number } | null>(null);

  function focusTitle() {
    titleInput.current?.focus({ preventScroll: true });
    titleInput.current?.closest("[data-form-name]")?.scrollIntoView({ block: "nearest" });
  }

  useLayoutEffect(() => {
    if (invalidAttempts) focusTitle();
  }, [invalidAttempts]);

  function cancelRequest() {
    if (request.current) window.clearTimeout(request.current.timer);
    request.current = null;
  }

  useLayoutEffect(() => cancelRequest, []);

  function updateDraft(next: Draft) {
    if (next.title !== live.current.title) setInvalidAttempts(0);
    live.current = next;
    setDraft(next);
  }

  function accept(action: ProcessAction, snapshot: Draft) {
    saved.current = snapshot;
    setReceipt((previous) => ({ action, draft: snapshot, count: (previous?.count ?? 0) + 1 }));
    setPendingAction(undefined);
  }

  function submit(action: ProcessAction) {
    if (request.current) return;
    const snapshot = live.current;
    if (!snapshot.title.trim()) {
      setInvalidAttempts((count) => count + 1);
      return;
    }
    const attempt = {
      timer: window.setTimeout(() => {
        if (request.current !== attempt) return;
        request.current = null;
        accept(action, snapshot);
      }, 1000),
    };
    request.current = attempt;
    setPendingAction(action);
  }

  function reset() {
    cancelRequest();
    saved.current = initialDraft;
    updateDraft(initialDraft);
    setInvalidAttempts(0);
    setPendingAction(undefined);
    setReceipt(undefined);
    focusTitle();
  }

  function saveForLeave() {
    if (!live.current.title.trim()) return false;
    cancelRequest();
    accept("save", live.current);
    return true;
  }

  function discard() {
    cancelRequest();
    updateDraft(saved.current);
    setInvalidAttempts(0);
    setPendingAction(undefined);
  }

  return {
    draft, pendingAction, receipt, invalid: invalidAttempts > 0, titleInput,
    live, saved, updateDraft, submit, reset, saveForLeave, discard,
  };
}

export function SubmissionForm({ onSubmit, ...props }: Omit<ComponentProps<"form">, "onSubmit" | "noValidate"> & {
  onSubmit: () => void;
}) {
  return (
    <form {...props} noValidate onSubmit={(event) => {
      event.preventDefault();
      onSubmit();
    }} />
  );
}

export function SubmissionTitleField({ id, label, value, error, description, inputRef, onChange }: {
  id?: string; label: string; value: string; error?: string; description?: string;
  inputRef: Ref<HTMLInputElement>; onChange: (value: string) => void;
}) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return (
    <Field invalid={!!error} data-form-name="">
      <FieldLabel htmlFor={fieldId}>{label}</FieldLabel>
      <Input id={fieldId} name="title" ref={inputRef} required value={value}
        onChange={(event) => onChange(event.target.value)} />
      {description && <FieldDescription>{description}</FieldDescription>}
      {error && <FieldError match role="alert">{error}</FieldError>}
    </Field>
  );
}

export function AssignmentDraftForm({ submission }: {
  submission: ReturnType<typeof useTitleSubmission<typeof assignmentDraftExample>>;
}) {
  const { draft, invalid, pendingAction, receipt, titleInput, updateDraft, submit } = submission;
  const busy = pendingAction !== undefined;
  const status = busy ? "正在保存草稿。"
    : receipt === undefined ? "草稿待保存。"
    : receipt.draft.title.trim() === draft.title.trim() ? "草稿已保存。" : "标题已修改，等待保存。";

  return (
    <SubmissionForm className="grid min-w-0 max-w-md gap-3" onSubmit={() => submit("save")}>
      <SubmissionTitleField label="作业标题" value={draft.title} inputRef={titleInput}
        error={invalid ? "请输入作业标题。" : undefined} onChange={(title) => updateDraft({ title })} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" className="w-32" loading={busy}>
          {busy ? "正在保存" : "保存草稿"}
        </Button>
        <p role="status" aria-atomic="true" className="text-ui-meta text-muted-foreground"
          data-submission-receipts={receipt?.count ?? 0}>{status}</p>
      </div>
    </SubmissionForm>
  );
}

export function InlineSubmissionDemo() {
  const submission = useTitleSubmission(assignmentDraftExample);
  return (
    <ShowcaseFrame id="inline-submission" title="保存与提交 · 按钮忙碌" token="Button / Field" onReset={submission.reset}>
      <AssignmentDraftForm submission={submission} />
    </ShowcaseFrame>
  );
}
