import { Button } from "@ole/ui";
import { ArrowRight, FileText, X } from "@ole/ui/icons";
import { PromptComposer, type PromptComposerProps } from "@ole/ui/ai";
import { useRef, type RefObject } from "react";
import "./agent-gallery-composer.css";

export const projectAttachment = { name: "项目材料.pdf", detail: "2.4 MB · 14 页" };

export function ProjectAttachmentLabel({ attachment = projectAttachment }: { attachment?: GalleryAttachment }) {
  return <span className="agent-gallery-attachment">
    <FileText className="size-4 shrink-0" />
    <span className="min-w-0 break-all"><span className="block">{attachment.name}</span>
      {attachment.detail && <small className="block text-muted-foreground">{attachment.detail}</small>}
    </span>
  </span>;
}

export type GalleryAttachment = { name: string; detail?: string };

const mentions = [{ id: "project-material", label: projectAttachment.name }];
const commands = [
  { id: "scope", label: "梳理项目范围", insertText: "请梳理项目范围，" },
  { id: "risks", label: "提炼附件失败风险", insertText: "请提炼附件失败风险，" },
  { id: "shortcut", label: "列出发送键待确认项", insertText: "请列出发送键待确认项，" },
];

type GalleryComposerProps = Pick<PromptComposerProps, "value" | "onValueChange" | "onSubmit" | "generation" | "submitPending"> & {
  attachment?: GalleryAttachment;
  onAttachmentChange: (attachment: GalleryAttachment | undefined) => void;
  fieldRef?: RefObject<HTMLTextAreaElement | null>;
  portalReady: boolean;
  label?: string;
  sendLabel?: string;
  onCancelEdit?: () => void;
};

export function GalleryComposer({
  attachment, onAttachmentChange, fieldRef, portalReady, label = "消息草稿", sendLabel, onCancelEdit, ...props
}: GalleryComposerProps) {
  const internalField = useRef<HTMLTextAreaElement>(null);
  const input = fieldRef ?? internalField;
  const fileInput = useRef<HTMLInputElement>(null);

  return <PromptComposer {...props} className="agent-gallery-composer" mentions={portalReady ? mentions : []} commands={portalReady ? commands : []}>
    {attachment && <PromptComposer.Attachments>
      <div className="agent-gallery-file-chip">
        <ProjectAttachmentLabel attachment={attachment} />
        <Button type="button" size="icon-xs" variant="ghost" aria-label={"移除" + attachment.name}
          title={"移除" + attachment.name} onClick={() => onAttachmentChange(undefined)}><X /></Button>
      </div>
    </PromptComposer.Attachments>}
    <PromptComposer.Input ref={input} aria-label={label} placeholder="围绕项目材料提问…" rows={2} />
    {portalReady && <PromptComposer.CommandMenu />}
    <PromptComposer.Toolbar>
      <input aria-label="选择本机附件" ref={fileInput} type="file" hidden onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        if (file) onAttachmentChange({ name: file.name, detail: `${new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 1 }).format(file.size / 1024)} KB` });
        event.currentTarget.value = "";
        input.current?.focus({ preventScroll: true });
      }} />
      <PromptComposer.AttachmentTrigger variant="ghost" title="添加附件" onClick={() => fileInput.current?.click()} />
      {portalReady && <>
        <PromptComposer.CommandTrigger kind="mention" aria-label="引用资料" title="引用资料">@</PromptComposer.CommandTrigger>
        <PromptComposer.CommandTrigger kind="command" aria-label="选择指令" title="选择指令">/</PromptComposer.CommandTrigger>
      </>}
      {onCancelEdit && <Button type="button" size="sm" variant="ghost" onClick={onCancelEdit}>返回下一稿</Button>}
      {props.generation?.onSteer && <PromptComposer.Steer size="icon-sm" variant="ghost" className="ms-auto rounded-full"
        aria-label="追问" title="追问"><ArrowRight /></PromptComposer.Steer>}
      <PromptComposer.Submit className={props.generation?.onSteer ? "ms-0" : undefined} aria-label={sendLabel}
        title={props.generation ? "停止生成" : (sendLabel ?? "发送")} />
    </PromptComposer.Toolbar>
  </PromptComposer>;
}
