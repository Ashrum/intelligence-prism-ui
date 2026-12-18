"use client";

import { Check, Download, Eye, X, Image as ImageIcon, Pause, Play, Volume2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactElement, type ReactNode, type Ref } from "react";
import { cn } from "../cn.js";
import { Badge } from "../coss/badge.js";
import { Button } from "../coss/button.js";
import { Dialog, DialogClose, DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle, DialogTrigger } from "../coss/dialog.js";
import { PopoverClose, PopoverTitle } from "../coss/popover.js";
import { Spinner } from "../coss/spinner.js";

const textPreviewLimit = 128 * 1024;

type PreviewKind = "text" | "image" | "audio" | "download";
export type AttachmentMediaKind = "image" | "audio" | "file";

function extensionOf(name: string) {
  return name.split(".").pop()?.toLowerCase() ?? "";
}

function previewKind(file: File): PreviewKind {
  const mime = file.type.split(";")[0]?.toLowerCase();
  if (mime?.startsWith("text/") || mime === "application/json" || mime === "application/xml") return "text";
  if (mime && /^image\/(avif|bmp|gif|jpeg|png|webp|x-icon)$/.test(mime)) return "image";
  if (mime?.startsWith("audio/")) return "audio";
  if (!mime || mime === "application/octet-stream") {
    const extension = extensionOf(file.name);
    if (/^(txt|md|csv|tsv|json|xml|log)$/.test(extension)) return "text";
    if (/^(avif|bmp|gif|ico|jpe?g|png|webp)$/.test(extension)) return "image";
    if (/^(aac|flac|m4a|mp3|oga|ogg|opus|wav|webm)$/.test(extension)) return "audio";
  }
  return "download";
}

export function attachmentMediaKind(name: string, file?: File, explicitKind?: AttachmentMediaKind): AttachmentMediaKind {
  if (explicitKind) return explicitKind;
  if (file) {
    const kind = previewKind(file);
    if (kind === "image" || kind === "audio") return kind;
  }
  const extension = extensionOf(name);
  if (/^(avif|bmp|gif|ico|jpe?g|png|webp)$/.test(extension)) return "image";
  if (/^(aac|flac|m4a|mp3|oga|ogg|opus|wav|webm)$/.test(extension)) return "audio";
  return "file";
}

type Resource = { file: File; url?: string; text?: string; failed?: boolean };

export const attachmentTileClassName = "group/attachment relative isolate flex h-20 w-44 max-w-full shrink-0 flex-col rounded-[calc(var(--ole-radius-lg)+var(--ole-spacing-2))] border border-border bg-card text-card-foreground transition-[border-color,box-shadow] hover:shadow-(--ole-shadow-tooltip) focus-within:border-ring motion-reduce:transition-none";
export const imageTileClassName = "group/attachment relative isolate flex size-20 shrink-0 overflow-hidden rounded-[calc(var(--ole-radius-lg)+var(--ole-spacing-2))] border border-border bg-muted text-card-foreground transition-[border-color,box-shadow] hover:shadow-(--ole-shadow-tooltip) focus-within:border-ring motion-reduce:transition-none";
export const audioTileClassName = "group/attachment relative isolate flex h-20 w-56 max-w-full shrink-0 flex-col rounded-[calc(var(--ole-radius-lg)+var(--ole-spacing-2))] border border-border bg-card text-card-foreground transition-[border-color,box-shadow] hover:shadow-(--ole-shadow-tooltip) focus-within:border-ring motion-reduce:transition-none";
export const attachmentTileTriggerClassName = "h-auto min-h-0 min-w-0 flex-1 justify-start rounded-[inherit] border-0 px-(--ole-spacing-8) pe-5 py-0 text-start whitespace-normal";

