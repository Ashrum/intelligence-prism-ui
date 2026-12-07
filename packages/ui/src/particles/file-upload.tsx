import { Eye, FileIcon, FilePlus, X } from "lucide-react";
import { useId, useRef, useState, type ReactElement, type Ref } from "react";
import { cn } from "../cn.js";
import { Button } from "../coss/button.js";
import { Field, FieldDescription, FieldError } from "../coss/field.js";
import { Input } from "../coss/input.js";

export interface FileRejection {
  file: File;
  reason: "accept" | "size";
}

export function matchesFileAccept(file: Pick<File, "name" | "type">, accept = ""): boolean {
  const types = accept.toLowerCase().split(",").map((type) => type.trim()).filter(Boolean);
  const name = file.name.toLowerCase();
  const mime = file.type.toLowerCase();
  const match = (type: string) => {
    if (type.startsWith(".")) return name.endsWith(type);
    if (type.endsWith("/*")) return mime.startsWith(type.slice(0, -1));
    return mime === type;
  };
  return types.length === 0 || types.some(match);
}

export function filterSelectedFiles(files: readonly File[], accept?: string, maxSize = Infinity): {
  accepted: File[];
  rejected: FileRejection[];
} {
  const accepted: File[] = [];
  const rejected: FileRejection[] = [];
  for (const file of files) {
    if (!matchesFileAccept(file, accept)) rejected.push({ file, reason: "accept" });
    else if (file.size > maxSize) rejected.push({ file, reason: "size" });
    else accepted.push(file);
  }
  return { accepted, rejected };
}

function formatFileSize(size: number) {
  if (size >= 1048576) return `${+(size / 1048576).toFixed(2)} MiB`;
  if (size >= 1024) return `${+(size / 1024).toFixed(2)} KiB`;
  return `${size} B`;
}

export interface FileUploadPicker {
  openFilePicker: () => void;
  triggerRef: Ref<HTMLButtonElement>;
  describedBy?: string;
}

export interface FileUploadProps {
  /** Native file picker filter, also applied to the local queue. */
  accept?: string;
  /** Maximum size of each file in bytes. */
  maxSize?: number;
  multiple?: boolean;
  value?: readonly File[];
  defaultValue?: readonly File[];
  onValueChange?: (files: File[]) => void;
  onReject?: (rejected: FileRejection[]) => void;
  label?: string;
  /** Use the host's action trigger while sharing this file picker and validation. */
  renderPicker?: (picker: FileUploadPicker) => ReactElement;
  /** Enables a file drop area alongside the keyboard-accessible picker. */
  dropLabel?: string;
  queueLabel?: string;
  hint?: string;
  removeLabel?: (file: File) => string;
  /** The host controls the preview and can return focus to its row trigger. */
  onPreview?: (file: File, trigger: HTMLButtonElement) => void;
  previewLabel?: (file: File) => string;
  rejectionLabel?: (rejection: FileRejection) => string;
  disabled?: boolean;
  className?: string;
}

