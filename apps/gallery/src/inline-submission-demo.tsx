import { Button, Field, FieldLabel, Input } from "@ole/ui";
import { useEffect, useId, useState } from "react";

export function InlineSubmissionDemo() {
  const titleId = useId();
  const [title, setTitle] = useState("一次函数复习");
  const [pending, setPending] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const draftTitle = title.trim();
  const busy = pending !== null;

  useEffect(() => {
    if (pending === null) return;
    const receipt = window.setTimeout(() => {
      setSaved(pending);
      setPending(null);
    }, 1_000);
    return () => window.clearTimeout(receipt);
  }, [pending]);

  const status = busy ? "正在保存草稿。"
    : saved === null ? "草稿待保存。"
      : saved === draftTitle ? "草稿已保存。" : "标题已修改，等待保存。";

  return (
    <form className="grid min-w-0 max-w-md gap-3" onSubmit={(event) => {
      event.preventDefault();
      if (draftTitle) setPending((current) => current ?? draftTitle);
    }}>
      <Field>
        <FieldLabel htmlFor={titleId}>作业标题</FieldLabel>
        <Input id={titleId} value={title} required onChange={(event) => setTitle(event.target.value)} />
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" className="w-32" disabled={!busy && !draftTitle} loading={busy}>
          {busy ? "正在保存" : "保存草稿"}
        </Button>
        <p role="status" aria-atomic="true" className="text-ui-meta text-muted-foreground">{status}</p>
      </div>
    </form>
  );
}
