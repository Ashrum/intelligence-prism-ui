import { useId, type ReactNode } from "react";
import { Button } from "../coss/button.js";
import { ComposerAttachmentPreview } from "./composer-attachment-preview.js";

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

const attachmentNameClass = "h-auto min-h-8 min-w-0 max-w-full whitespace-normal text-start wrap-anywhere";

function AttachmentFrame({ children, versionId, version, unavailable }: {
  children: ReactNode;
  versionId: string;
  version: string;
  unavailable?: boolean;
}) {
  return <span data-slot="ai-attachment" className="inline-flex min-w-0 max-w-full flex-wrap items-center gap-x-2">
    {children}
    <span id={versionId} className="min-w-0 text-xs text-muted-foreground wrap-anywhere">{version}</span>
    {unavailable && <span className="text-xs text-muted-foreground">暂不可预览</span>}
  </span>;
}

export interface LocalAttachmentPreviewProps extends ReadableAttachment {
  /** The owning message must retain this file and authorize preview. */
  file: File;
}

export function LocalAttachmentPreview({ file, name, identity, versionLabel }: LocalAttachmentPreviewProps) {
  const versionId = useId();
  return <AttachmentFrame versionId={versionId} version={versionLabel ?? identity.version}>
    <ComposerAttachmentPreview file={file} name={name} label={name} describedBy={versionId}
      renderTrigger={<Button type="button" variant="link" size="sm" className={attachmentNameClass} />}>
      {name}
    </ComposerAttachmentPreview>
  </AttachmentFrame>;
}

export function Attachment(props: AttachmentProps) {
  const versionId = useId();
  if (props.state === "unavailable") {
    return <span data-slot="ai-attachment" className="text-sm text-muted-foreground">附件不可用</span>;
  }
  return <AttachmentFrame versionId={versionId} version={props.versionLabel ?? props.identity.version}
    unavailable={props.state === "preview-unavailable"}>
    {props.state === "available" ? <Button type="button" variant="link" size="sm"
      aria-describedby={versionId} className={attachmentNameClass}
      onClick={(event) => props.onPreview(props.identity, event.currentTarget)}>{props.name}</Button>
      : <span className="min-w-0 text-sm wrap-anywhere">{props.name}</span>}
  </AttachmentFrame>;
}
