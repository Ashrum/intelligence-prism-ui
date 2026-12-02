import { useEffect, useRef, useState } from "react";
import {
  Alert, AlertDescription, Button, Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPanel,
  DialogPopup, DialogTitle, FileUpload,
} from "@ole/ui";
import { DemoSection } from "./demo-section";
import { SandboxControls } from "./gallery-sandbox";

type PreviewContent =
  | { file: File; kind: "image" | "text"; content: string }
  | { file: File; kind: "error" };

function LocalFilePreview({ file }: { file: File }) {
  const [preview, setPreview] = useState<PreviewContent>();
  useEffect(() => {
    if (file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file);
      setPreview({ file, kind: "image", content: url });
      return () => URL.revokeObjectURL(url);
    }
    const reader = new FileReader();
    reader.onload = () => setPreview({ file, kind: "text", content: String(reader.result ?? "") });
    reader.onerror = () => setPreview({ file, kind: "error" });
    reader.readAsText(file);
    return () => {
      reader.onload = null;
      reader.onerror = null;
      if (reader.readyState === FileReader.LOADING) reader.abort();
    };
  }, [file]);
  if (preview?.file !== file) return <p role="status">正在读取文件…</p>;
  if (preview.kind === "error") return <Alert variant="error"><AlertDescription>无法预览该文件，已选文件仍在队列中。</AlertDescription></Alert>;
  if (preview.kind === "image") return <img alt={file.name} src={preview.content} className="mx-auto max-h-[58dvh] max-w-full object-contain"
    onError={() => setPreview({ file, kind: "error" })} />;
  return <pre className="max-h-[58dvh] overflow-auto whitespace-pre-wrap wrap-anywhere text-sm">{preview.content}</pre>;
}

export function UploadFeedbackDemo() {
  return <DemoSection id="file-upload" title="文件选择、拖入与预览" lang="zh"><UploadFeedbackStage /></DemoSection>;
}

function UploadFeedbackStage() {
  const [files, setFiles] = useState<File[]>([]);
  const [result, setResult] = useState<"idle" | "duplicate" | "failed" | "completed">("idle");
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const previewTrigger = useRef<HTMLButtonElement>(null);

  function updateFiles(next: File[]) {
    const identities = new Set<string>();
    const unique = next.filter((file) => {
      const identity = JSON.stringify([file.name, file.size, file.lastModified]);
      if (identities.has(identity)) return false;
      identities.add(identity);
      return true;
    });
    setFiles(unique);
    if (previewFile && !unique.includes(previewFile)) setPreviewFile(null);
    setResult(unique.length === next.length ? "idle" : "duplicate");
  }

  return (
    <>
      <div className="grid max-w-lg gap-(--ole-inline-gap)">
        <FileUpload accept=".txt,image/*" maxSize={2 * 1024 * 1024} value={files} onValueChange={updateFiles}
          label="选择文件" dropLabel="将文件拖到这里" queueLabel="已选文件" hint="文本或图片，每份最高 2 MiB。"
          onPreview={(file, trigger) => { previewTrigger.current = trigger; setPreviewFile(file); }}
          previewLabel={(file) => `预览 ${file.name}`}
          removeLabel={(file) => `移除 ${file.name}`}
          rejectionLabel={({ file, reason }) => `${file.name} · ${reason === "size" ? "文件超过 2 MiB" : "文件类型不支持"}`} />
        <Dialog open={previewFile !== null} onOpenChange={(open) => { if (!open) setPreviewFile(null); }}>
          <DialogPopup showCloseButton={false} finalFocus={previewTrigger}>
            <DialogHeader>
              <DialogTitle className="wrap-anywhere">{previewFile?.name ?? "文件预览"}</DialogTitle>
              <DialogDescription>本机文件预览</DialogDescription>
            </DialogHeader>
            <DialogPanel>{previewFile && <LocalFilePreview file={previewFile} />}</DialogPanel>
            <DialogFooter><DialogClose render={<Button variant="outline" />}>关闭预览</DialogClose></DialogFooter>
          </DialogPopup>
        </Dialog>
        {result === "failed" ? (
          <Button size="sm" variant="outline" className="justify-self-start" onClick={() => setResult("completed")}>重试示例处理</Button>
        ) : (
          <SandboxControls>
            <Button size="sm" variant="secondary" disabled={files.length === 0} onClick={() => setResult("failed")}>模拟文件处理</Button>
          </SandboxControls>
        )}
        {result === "duplicate" && (
          <Alert variant="info" role="status"><AlertDescription>该文件已在队列中。</AlertDescription></Alert>
        )}
        {result === "failed" && (
          <Alert variant="error"><AlertDescription>模拟处理失败。已选文件保留，可以重试。</AlertDescription></Alert>
        )}
        {result === "completed" && (
          <Alert variant="success" role="status"><AlertDescription>示例处理完成，共 {files.length} 份文件。</AlertDescription></Alert>
        )}
      </div>
    </>
  );
}
