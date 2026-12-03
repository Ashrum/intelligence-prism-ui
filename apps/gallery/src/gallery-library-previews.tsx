import {
  Avatar, AvatarFallback, Badge, Button, Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader,
  DialogPopup, DialogTitle, DialogTrigger, Field, FieldLabel, Input, PaperStage, PortalScope, PrismRulerShell,
} from "@ole/ui";
import {
  Attachment, CodeBlock, Composer, Confirmation, Message, clearAcceptedComposerDraft,
  type ComposerDraft, type ConfirmationState,
} from "@ole/ui/ai";
import { Check, ExternalLink, FileText, Sparkles } from "lucide-react";
import { useId, useRef, useState } from "react";

export function TeachingInputPreview() {
  const draftId = useId();
  const [draft, setDraft] = useState<ComposerDraft>(() => ({
    schemaVersion: 1,
    address: { scopeKey: "gallery-library", sessionId: "lesson", draftId, branchId: "preview" },
    revision: 0,
    parts: [{ type: "text", text: "为一次函数复习课设计两道读图题。" }],
    attachments: [],
  }));
  const [sent, setSent] = useState(false);

  return <div className="gallery-library-preview-surface gallery-library-preview-stack gallery-library-teaching-preview">
    <div className="flex items-center gap-2 px-0.5 text-ui-meta text-muted-foreground">
      <Sparkles size={14} aria-hidden="true" />
      <span>教学助手</span>
      {sent && <span role="status" className="ms-auto inline-flex items-center gap-1">
        <Check size={14} aria-hidden="true" /> 已发送
      </span>}
    </div>
    <Composer draft={draft} submitVariant="ai" resolveReference={() => null}
      labels={{ input: "教学消息", placeholder: "给教学助手发消息" }}
      onPartsChange={(parts) => setDraft((current) => ({ ...current, parts, revision: current.revision + 1 }))}
      onSubmit={({ identity }) => {
        setDraft((current) => clearAcceptedComposerDraft(current, identity, { identity, status: "accepted" }));
        setSent(true);
      }} />
  </div>;
}

export function ExternalLinkPreview() {
  const [confirmed, setConfirmed] = useState(false);
  const cancel = useRef<HTMLButtonElement>(null);

  return <div className="gallery-library-preview-surface">
    <Message author="Agent"
      avatar={<Avatar aria-hidden="true" className="self-start"><AvatarFallback>A</AvatarFallback></Avatar>}
      footer={<Dialog>
        <DialogTrigger render={<Button variant="outline" size="sm" />}>
          <ExternalLink aria-hidden="true" /> 查看站外资料
        </DialogTrigger>
        <DialogPopup initialFocus={cancel}>
          <DialogHeader>
            <DialogTitle>打开站外链接？</DialogTitle>
            <DialogDescription>www.w3.org · WCAG 内容重排说明</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button ref={cancel} variant="outline">取消</Button>} />
            <DialogClose render={<Button onClick={() => setConfirmed(true)}>确认预览</Button>} />
          </DialogFooter>
        </DialogPopup>
      </Dialog>}>
      <p className="text-ui-body">这份资料介绍窄屏下如何阅读讲义。</p>
      {confirmed && <p role="status" className="text-ui-meta text-muted-foreground">已确认预览。</p>}
    </Message>
  </div>;
}

export function PaperPreview() {
  const paperPortal = useRef<HTMLDivElement>(null);

  return <div className="gallery-library-paper" data-ole-context="paperForcedLight">
    <PortalScope container={paperPortal} oleContext="paperForcedLight">
      <PrismRulerShell appearance="paper" aria-label="试卷位置标尺">
        <PaperStage edgeToEdge>
          <article className="gallery-library-paper-sheet">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-ui-action">一次函数单元练习</h3>
              <span className="text-ui-meta text-muted-foreground">第 1 页</span>
            </div>
            <p className="text-ui-body">已知直线 <var>y = 2x + 1</var>，求它与纵轴的交点。</p>
            <p className="text-ui-meta text-muted-foreground">作答　当 <var>x = 0</var> 时，<var>y = 1</var>，交点为 (0, 1)。</p>
          </article>
        </PaperStage>
      </PrismRulerShell>
    </PortalScope>
    <div ref={paperPortal} />
  </div>;
}

export function FieldsPreview() {
  const inputId = useId();
  const [saved, setSaved] = useState(false);

  return <form className="gallery-library-preview-surface gallery-library-preview-stack"
    onSubmit={(event) => { event.preventDefault(); setSaved(true); }}
    onChange={() => setSaved(false)} onReset={() => setSaved(false)}>
    <Field>
      <FieldLabel htmlFor={inputId}>练习名称</FieldLabel>
      <Input id={inputId} size="sm" defaultValue="一次函数随堂练习" required />
    </Field>
    <div className="gallery-library-preview-actions">
      {saved && <span role="status" className="text-ui-meta text-muted-foreground">已保存</span>}
      <Button variant="outline" size="sm" type="reset">重置</Button>
      <Button size="sm" type="submit">保存</Button>
    </div>
  </form>;
}

export function ApprovalPreview() {
  const [state, setState] = useState<ConfirmationState>("pending");
  const label = state === "pending" ? "待审批" : state === "approved" ? "已批准" : "已拒绝";
  return <div className="gallery-library-preview-stack">
    <Confirmation title="生成随堂练习" state={state} statusLabel={label}
      onDecision={(decision) => setState(decision === "approve" ? "approved" : "denied")}>
      将根据课堂目标生成两道一次函数读图题。
    </Confirmation>
    {state !== "pending" && <Button size="sm" variant="ghost" className="justify-self-end"
      onClick={() => setState("pending")}>重置</Button>}
  </div>;
}

export function AnswerPreview() {
  return <div className="gallery-library-preview-surface">
    <Message author="Agent">
      <div className="gallery-library-preview-stack">
        <p className="text-ui-body">把横坐标代入函数即可求出纵坐标。</p>
        <CodeBlock code={"const y = (x) => 2 * x + 1;\ny(0); // 1"} language="JavaScript" />
      </div>
    </Message>
  </div>;
}

const attachment = { conversationId: "library", messageId: "worksheet", fileId: "lesson", version: "V1" };

export function AttachmentPreview() {
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);

  return <div className="gallery-library-preview-surface">
    <Message author="教师" footer={<div className="inline-flex items-center gap-2">
      <FileText size={16} aria-hidden="true" />
      <Attachment state="available" identity={attachment} name="一次函数课堂练习.pdf"
        onPreview={(_, source) => { trigger.current = source; setOpen(true); }} />
    </div>}>
      <p className="text-ui-body">请查看本次课堂练习。</p>
    </Message>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogPopup finalFocus={trigger}>
        <DialogHeader>
          <DialogTitle>一次函数课堂练习.pdf</DialogTitle>
          <DialogDescription>原件 V1 · 第 1 页</DialogDescription>
        </DialogHeader>
        <p className="text-ui-body">已知直线 y = 2x + 1，求它与纵轴的交点。</p>
        <DialogFooter><DialogClose render={<Button variant="outline">关闭预览</Button>} /></DialogFooter>
      </DialogPopup>
    </Dialog>
  </div>;
}

export function StatusPreview() {
  return <div className="gallery-library-preview-surface">
    <div className="flex flex-wrap items-center justify-center gap-2">
      <Badge variant="warning">待核验</Badge>
      <Badge variant="success">已通过</Badge>
      <Badge variant="error">需重试</Badge>
    </div>
  </div>;
}
