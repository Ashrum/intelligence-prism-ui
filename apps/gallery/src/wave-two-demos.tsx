import { Fragment, useMemo, useRef, useState } from "react";
import {
  Alert, AlertDescription, Button, DatePicker, Editable, Field, FieldLabel, FileUpload, Input, NumberField, NumberFieldDecrement, NumberFieldGroup,
  NumberFieldIncrement, NumberFieldInput, ResizableHandle, ResizablePanel, ResizablePanelGroup, TagsInput, Toggle,
  ToggleGroup, ToggleGroupItem, ToggleGroupSeparator, VirtualList,
  type ResizablePanelHandle, type VirtualListHandle, type VirtualListScrollSnapshot,
} from "@ole/ui";
import { GripVertical } from "lucide-react";
import { DemoSection } from "./demo-section";

const initialRows = Array.from({ length: 500 }, (_, index) => index + 1);
const rowKey = (id: number) => id;

function VirtualListDemo() {
  const [rows, setRows] = useState(initialRows);
  const [query, setQuery] = useState("");
  const [atBottom, setAtBottom] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [version, setVersion] = useState(0);
  const savedScroll = useRef<VirtualListScrollSnapshot>(undefined);
  const list = useRef<VirtualListHandle>(null);
  const visible = useMemo(() => query ? rows.filter((row) => `Row ${row}`.toLowerCase().includes(query.toLowerCase())) : rows, [query, rows]);

  return (
    <DemoSection id="virtual-list" title="Virtual list">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onClick={() => list.current?.scrollToBottom()}>Go to bottom</Button>
        <Button size="sm" onClick={() => setRows((current) => [...current, current.length + 1])}>Append row</Button>
        <Toggle size="sm" pressed={expanded} onPressedChange={setExpanded}>Expand last row</Toggle>
        <Button size="sm" variant="ghost" onClick={() => {
          savedScroll.current = list.current?.getScrollSnapshot();
          setVersion((current) => current + 1);
        }}>Remount and restore</Button>
        <span className="text-ui-hint text-muted-foreground">{atBottom ? "At bottom" : "Reading above bottom"}</span>
      </div>
      <VirtualList
        key={version}
        ref={list}
        role="region"
        aria-label="Virtual rows"
        className="h-64 rounded-lg border bg-card text-card-foreground [scrollbar-color:var(--ole-border-control)_transparent] [scrollbar-width:thin]"
        items={visible}
        estimateSize={42}
        overscan={5}
        followBottom
        getItemKey={rowKey}
        initialScrollSnapshot={savedScroll.current}
        onBottomAnchorChange={setAtBottom}
        stickyHeader={(
          <div className="border-b p-2">
            <Input
              type="search" size="sm" variant="subtle" aria-label="Search rows" placeholder="Search rows" value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                list.current?.restoreScrollOffset(0);
              }}
            />
          </div>
        )}
        renderItem={(row) => (
          <div className="border-b px-3 py-2.5 text-ui-body">
            <span className="font-medium tabular-nums">Row {row}</span>
            {row % 7 === 0 && <p className="text-muted-foreground">This row has an additional line.</p>}
            {expanded && row === rows.at(-1) && <p className="py-6 text-muted-foreground">This row grew after it was rendered.</p>}
          </div>
        )}
      />
      {!visible.length && <p className="text-ui-hint text-muted-foreground">No matching rows.</p>}
    </DemoSection>
  );
}

const minPanelSize = 24;
const initialPanelSize = 45;
const maxPanelSize = 100 - minPanelSize;
const panelPresets = [50, 65, 35];

