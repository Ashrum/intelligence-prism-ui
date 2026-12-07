import { Avatar, AvatarFallback, AvatarImage, Badge, Button, Kbd } from "@ole/ui";
import {
  Composer, clearAcceptedComposerDraft, type ComposerDraft, type ComposerPart, type ComposerReference,
  type ComposerReferenceKey, type ComposerSubmitIntent,
} from "@ole/ui/ai";
import { X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import portrait01 from "./avatar-specimen-portrait-01.jpg";
import portrait02 from "./avatar-specimen-portrait-02.jpg";

interface Teacher extends ComposerReference {
  role: string;
  photo?: string;
}

const teachers: readonly [Teacher, Teacher, ...Teacher[]] = [
  { id: "li-mingyuan", version: "1", label: "李明远", role: "主备教师", photo: portrait01 },
  { id: "he-yuan", version: "1", label: "何予安", role: "教学设计", photo: portrait02 },
  { id: "zhou-ning", version: "1", label: "周宁", role: "课件整理" },
  { id: "chen-siyuan", version: "1", label: "陈思远", role: "例题编写" },
];

function resolveTeacher({ id, version }: ComposerReferenceKey) {
  return teachers.find((teacher) => teacher.id === id && teacher.version === version) ?? null;
}

function makeDraft(preset: string): ComposerDraft {
  const parts: ComposerPart[] = preset === "empty" ? [{ type: "text", text: "@不存在的教师" }] : [];
  if (preset === "multiple") {
    const [lead, reviewer] = teachers;
    parts.push(
      { type: "reference", id: lead.id, version: lead.version },
      { type: "text", text: " " },
      { type: "reference", id: reviewer.id, version: reviewer.version },
      { type: "text", text: " 请一起复核一次函数的例题。" },
    );
  }
  return {
    schemaVersion: 1,
    address: { scopeKey: "gallery", sessionId: "lesson-team", branchId: "notes", draftId: preset },
    revision: 0,
    parts,
    attachments: [],
  };
}

function selectedTeachers(parts: readonly ComposerPart[]) {
  const selected = new Map<string, Teacher>();
  for (const part of parts) {
    const teacher = part.type === "reference" ? resolveTeacher(part) : null;
    if (teacher) selected.set(teacher.id, teacher);
  }
  return [...selected.values()];
}

function withoutTeacher(parts: readonly ComposerPart[], teacher: Teacher) {
  const next: ComposerPart[] = [];
  for (const part of parts) {
    if (part.type === "reference" && part.id === teacher.id && part.version === teacher.version) continue;
    const last = next.at(-1);
    if (last?.type === "text" && part.type === "text") {
      next[next.length - 1] = { type: "text", text: last.text + part.text };
    } else {
      next.push(part);
    }
  }
  return next;
}

function MentionDraft({ preset }: { preset: string }) {
  const titleId = useId();
  const editor = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState(() => makeDraft(preset));
  const [receipt, setReceipt] = useState<ComposerSubmitIntent>();
  const selected = selectedTeachers(draft.parts);
  const recipients = receipt ? selectedTeachers(receipt.parts) : [];
  const mentionSources = useCallback((query: string) => {
    const used = new Set(selectedTeachers(draft.parts).map((teacher) => teacher.id));
    return teachers.filter((teacher) => !used.has(teacher.id) &&
      [teacher.label, teacher.role].some((value) => value.includes(query)));
  }, [draft.parts]);

  useEffect(() => {
    const input = editor.current;
    if (preset !== "empty" || !(input?.lastChild instanceof Text)) return;
    input.focus({ preventScroll: true });
    input.ownerDocument.getSelection()?.collapse(input.lastChild, input.lastChild.length);
  }, [preset]);

  function submit(intent: ComposerSubmitIntent) {
    setReceipt(intent);
    setDraft((current) => clearAcceptedComposerDraft(current, intent.identity, {
      identity: intent.identity,
      status: "accepted",
    }));
  }

  return (
    <section aria-labelledby={titleId} data-stage-specimen="" data-tag-mentions-specimen={preset}
      className="mx-auto grid w-full min-w-0 max-w-xl gap-4 rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground shadow-(--ole-shadow-tooltip) sm:p-5">
      <header className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border pb-3">
        <h3 id={titleId} className="text-ui-action font-semibold">备课协作便笺</h3>
        <span className="text-ui-meta text-muted-foreground">八年级数学 · 一次函数</span>
      </header>

      <div className="grid min-w-0 gap-2">
        <p className="text-ui-meta leading-relaxed text-muted-foreground">
          输入 <Kbd>@</Kbd> 搜索教师。按住 <Kbd>Shift</Kbd> 后点击候选或按 <Kbd>Enter</Kbd> 可连续添加。
        </p>
        <Composer
          draft={draft}
          inputRef={editor}
          onPartsChange={(parts) => setDraft((current) => ({ ...current, revision: current.revision + 1, parts }))}
          resolveReference={resolveTeacher}
          mentionSources={mentionSources}
          keepMentionsOpenOnShift
          portalReady
          onSubmit={submit}
          labels={{
            input: "协作便笺正文",
            placeholder: "请输入便笺，使用 @ 提及协作教师",
            suggestions: "协作教师",
            mentionLoading: "正在搜索协作教师",
            mentionEmpty: "未找到匹配教师，请修改关键词",
            suggestionCount: (count) => `${count} 位教师。方向键选择，Shift 加 Enter 可连续添加。`,
            send: "发送便笺",
          }}
        />
        {selected.length > 0 && (
          <ul aria-label="已提及的教师" role="list" className="flex min-w-0 flex-wrap gap-1.5">
            {selected.map((teacher) => (
              <li key={teacher.id}>
                <Badge variant="secondary" title={teacher.role}
                  className="h-auto min-h-7 gap-1.5 rounded-full border border-border/80 bg-secondary/80 ps-1 pe-1 py-0.5 text-ui-meta">
                  <Avatar className="size-5" aria-hidden="true">
                    {teacher.photo && <AvatarImage src={teacher.photo} alt="" />}
                    <AvatarFallback className="text-xs">{teacher.label[0]}</AvatarFallback>
                  </Avatar>
                  <span className="font-medium text-foreground">{teacher.label}</span>
                  <Button size="icon-xs" variant="ghost" aria-label={`移除 ${teacher.label}`}
                    className="size-5 rounded-full text-muted-foreground hover:text-foreground pointer-coarse:size-11"
                    onClick={() => {
                      setDraft((current) => ({
                        ...current, revision: current.revision + 1, parts: withoutTeacher(current.parts, teacher),
                      }));
                      editor.current?.focus({ preventScroll: true });
                    }}>
                    <X aria-hidden="true" className="size-3" />
                  </Button>
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div role="status" aria-atomic="true">
        {receipt && (
          <div className="grid min-w-0 gap-1.5 rounded-md bg-muted px-3 py-2.5" data-tag-mentions-receipt="">
            <p className="text-ui-action font-medium">便笺已提交 · 本地演示回执</p>
            <p className="wrap-anywhere whitespace-pre-wrap text-ui-body">
              {receipt.parts.map((part) => part.type === "text" ? part.text : `@${resolveTeacher(part)?.label ?? ""}`).join("")}
            </p>
            {recipients.length > 0 && <p className="text-ui-meta text-muted-foreground">
              接收教师 {recipients.map((teacher) => teacher.label).join("、")}
            </p>}
          </div>
        )}
      </div>
    </section>
  );
}

export default function TagMentionsSpecimen({ state }: { state: string }) {
  const preset = state === "multiple" || state === "empty" ? state : "compose";
  return <MentionDraft key={preset} preset={preset} />;
}
