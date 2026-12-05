import { FileText } from "lucide-react";
import { useId } from "react";
import { Button } from "../coss/button.js";

// OLE's sent-message preview intent, composed with the existing COSS Button (MIT).
export interface AttachmentIdentity {
  readonly conversationId: string;
  readonly messageId: string;
  readonly fileId: string;
  readonly version: string;
}

interface ReadableAttachment {
  identity: AttachmentIdentity;
  name: string;
  versionLabel?: string;
}

export type AttachmentProps =
  | { state: "unavailable" }
  | (ReadableAttachment & { state: "preview-unavailable" })
  | (ReadableAttachment & {
      state: "available";
      onPreview: (identity: AttachmentIdentity, trigger: HTMLButtonElement) => void;
    });

export function Attachment(props: AttachmentProps) {
  const versionId = useId();
  if (props.state === "unavailable") {
    return <span data-slot="ai-attachment" className="text-sm text-muted-foreground">附件不可用</span>;
  }
  const content = <>
    <span data-slot="ai-attachment-media" className="grid size-6 shrink-0 place-items-center rounded-sm bg-muted">
      <FileText aria-hidden="true" className="size-3.5" />
    </span>
    <span data-slot="ai-attachment-content" className="grid min-w-0 text-start">
      <span className="min-w-0 wrap-anywhere">{props.name}</span>
      <span id={versionId} className="text-ui-hint text-muted-foreground wrap-anywhere">{props.versionLabel ?? props.identity.version}</span>
    </span>
  </>;
  const classes = "min-w-0 max-w-full items-center gap-2 rounded-md border border-border bg-card px-2 py-1 text-ui-hint text-card-foreground";
  return props.state === "available"
    ? <Button data-slot="ai-attachment" type="button" variant="ghost" size="sm"
        aria-label={props.name} aria-describedby={versionId} className={classes}
        onClick={(event) => props.onPreview(props.identity, event.currentTarget)}>{content}</Button>
    : <span data-slot="ai-attachment" className={"inline-flex " + classes}>
        {content}
        <span className="text-ui-hint text-muted-foreground">暂不可预览</span>
      </span>;
}