function ResizablePanelsDemo() {
  const firstPanel = useRef<ResizablePanelHandle>(null);
  const [percentage, setPercentage] = useState(initialPanelSize);
  const collapsed = percentage === 0;
  const selectedPreset = panelPresets.find((preset) => Math.abs(percentage - preset) < 0.01);

  return (
    <DemoSection id="resizable-panels" title="Resizable panels">
      <ResizablePanelGroup className="h-32 rounded-lg border bg-card text-card-foreground" onLayoutChange={(layout) => {
        const size = layout["gallery-primary"];
        if (size !== undefined) setPercentage(size);
      }}>
        <ResizablePanel id="gallery-primary" panelRef={firstPanel} collapsible
          defaultSize={`${initialPanelSize}%`} minSize={`${minPanelSize}%`}>
          <p className="p-3 text-ui-body">First panel</p>
        </ResizablePanel>
        <ResizableHandle aria-label="Resize first panel" aria-valuetext={`${percentage}%`}>
          <span className="pointer-events-none absolute z-10 grid size-4 place-items-center rounded-sm border bg-card" aria-hidden="true">
            <GripVertical size={12} />
          </span>
        </ResizableHandle>
        <ResizablePanel id="gallery-secondary" minSize={`${minPanelSize}%`}>
          <p className="p-3 text-ui-body">Second panel</p>
        </ResizablePanel>
      </ResizablePanelGroup>
      <div className="flex flex-wrap items-end gap-(--ole-inline-gap)">
        <Field disabled={collapsed}>
          <FieldLabel>First panel width (%)</FieldLabel>
          <NumberField id="gallery-panel-percentage" value={percentage} min={collapsed ? 0 : minPanelSize}
            max={maxPanelSize} step="any" format={{ maximumFractionDigits: 3 }}
            className="max-w-44" onValueCommitted={(value) => {
              if (value !== null) firstPanel.current?.resize(`${value}%`);
            }}>
            <NumberFieldGroup>
              <NumberFieldDecrement aria-label="Decrease first panel width" />
              <NumberFieldInput onKeyDown={(event) => {
                if (event.key !== "Enter" || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
                event.preventDefault();
                // NumberField commits typed text on blur, including locale parsing and clamping.
                const input = event.currentTarget;
                input.blur();
                input.focus({ preventScroll: true });
              }} />
              <NumberFieldIncrement aria-label="Increase first panel width" />
            </NumberFieldGroup>
          </NumberField>
        </Field>
        <Button variant="secondary" aria-controls="gallery-primary" aria-expanded={!collapsed}
          onClick={() => collapsed ? firstPanel.current?.expand() : firstPanel.current?.collapse()}>
          {collapsed ? "Expand first panel" : "Collapse first panel"}
        </Button>
        <ToggleGroup variant="outline" aria-label="Panel width presets" multiple={false}
          value={selectedPreset === undefined ? [] : [String(selectedPreset)]}
          onValueChange={([next]) => { if (next) firstPanel.current?.resize(`${next}%`); }}>
          {panelPresets.map((preset, index) => (
            <Fragment key={preset}>
              {index > 0 && <ToggleGroupSeparator />}
              <ToggleGroupItem value={String(preset)} aria-controls="gallery-primary">{preset}/{100 - preset}</ToggleGroupItem>
            </Fragment>
          ))}
        </ToggleGroup>
      </div>
      <output className="text-ui-hint text-muted-foreground empty:hidden">
        {collapsed && "First panel collapsed."}
        {percentage === minPanelSize && `Minimum expanded width reached (${minPanelSize}%).`}
        {percentage === maxPanelSize && `Maximum width reached (${maxPanelSize}%).`}
      </output>
      <p className="text-ui-hint text-muted-foreground">
        Arrow keys resize by 5 percentage points, or 1 with Shift. Home and End reach the limits.
        Press Enter or double-click the separator to reset.
      </p>
    </DemoSection>
  );
}

function UploadFeedbackDemo() {
  const [files, setFiles] = useState<File[]>([]);
  const [result, setResult] = useState<"idle" | "duplicate" | "failed" | "completed">("idle");

  function updateFiles(next: File[]) {
    const identities = new Set<string>();
    const unique = next.filter((file) => {
      const identity = JSON.stringify([file.name, file.size, file.lastModified]);
      if (identities.has(identity)) return false;
      identities.add(identity);
      return true;
    });
    setFiles(unique);
    setResult(unique.length === next.length ? "idle" : "duplicate");
  }

  return (
    <DemoSection id="file-upload" title="File picker">
      <div className="grid max-w-lg gap-(--ole-inline-gap)" lang="zh">
        <FileUpload accept=".txt,image/*" maxSize={2 * 1024 * 1024} value={files} onValueChange={updateFiles}
          label="选择文件" queueLabel="已选文件" hint="文本或图片，每份最高 2 MiB。"
          removeLabel={(file) => `移除 ${file.name}`}
          rejectionLabel={({ file, reason }) => `${file.name} · ${reason === "size" ? "文件超过 2 MiB" : "文件类型不支持"}`} />
        <Button size="sm" variant={result === "failed" ? "outline" : "secondary"} disabled={files.length === 0} className="justify-self-start"
          onClick={() => setResult(result === "failed" ? "completed" : "failed")}>
          {result === "failed" ? "重试示例处理" : "模拟文件处理"}
        </Button>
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
    </DemoSection>
  );
}

export function WaveTwoDemos() {
  return (
    <>
      <VirtualListDemo />
      <ResizablePanelsDemo />
      <DemoSection id="date-picker" title="Date picker">
        <div className="flex flex-wrap gap-2">
          <DatePicker label="Single date" />
          <DatePicker mode="range" label="Date range" />
        </div>
      </DemoSection>
      <DemoSection id="editable" title="Editable">
        <Editable label="Display text" defaultValue="Sample text" className="max-w-sm" />
      </DemoSection>
      <DemoSection id="tags-input" title="Tags input">
        <TagsInput label="Tags" defaultValue={["Blue", "Green"]} maxTags={5} delimiters={[",", "，"]}
          placeholder="输入标签，按回车或逗号添加" className="max-w-lg" />
      </DemoSection>
      <UploadFeedbackDemo />
    </>
  );
}
