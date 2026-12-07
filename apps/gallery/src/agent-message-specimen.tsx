import { Avatar, AvatarFallback, Button, Textarea, TooltipProvider } from "@ole/ui";
import {
  AgentMessage, AiMotionMatrix, ConfidenceBadge, InlineCitation, LocalAttachmentPreview, Message, PromptSuggestions,
  type AgentActionView, type AgentMessageAction, type PromptSuggestion,
} from "@ole/ui/ai";
import { Paperclip, Pencil } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { GalleryTooltip } from "./gallery-tooltip";

const question = "根据八年级（2）班的随堂记录，帮我安排一次函数的五分钟讲评。";
const evidence = "记录中有 8 份作答把纵轴截距当作变化率。";
const advice = "先比较两条平行直线，再让学生分别说出起始值和每增加 1 单位的变化量。";
const caution = "随堂记录只覆盖本次提交，讲评前请核对缺交学生的作答。";
const prompts = [
  { id: "example", label: "补一道对比例题" },
  { id: "board", label: "生成讲评板书" },
  { id: "ticket", label: "设计课后检测题" },
] satisfies PromptSuggestion[];
const followUpReplies: Record<string, string> = {
  example: "比较 y = 2x + 1 与 y = 2x + 4。先读出 x = 0 时的值，再比较 x 从 1 变到 2 时两条直线的纵坐标增量。",
  board: "板书分三栏：读起点、算相同横向步长的纵向增量、用一句话解释两者的差别。最后各留一行记录学生的理由。",
  ticket: "两家租车店每小时都收费 12 元，起步费分别为 0 元和 20 元。请画出收费图像，并指出图中哪部分体现了起步费。",
};
const reply = { conversationId: "teaching-review", branchId: "main", messageId: "review-plan" };
const material = { ...reply, messageId: "review-request", fileId: "class-notes", version: "v1" };
const materialName = "八年级 2 班 · 随堂记录.txt";
const materialText = "一次函数随堂练习\n\n8 份作答把纵轴截距当作变化率。\n来源：八年级（2）班，本次已提交的随堂练习。";

function Comparison() {
  return <>
    <section className="grid min-w-0 gap-4">
      <h2 className="text-ui-title">经典消息</h2>
      <Message align="end" author="教师" avatar={<Avatar><AvatarFallback>师</AvatarFallback></Avatar>}>{question}</Message>
      <Message author="教学 Agent" avatar={<Avatar><AvatarFallback>助</AvatarFallback></Avatar>}>{advice}</Message>
    </section>
    <section className="grid min-w-0 gap-4 border-t border-border pt-5">
      <h2 className="text-ui-title">精简对话</h2>
      <AgentMessage align="end" aria-label="教师消息">{question}</AgentMessage>
      <AgentMessage aria-label="Agent 回复">{advice}</AgentMessage>
    </section>
  </>;
}

