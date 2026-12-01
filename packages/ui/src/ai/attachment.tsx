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
  return <span data-slot="ai-attachment" className="inline-flex min-w-0 max-w-full flex-wrap items-center gap-x-2">
    {props.state === "available" ? <Button type="button" variant="link" size="sm"
      aria-describedby={versionId} className="h-auto min-h-8 min-w-0 max-w-full whitespace-normal text-start wrap-anywhere"
      onClick={(event) => props.onPreview(props.identity, event.currentTarget)}>{props.name}</Button>
      : <span className="min-w-0 text-sm wrap-anywhere">{props.name}</span>}
    <span id={versionId} className="min-w-0 text-xs text-muted-foreground wrap-anywhere">{props.versionLabel ?? props.identity.version}</span>
    {props.state === "preview-unavailable" && <span className="text-xs text-muted-foreground">暂不可预览</span>}
  </span>;
}
