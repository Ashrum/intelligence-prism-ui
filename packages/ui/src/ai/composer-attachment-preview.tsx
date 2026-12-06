"use client";

import { Eye } from "lucide-react";
import { useEffect, useRef, useState, type ReactElement, type ReactNode, type Ref } from "react";
import { cn } from "../cn.js";
import { Badge } from "../coss/badge.js";
import { Button } from "../coss/button.js";
import { Dialog, DialogClose, DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle, DialogTrigger } from "../coss/dialog.js";
import { Spinner } from "../coss/spinner.js";

const textPreviewLimit = 128 * 1024;

type PreviewKind = "text" | "image" | "audio" | "download";

function previewKind(file: File): PreviewKind {
  const mime = file.type.split(";")[0]?.toLowerCase();
  if (mime?.startsWith("text/") || mime === "application/json" || mime === "application/xml") return "text";
  if (mime && /^image\/(avif|bmp|gif|jpeg|png|webp|x-icon)$/.test(mime)) return "image";
  if (mime?.startsWith("audio/")) return "audio";
  if (!mime || mime === "application/octet-stream") {
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (/^(txt|md|csv|tsv|json|xml|log)$/.test(extension)) return "text";
    if (/^(avif|bmp|gif|ico|jpe?g|png|webp)$/.test(extension)) return "image";
    if (/^(aac|flac|m4a|mp3|oga|opus|wav)$/.test(extension)) return "audio";
  }
  return "download";
}

type Resource = { file: File; url?: string; text?: string; failed?: boolean };

export const attachmentTileClassName = "relative isolate flex h-30 w-30 max-w-full shrink-0 flex-col rounded-[calc(var(--ole-radius-lg)+var(--ole-spacing-2))] border border-border bg-card text-card-foreground transition-colors hover:border-input focus-within:border-input motion-reduce:transition-none";
export const attachmentTileTriggerClassName = "h-auto min-h-0 min-w-0 flex-1 justify-start rounded-[inherit] px-(--ole-spacing-8) py-(--ole-spacing-6) text-start whitespace-normal pointer-coarse:py-1";

// Adapted from Open Claude UI AttachmentCard (MIT): keep the opening of the filename and its visible extension.
function splitAttachmentName(fileName: string, maxLength = 14) {
  const dot = fileName.lastIndexOf(".");
  const suffix = dot > 0 && dot < fileName.length - 1 ? fileName.slice(dot) : "";
  const stem = Array.from(suffix ? fileName.slice(0, dot) : fileName);
  const visibleLength = Math.max(4, maxLength - Array.from(suffix).length - 1);
  return {
    head: stem.length + Array.from(suffix).length <= maxLength ? stem.join("") : stem.slice(0, visibleLength).join("") + "…",
    suffix,
  };
}