function MessageTurn({ state }: { state: string }) {
  const [original, setOriginal] = useState(question);
  const [edit, setEdit] = useState<string>();
  const [revision, setRevision] = useState(1);
  const [paragraphs, setParagraphs] = useState(state === "streaming" ? 1 : 3);
  const [copyReceipt, setCopyReceipt] = useState<{ revision: number; result: "copied" | "failed" }>();
  const [followUps, setFollowUps] = useState<PromptSuggestion[]>([]);
  const [file] = useState(() => new File([materialText], materialName, { type: "text/plain" }));
  const editButton = useRef<HTMLButtonElement>(null);
  const editField = useRef<HTMLTextAreaElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const replyHeading = revision === 1 ? "五分钟讲评建议" : "调整后的讲评建议";
  const recommendation = revision === 1 ? advice : "先用一分钟定位错误，再给出一组平行直线。让学生独立标出截距，并用相同的横向增量比较变化率。";
  const streaming = paragraphs < 3;
  const readOnly = state === "actions";
  const editing = edit !== undefined;
  const copy = copyReceipt?.revision === revision ? copyReceipt.result : undefined;

  useEffect(() => {
    if (!streaming) return;
    const timer = window.setTimeout(() => setParagraphs((count) => count + 1), 1800);
    return () => window.clearTimeout(timer);
  }, [paragraphs, streaming]);

  useEffect(() => {
    if (copy !== "copied") return;
    const timer = window.setTimeout(() => setCopyReceipt(undefined), 2200);
    return () => window.clearTimeout(timer);
  }, [copy, copyReceipt]);

  useEffect(() => {
    if (editing) editField.current?.focus();
  }, [editing]);

  function regenerate() {
    setCopyReceipt(undefined);
    setRevision((value) => value + 1);
    setFollowUps([]);
    setParagraphs(1);
  }

  async function handleAction(intent: AgentMessageAction) {
    if (intent.kind === "regenerate-message") {
      heading.current?.focus({ preventScroll: true });
      regenerate();
      return;
    }
    try {
      await navigator.clipboard.writeText([replyHeading, evidence, recommendation, caution].slice(0, paragraphs + 1).join("\n\n"));
      setCopyReceipt({ revision, result: "copied" });
    } catch {
      setCopyReceipt({ revision, result: "failed" });
    }
  }

  const actions: AgentActionView<AgentMessageAction>[] = [
    { intent: { kind: "copy", source: reply }, label: "复制回复", availability: "enabled" },
    {
      intent: { kind: "regenerate-message", source: reply, sourceVersion: String(revision) },
      label: "重新生成",
      ...(readOnly ? { availability: "disabled", reason: "当前为共享会话，你没有重新生成权限。" }
        : streaming ? { availability: "in-progress", busyLabel: "正在生成" } : { availability: "enabled" }),
    },
  ];

  return <>
    <AgentMessage align="end" aria-label="教师消息"
      attachments={<span className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-full border border-border bg-card px-2">
        <Paperclip aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
        <LocalAttachmentPreview identity={material} name={materialName} file={file} />
      </span>}>
      {edit === undefined ? original : <form className="grid gap-2" onSubmit={(event) => {
        event.preventDefault();
        const next = edit.trim();
        if (!next) return;
        setOriginal(next);
        setEdit(undefined);
        editButton.current?.focus();
        if (!readOnly && next !== original) regenerate();
      }}>
        <Textarea ref={editField} aria-label="原消息" rows={3} value={edit} onChange={(event) => setEdit(event.target.value)} />
        <div className="flex flex-wrap justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => { setEdit(undefined); editButton.current?.focus(); }}>取消</Button>
          <Button size="sm" type="submit" disabled={!edit.trim()}>保存</Button>
        </div>
      </form>}
    </AgentMessage>
    <AgentMessage aria-label="Agent 回复" aria-busy={streaming}
      messageActions={<AgentMessage.Actions actions={actions} copied={copy === "copied"} onAction={handleAction}
        domainActions={<GalleryTooltip description="编辑原消息"
          trigger={<Button ref={editButton} size="icon-sm" variant="ghost" aria-label="编辑原消息"
            className="text-muted-foreground focus-visible:ring-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring"
            onClick={() => setEdit(original)} />}>
          <Pencil aria-hidden="true" />
        </GalleryTooltip>} />}>
      <div className="grid min-w-0 gap-3">
        <h2 ref={heading} tabIndex={-1} className="text-ui-title">{replyHeading}</h2>
        <p><ConfidenceBadge level="fact" detail="数值来自附件中的已提交作答汇总。" className="me-2" />
          {evidence} <InlineCitation label="随堂记录 · v1" portalReady
            preview={<><strong>八年级（2）班 · 随堂记录</strong><p>{evidence}</p></>} /></p>
        {paragraphs >= 2 && <p><ConfidenceBadge level="hypothesis"
          detail="这是根据错误类型提出的教学建议，可用随堂追问核验。" className="me-2" />{recommendation}</p>}
        {paragraphs >= 3 && <p><ConfidenceBadge level="warning"
          detail="记录缺少未交学生的数据，不能据此推断全班掌握情况。" className="me-2" />{caution}</p>}
        {streaming && <span className="inline-flex items-center gap-1.5 text-ui-hint text-muted-foreground">
          <AiMotionMatrix state="generating" size="sm" shape="rounded" /><span>正在生成</span>
        </span>}
      </div>
    </AgentMessage>
    <span role="status" className={copy === "failed" ? "text-sm text-muted-foreground" : "sr-only"}>
      {copy === "failed" ? "无法写入剪贴板，可以选中回复正文后手动复制。" : copy === "copied" ? "回复已复制。" : ""}
    </span>
    {!streaming && <PromptSuggestions items={prompts} selectedId={followUps.at(-1)?.id}
      onSelect={(item) => setFollowUps((current) => [...current, item])} />}
    {followUps.map((item, index) => <section key={index} aria-label="追问回合" className="mt-4 grid min-w-0 gap-3">
      <AgentMessage align="end" aria-label="教师消息">{item.label}</AgentMessage>
      <AgentMessage aria-label="Agent 回复">{followUpReplies[item.id]}</AgentMessage>
    </section>)}
  </>;
}

export default function AgentMessageSpecimen({ state }: { state: string }) {
  return <TooltipProvider>
    <div data-stage-specimen="" className="mx-auto grid w-full max-w-[48rem] min-w-0 gap-3 px-3 py-5">
      {state === "variants" ? <Comparison /> : <MessageTurn state={state} />}
    </div>
  </TooltipProvider>;
}
