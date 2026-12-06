"use client";

import { Eye } from "lucide-react";
import { useEffect, useRef, useState, type ReactElement, type ReactNode, type Ref } from "react";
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