function attachmentSize(bytes: number) {
  const unit = bytes < 1024 ? [1, "B"] as const
    : bytes < 1024 * 1024 ? [1024, "KiB"] as const : [1024 * 1024, "MiB"] as const;
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(bytes / unit[0])} ${unit[1]}`;
}

export function AttachmentTileContents({ name, file, detail, describedBy }: {
  name: string;
  file?: File;
  detail?: string;
  describedBy?: string;
}) {
  const [thumbnail, setThumbnail] = useState<{ file: File; url: string }>();
  useEffect(() => {
    if (!file || previewKind(file) !== "image") return;
    try {
      const url = URL.createObjectURL(file);
      setThumbnail({ file, url });
      return () => URL.revokeObjectURL(url);
    } catch {
      return;
    }
  }, [file]);
  const url = thumbnail?.file === file ? thumbnail?.url : undefined;
  const { head, suffix } = splitAttachmentName(name);
  const type = suffix ? suffix.slice(1, 5).toUpperCase() : "FILE";
  const size = file ? attachmentSize(file.size) : undefined;
  const metadata = [size, size !== detail ? detail : undefined].filter(Boolean).join(" · ");
  return <span data-slot="attachment-tile-content" className="flex min-w-0 flex-1 flex-col justify-between gap-(--ole-spacing-4)">
    <span className="relative block min-h-6 pointer-coarse:min-h-9">
      {url && <img src={url} alt="" data-slot="attachment-thumbnail" className="block h-7 w-full rounded-md object-cover pointer-coarse:h-6"
        onError={() => setThumbnail(undefined)} />}
      <Badge variant={url ? "outline" : "secondary"} size="sm"
        className={cn("font-mono", url && "absolute start-1 top-1")} aria-hidden="true">{type}</Badge>
    </span>
    <span className="block min-w-0">
      <span className="sr-only">{name}</span>
      <span data-slot="attachment-tile-filename" className="flex min-w-0 text-xs" title={file ? undefined : name} aria-hidden="true">
        <span className="truncate">{head}</span>
        {suffix && <span className="max-w-1/2 shrink-0 truncate">{suffix}</span>}
      </span>
      {metadata && <span id={describedBy} className="block min-w-0 truncate text-xs text-muted-foreground tabular-nums"
        title={metadata}>{metadata}</span>}
    </span>
  </span>;
}

function AttachmentPreviewContent({ file, name, close }: {
  file: File;
  name: string;
  close: Ref<HTMLButtonElement>;
}) {
  const kind = previewKind(file);
  const [resource, setResource] = useState<Resource>();
  const [mediaFailure, setMediaFailure] = useState<File>();

  useEffect(() => {
    let url: string;
    try {
      url = URL.createObjectURL(file);
    } catch {
      setResource({ file, failed: true });
      return;
    }

    if (kind !== "text") {
      setResource({ file, url });
      return () => URL.revokeObjectURL(url);
    }

    const reader = new FileReader();
    reader.onload = () => setResource({ file, url, text: String(reader.result ?? "") });
    reader.onerror = () => setResource({ file, url, failed: true });
    reader.readAsText(file.slice(0, textPreviewLimit));
    return () => {
      reader.onload = null;
      reader.onerror = null;
      if (reader.readyState === FileReader.LOADING) reader.abort();
      URL.revokeObjectURL(url);
    };
  }, [file, kind]);

  const current = resource?.file === file ? resource : undefined;
  const failed = current?.failed || mediaFailure === file;
  const download = current?.url;
  return <>
    <DialogHeader><DialogTitle className="wrap-anywhere">{name}</DialogTitle></DialogHeader>
    <DialogPanel>
      {!current && <p role="status" className="flex items-center gap-(--ole-spacing-8) text-sm text-muted-foreground">
        <Spinner aria-hidden="true" />正在读取附件…
      </p>}
      {failed && <p role="status" className="text-sm text-muted-foreground">无法读取预览。{download && "可下载原文件查看。"}</p>}
      {current && !failed && kind === "download" && <p className="text-sm text-muted-foreground">下载原文件查看内容。</p>}
      {current && !failed && kind === "image" && <img alt={name} src={current.url}
        className="mx-auto max-h-[58dvh] max-w-full object-contain" onError={() => setMediaFailure(file)} />}
      {current && !failed && kind === "audio" && <audio aria-label={`播放 ${name}`} controls preload="metadata"
        className="w-full max-w-full" src={current.url} onError={() => setMediaFailure(file)} />}
      {current && !failed && kind === "text" && <>
        {file.size > textPreviewLimit && <p className="mb-2 text-xs text-muted-foreground">预览前 128 KiB</p>}
        <pre className="whitespace-pre-wrap wrap-anywhere text-sm">{current.text || "空文件"}</pre>
      </>}
    </DialogPanel>
    <DialogFooter>
      {download && <Button variant="outline" render={<a href={download} download={file.name} />}>下载原文件</Button>}
      <DialogClose ref={close} render={<Button />}>关闭预览</DialogClose>
    </DialogFooter>
  </>;
}

export function ComposerAttachmentPreview({ file, name, label, disabled, describedBy, renderTrigger, children }: {
  file: File;
  name: string;
  label: string;
  disabled?: boolean;
  describedBy?: string;
  renderTrigger?: ReactElement;
  children?: ReactNode;
}) {
  const close = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return <Dialog>
    <DialogTrigger ref={trigger} aria-label={label} aria-describedby={describedBy} title={label} disabled={disabled}
      render={renderTrigger ?? <Button type="button" variant="ghost" size="icon-xs" className="pointer-coarse:min-h-11 pointer-coarse:min-w-11" />}>
      {children ?? <Eye aria-hidden="true" />}
    </DialogTrigger>
    <DialogPopup showCloseButton={false} initialFocus={close} finalFocus={trigger} data-composer-attachment-preview="">
      <AttachmentPreviewContent file={file} name={name} close={close} />
    </DialogPopup>
  </Dialog>;
}
