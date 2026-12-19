import { useId, useRef, type ReactNode } from "react";
import { Paperclip } from "lucide-react";
import { cn } from "../cn.js";
import { Popover, PopoverPopup, PopoverTrigger } from "../coss/popover.js";
import { messagePill, messagePillNeutral } from "./message-chrome.js";
import { Button } from "../coss/button.js";
import {
  AttachmentPreviewContent, previewKind, attachmentMediaKind, AttachmentTileContents, attachmentTileClassName, attachmentTileTriggerClassName,
  AudioAttachmentTile, audioTileClassName, ComposerAttachmentPreview, ImageAttachmentTile, imageTileClassName,
} from "./composer-attachment-preview.js";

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
  appearance?: "tile";
}

export type AttachmentProps =
  | { state: "unavailable"; appearance?: "tile" }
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

export function LocalAttachmentPreview({ file, name, identity, versionLabel, appearance }: LocalAttachmentPreviewProps) {
  const versionId = useId();
  const close = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const version = versionLabel ?? identity.version;
  if (appearance === "tile") {
    const mediaKind = attachmentMediaKind(name, file);
    if (mediaKind === "image") {
      return <span data-slot="ai-attachment" data-attachment-appearance="tile" data-attachment-kind="image" className={imageTileClassName}>
        <ImageAttachmentTile name={name} file={file} label={name} describedBy={versionId} status="ready" />
      </span>;
    }
    if (mediaKind === "audio") {
      return <span data-slot="ai-attachment" data-attachment-appearance="tile" data-attachment-kind="audio" className={audioTileClassName}>
        <AudioAttachmentTile name={name} file={file} detail={version} label={name} describedBy={versionId} />
      </span>;
    }
    return <span data-slot="ai-attachment" data-attachment-appearance="tile" data-attachment-kind="file" className={attachmentTileClassName}>
      <ComposerAttachmentPreview file={file} name={name} label={name} describedBy={versionId}
        renderTrigger={<Button type="button" variant="ghost" size="sm" className={attachmentTileTriggerClassName} />}>
        <AttachmentTileContents name={name} file={file} detail={version} describedBy={versionId} />
      </ComposerAttachmentPreview>
    </span>;
  }
  if (previewKind(file) === "image") return <ComposerAttachmentPreview file={file} name={name} label={name} describedBy={versionId}
    renderTrigger={<Button type="button" variant="ghost" size="xs" className={cn(messagePill, messagePillNeutral)} />}>
    <Paperclip aria-hidden="true" className="size-3.5" />
    <span className="min-w-0 truncate">{name}</span><span id={versionId}>{version}</span>
  </ComposerAttachmentPreview>;
  return <Popover>
    <PopoverTrigger ref={trigger} aria-label={name} aria-describedby={versionId} data-slot="ai-attachment"
      render={<Button type="button" variant="ghost" size="xs" className={cn(messagePill, messagePillNeutral)} />}>
      <Paperclip aria-hidden="true" className="size-3.5" />
      <span className="min-w-0 truncate">{name}</span><span id={versionId} className="text-muted-foreground">{version}</span>
    </PopoverTrigger>
    <PopoverPopup side="bottom" align="end" initialFocus={close} finalFocus={trigger}
      data-slot="ai-message-attachment-preview" className="w-80 max-w-(--available-width)" viewportClassName="p-3">
      <AttachmentPreviewContent file={file} name={name} close={close} anchored />
    </PopoverPopup>
  </Popover>;
}

export function Attachment(props: AttachmentProps) {
  const versionId = useId();
  if (props.state === "unavailable") {
    if (props.appearance === "tile") return <span data-slot="ai-attachment" data-attachment-appearance="tile"
      className={attachmentTileClassName + " justify-end p-(--ole-spacing-8) text-xs text-muted-foreground"}>附件不可用</span>;
    return <span data-slot="ai-attachment" className="text-sm text-muted-foreground">附件不可用</span>;
  }
  if (props.appearance === "tile") {
    const version = props.versionLabel ?? props.identity.version;
    const tile = <AttachmentTileContents name={props.name} detail={version} describedBy={versionId} />;
    return <span data-slot="ai-attachment" data-attachment-appearance="tile" className={attachmentTileClassName}>
      {props.state === "available" ? <Button type="button" variant="ghost" size="sm"
        aria-label={props.name} aria-describedby={versionId} className={attachmentTileTriggerClassName}
        onClick={(event) => props.onPreview(props.identity, event.currentTarget)}>{tile}</Button>
        : <span className="flex flex-1 flex-col p-(--ole-spacing-8)">{tile}<span className="mt-(--ole-spacing-4) text-xs text-muted-foreground">暂不可预览</span></span>}
    </span>;
  }
  return <AttachmentFrame versionId={versionId} version={props.versionLabel ?? props.identity.version}
    unavailable={props.state === "preview-unavailable"}>
    {props.state === "available" ? <Button type="button" variant="link" size="sm"
      aria-describedby={versionId} className={attachmentNameClass}
      onClick={(event) => props.onPreview(props.identity, event.currentTarget)}>{props.name}</Button>
      : <span className="min-w-0 text-sm wrap-anywhere">{props.name}</span>}
  </AttachmentFrame>;
}