// Adapted from Open Claude UI AttachmentCard (MIT): keep the opening of the filename and its visible extension.
function splitAttachmentName(fileName: string, maxLength = 18) {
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

function formatAudioTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "";
  const rounded = Math.max(1, Math.round(seconds));
  const mins = String(Math.floor(rounded / 60)).padStart(2, "0");
  const secs = String(rounded % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

function useObjectUrl(file?: File) {
  const [entry, setEntry] = useState<{ file: File; url: string }>();
  useEffect(() => {
    if (!file) return;
    try {
      const url = URL.createObjectURL(file);
      setEntry({ file, url });
      return () => URL.revokeObjectURL(url);
    } catch {
      return;
    }
  }, [file]);
  return entry && entry.file === file ? entry.url : undefined;
}

export function AttachmentTileContents({ name, file, detail, describedBy }: {
  name: string;
  file?: File;
  detail?: string;
  describedBy?: string;
}) {
  const url = useObjectUrl(file && previewKind(file) === "image" ? file : undefined);
  const [broken, setBroken] = useState(false);
  useEffect(() => { setBroken(false); }, [url]);
  const { head, suffix } = splitAttachmentName(name);
  const type = suffix ? suffix.slice(1, 5).toUpperCase() : "FILE";
  const size = file ? attachmentSize(file.size) : undefined;
  const metadata = [size, size !== detail ? detail : undefined].filter(Boolean).join(" · ");
  return <span data-slot="attachment-tile-content" className="flex min-w-0 flex-1 items-start gap-(--ole-spacing-6) self-stretch pt-1">
    {url && !broken ? <img src={url} alt="" data-slot="attachment-thumbnail" className="block size-8 shrink-0 rounded-md object-cover"
      onError={() => setBroken(true)} /> : <Badge variant="secondary" size="sm"
      className="shrink-0 font-mono" aria-hidden="true">{type}</Badge>}
    <span className="block min-w-0 flex-1">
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

/** Dedicated full-bleed image thumbnail card with lightbox preview & status overlay. */
export function ImageAttachmentTile({ name, file, previewUrl, label, disabled, describedBy, status, progress }: {
  name: string;
  file?: File;
  previewUrl?: string;
  label: string;
  disabled?: boolean;
  describedBy?: string;
  status?: "checking" | "uploading" | "ready" | "failed";
  progress?: number;
}) {
  const fileUrl = useObjectUrl(file);
  const src = fileUrl ?? previewUrl;
  const [broken, setBroken] = useState(false);
  useEffect(() => { setBroken(false); }, [src]);

  const visual = src && !broken
    ? <img src={src} alt="" data-slot="attachment-thumbnail"
        className="block size-full object-cover transition-transform duration-150 ease-out group-hover/attachment:scale-[1.04] motion-reduce:transition-none"
        onError={() => setBroken(true)} />
    : <span className="flex size-full flex-col items-center justify-center gap-1 px-1.5 text-center text-muted-foreground">
        <ImageIcon className="size-5 shrink-0" aria-hidden="true" />
        <span className="max-w-full truncate text-[10px]">{name}</span>
      </span>;

  const busy = status === "checking" || status === "uploading";
  const percent = status === "uploading" && progress !== undefined && Number.isFinite(progress)
    ? Math.round(Math.min(100, Math.max(0, progress))) : undefined;
  const phase = status === "checking" || percent === 100 ? "确认中"
    : percent === undefined ? "上传中" : percent + "%";
  const content = <span className="relative block size-full">
    {visual}
    {busy && <span role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-background/80 text-ui-hint tabular-nums">
      <Spinner className="size-4" aria-hidden="true" />
      {phase}
    </span>}
    {status === "ready" && <span className="absolute bottom-0.5 start-0.5 rounded-full bg-background text-foreground">
      <Check className="size-3.5" aria-hidden="true" /><span className="sr-only">已就绪</span>
    </span>}
  </span>;

  if (file) {
    return <ComposerAttachmentPreview file={file} name={name} label={label} disabled={disabled} describedBy={describedBy}
      renderTrigger={<Button type="button" variant="ghost" focusMode="inset" size="sm"
        className="size-full rounded-[inherit] border-0 p-0 hover:bg-transparent" />}>
      {content}
    </ComposerAttachmentPreview>;
  }
  if (previewUrl) {
    return <ImageUrlPreviewDialog src={previewUrl} name={name} label={label} disabled={disabled} describedBy={describedBy}>
      {content}
    </ImageUrlPreviewDialog>;
  }
  return <span className="block size-full" title={name}>{content}</span>;
}

function ImageUrlPreviewDialog({ src, name, label, disabled, describedBy, children }: {
  src: string;
  name: string;
  label: string;
  disabled?: boolean;
  describedBy?: string;
  children: ReactNode;
}) {
  const close = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return <Dialog>
    <DialogTrigger ref={trigger} aria-label={label} aria-describedby={describedBy} title={label} disabled={disabled}
      render={<Button type="button" variant="ghost" focusMode="inset" size="sm"
        className="size-full rounded-[inherit] border-0 p-0 hover:bg-transparent" />}>
      {children}
    </DialogTrigger>
    <DialogPopup showCloseButton={false} initialFocus={close} finalFocus={trigger} data-composer-attachment-preview="">
      <DialogHeader><DialogTitle className="wrap-anywhere">{name}</DialogTitle></DialogHeader>
      <DialogPanel>
        <img alt={name} src={src} className="mx-auto max-h-[68dvh] max-w-full rounded-lg object-contain" />
      </DialogPanel>
      <DialogFooter>
        <DialogClose ref={close} render={<Button />}>关闭预览</DialogClose>
      </DialogFooter>
    </DialogPopup>
  </Dialog>;
}

const audioBarHeights = [2, 4, 3, 4, 2] as const;

/** Dedicated compact audio card with inline Play/Pause + mini OLE dot-matrix level bars. */
export function AudioAttachmentTile({ name, file, detail, label, disabled, describedBy }: {
  name: string;
  file?: File;
  detail?: string;
  label: string;
  disabled?: boolean;
  describedBy?: string;
}) {
  const audioUrl = useObjectUrl(file);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState<string>("");

  useEffect(() => {
    setPlaying(false);
    setDuration("");
  }, [audioUrl]);

  function togglePlay() {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    if (el.paused) {
      void el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    } else {
      el.pause();
      setPlaying(false);
    }
  }

  const { head, suffix } = splitAttachmentName(name, 16);
  const size = file ? attachmentSize(file.size) : undefined;
  const metadata = [duration || undefined, size, size !== detail ? detail : undefined].filter(Boolean).join(" · ");

  const info = <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-start">
    <span className="sr-only">{name}</span>
    <span data-slot="attachment-tile-filename" className="flex min-w-0 items-center gap-1 text-xs font-medium" aria-hidden="true">
      <span className="truncate">{head}</span>
      {suffix && <span className="max-w-1/2 shrink-0 truncate text-muted-foreground">{suffix}</span>}
    </span>
    <span className="flex min-w-0 items-center gap-1.5">
      <span data-slot="attachment-audio-bars" data-audio-playing={playing ? "true" : undefined} aria-hidden="true"
        className="inline-flex h-3 shrink-0 items-end gap-[2px]">
        {audioBarHeights.map((dots, colIndex) => (
          <span key={colIndex} className="flex flex-col-reverse gap-[1.5px]">
            {Array.from({ length: dots }, (_, dotIndex) => (
              <i key={dotIndex} className={cn(
                "block size-[2px] rounded-full",
                playing ? "bg-ai" : "bg-muted-foreground/50",
              )} style={{ animationDelay: `${colIndex * 95 + dotIndex * 70}ms` }} />
            ))}
          </span>
        ))}
      </span>
      {metadata && <span id={describedBy} className="min-w-0 truncate text-xs text-muted-foreground tabular-nums"
        title={metadata}>{metadata}</span>}
    </span>
  </span>;

  return <div data-slot="attachment-audio-content" className="flex min-h-0 flex-1 items-center gap-(--ole-spacing-8) px-(--ole-spacing-8) pe-5 pt-1">
    {audioUrl && <audio ref={audioRef} src={audioUrl} preload="metadata" className="hidden"
      onLoadedMetadata={(event) => setDuration(formatAudioTime(event.currentTarget.duration))}
      onEnded={() => setPlaying(false)}
      onPause={() => setPlaying(false)} />}
    {audioUrl ? <Button type="button" variant={playing ? "ai" : "secondary"} size="icon-sm"
      className="size-8 shrink-0 rounded-full"
      aria-label={playing ? `暂停播放 ${name}` : `播放音频 ${name}`}
      title={playing ? "暂停" : "播放"}
      disabled={disabled}
      onClick={togglePlay}>
      {playing ? <Pause aria-hidden="true" className="size-3.5" /> : <Play aria-hidden="true" className="size-3.5 translate-x-[0.5px]" />}
    </Button> : <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground" aria-hidden="true">
      <Volume2 className="size-4" />
    </span>}
    {file ? <ComposerAttachmentPreview file={file} name={name} label={label} disabled={disabled} describedBy={describedBy}
      renderTrigger={<Button type="button" variant="ghost" focusMode="inset" size="sm"
        className="h-auto min-h-0 min-w-0 flex-1 justify-start rounded-md border-0 px-1 py-0.5 text-start whitespace-normal" />}>
      {info}
    </ComposerAttachmentPreview> : info}
  </div>;
}

export function AttachmentPreviewContent({ file, name, close, anchored = false }: {
  file: File;
  name: string;
  close: Ref<HTMLButtonElement>;
  anchored?: boolean;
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
  const content = <>
      {!current && <p role="status" className="flex items-center gap-(--ole-spacing-8) text-sm text-muted-foreground">
        <Spinner aria-hidden="true" />正在读取附件…
      </p>}
      {failed && <p role="status" className="text-sm text-muted-foreground">无法读取预览。{download && "可下载原文件查看。"}</p>}
      {current && !failed && kind === "download" && <p className="text-sm text-muted-foreground">下载原文件查看内容。</p>}
      {current && !failed && kind === "image" && <img alt={name} src={current.url}
        className="mx-auto max-h-[68dvh] max-w-full rounded-lg object-contain" onError={() => setMediaFailure(file)} />}
      {current && !failed && kind === "audio" && <audio aria-label={`播放 ${name}`} controls preload="metadata"
        className="w-full max-w-full" src={current.url} onError={() => setMediaFailure(file)} />}
      {current && !failed && kind === "text" && <>
        {file.size > textPreviewLimit && <p className="mb-2 text-xs text-muted-foreground">预览前 128 KiB</p>}
        <pre className="whitespace-pre-wrap wrap-anywhere text-sm">{current.text || "空文件"}</pre>
      </>}
  </>;
  if (anchored) return <div className="grid min-w-0 gap-2 tabular-nums">
    <div className="flex items-start justify-between gap-2">
      <PopoverTitle className="text-sm leading-normal font-medium wrap-anywhere">{name}</PopoverTitle>
      <PopoverClose ref={close} render={<Button size="icon-xs" variant="ghost" aria-label="关闭预览" />}><X aria-hidden="true" /></PopoverClose>
    </div>
    <div className="max-h-52 min-w-0 overflow-auto overscroll-contain text-sm">{content}</div>
    {download && <Button size="xs" variant="link" className="justify-self-start px-0" render={<a href={download} download={file.name} />}>
      <Download aria-hidden="true" />下载原文件
    </Button>}
  </div>;
  return <>
    <DialogHeader><DialogTitle className="wrap-anywhere">{name}</DialogTitle></DialogHeader>
    <DialogPanel>{content}</DialogPanel>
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