export function FileUpload({
  accept, maxSize, multiple = true, value: controlledValue, defaultValue = [], onValueChange, onReject,
  label = multiple ? "Choose files" : "Choose file", renderPicker, dropLabel, queueLabel = "Selected files", hint,
  removeLabel = (file) => `Remove ${file.name}`,
  onPreview, previewLabel = (file) => `Preview ${file.name}`,
  rejectionLabel = ({ file, reason }) => `${file.name}: ${reason === "size" ? "File is too large" : "File type is not accepted"}`,
  disabled, className,
}: FileUploadProps): ReactElement {
  const [value, setValue] = useState(defaultValue);
  const [rejected, setRejected] = useState<FileRejection[]>([]);
  const [dragging, setDragging] = useState(false);
  const current = controlledValue ?? value;
  const files = multiple ? current : current.slice(0, 1);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const hintId = useId();
  const errorId = useId();
  const fileHint = hint ?? [accept, maxSize === undefined ? undefined : `Up to ${formatFileSize(maxSize)} per file`].filter(Boolean).join(" · ");
  const description = [fileHint && hintId, rejected.length > 0 && errorId].filter(Boolean).join(" ");

  function update(next: File[]) {
    if (controlledValue === undefined) setValue(next);
    onValueChange?.(next);
  }

  function selectFiles(selected: readonly File[]) {
    if (disabled) return;
    const { accepted, rejected: invalid } = filterSelectedFiles(selected, accept, maxSize);
    setRejected(invalid);
    if (invalid.length) onReject?.(invalid);
    if (accepted.length) update(multiple ? [...files, ...accepted] : accepted.slice(0, 1));
  }

  function openFilePicker() {
    if (!disabled) input.current?.click();
  }

  const describedBy = description || undefined;
  const picker = renderPicker?.({ openFilePicker, triggerRef: trigger, describedBy }) ?? (
    <Button ref={trigger} variant="outline" disabled={disabled} aria-describedby={describedBy} onClick={openFilePicker}>
      <FilePlus aria-hidden="true" /> {label}
    </Button>
  );

  return (
    <Field disabled={disabled} className={cn("min-w-0", className)} data-slot="file-upload">
      <Input
        ref={input}
        type="file"
        nativeInput
        unstyled
        className="hidden"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        aria-label={label}
        hidden
        onChange={(event) => {
          const selected = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          selectFiles(selected);
        }}
      />
      {dropLabel ? (
        <div role="group" aria-label={dropLabel} data-slot="file-upload-dropzone" data-dragging={(!disabled && dragging) || undefined}
          className="flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border bg-card p-4 transition-colors hover:border-[color:var(--ole-accent-blue-ui)] contrast-more:border-input data-dragging:border-ring data-dragging:bg-accent"
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes("Files")) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = disabled ? "none" : "copy";
            setDragging(!disabled);
          }}
          onDragLeave={(event) => {
            if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setDragging(false);
          }}
          onDrop={(event) => {
            if (!event.dataTransfer.types.includes("Files")) return;
            event.preventDefault();
            event.stopPropagation();
            setDragging(false);
            selectFiles(Array.from(event.dataTransfer.files));
          }}>
          <span className="text-sm text-muted-foreground">{dropLabel}</span>
          {picker}
        </div>
      ) : picker}
      {fileHint && <FieldDescription id={hintId} className="tabular-nums">{fileHint}</FieldDescription>}
      {files.length > 0 && (
        <ul aria-label={queueLabel} role="list" className="grid w-full gap-1">
          {files.map((file, index) => (
            <li key={`${index}:${file.name}`} data-slot="attachment"
              className="relative flex min-w-0 max-w-full items-center gap-3 rounded-md border border-border bg-card p-2 text-sm text-card-foreground">
              <div data-slot="attachment-media" aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-sm bg-muted text-muted-foreground">
                <FileIcon size={16} />
              </div>
              <div data-slot="attachment-content" className="min-w-0 max-w-full flex-1">
                <span data-slot="attachment-title" className="block wrap-anywhere font-medium">{file.name}</span>
                <span data-slot="attachment-description" className="block text-xs text-muted-foreground tabular-nums">{formatFileSize(file.size)}</span>
              </div>
              <div data-slot="attachment-actions" className="flex shrink-0 items-center justify-center gap-1">
                {onPreview && <Button data-slot="attachment-preview" variant="ghost" size="icon-xs" aria-label={previewLabel(file)}
                  className="pointer-coarse:size-11" disabled={disabled} onClick={(event) => onPreview(file, event.currentTarget)}>
                  <Eye aria-hidden="true" />
                </Button>}
                <Button data-slot="attachment-action" variant="ghost" size="icon-xs" aria-label={removeLabel(file)} disabled={disabled}
                  className="pointer-coarse:size-11"
                  onClick={() => { update(files.filter((_, position) => position !== index)); trigger.current?.focus(); }}>
                  <X aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div role="status" className="empty:absolute">
        {rejected.length > 0 && <FieldError id={errorId} match className="text-destructive-foreground">
          {rejected.map((entry, index) => <p key={`${index}:${entry.file.name}`} className="wrap-anywhere">{rejectionLabel(entry)}</p>)}
        </FieldError>}
      </div>
    </Field>
  );
}
