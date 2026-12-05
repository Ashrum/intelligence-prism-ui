import { useId, useMemo, useRef, useState } from "react";
import {
  Button, DatePicker, Editable, Field, FieldLabel, Input, NumberField, NumberFieldDecrement, NumberFieldGroup,
  NumberFieldIncrement, NumberFieldInput, ResizableHandle, ResizablePanel, ResizablePanelGroup, TagsInput, Toggle,
  ToggleGroup, ToggleGroupItem, VirtualList,
  type ResizablePanelHandle, type VirtualListHandle, type VirtualListScrollSnapshot,
} from "@ole/ui";
import { DemoSection } from "./demo-section";
import { SandboxControls } from "./gallery-sandbox";
import "./b-stage-preview.css";
import "./resizable-specimen.css";

const initialRows = Array.from({ length: 500 }, (_, index) => index + 1);
const rowKey = (id: number) => id;

export function VirtualListDemo() {
  return <DemoSection id="virtual-list" title="Virtual list"><VirtualListStage /></DemoSection>;
}

function VirtualListStage() {
  const [rows, setRows] = useState(initialRows);
  const [query, setQuery] = useState("");
  const [atBottom, setAtBottom] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [version, setVersion] = useState(0);
  const savedScroll = useRef<VirtualListScrollSnapshot>(undefined);
  const list = useRef<VirtualListHandle>(null);
  const visible = useMemo(() => query ? rows.filter((row) => `Row ${row}`.toLowerCase().includes(query.toLowerCase())) : rows, [query, rows]);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onClick={() => list.current?.scrollToBottom()}>Go to bottom</Button>
        <Button size="sm" onClick={() => setRows((current) => [...current, current.length + 1])}>Append row</Button>
        <span className="text-ui-hint text-muted-foreground">{atBottom ? "At bottom" : "Reading above bottom"}</span>
      </div>
      <SandboxControls>
        <Toggle size="sm" pressed={expanded} onPressedChange={setExpanded}>Expand last row</Toggle>
        <Button size="sm" variant="ghost" onClick={() => {
          savedScroll.current = list.current?.getScrollSnapshot();
          setVersion((current) => current + 1);
        }}>Remount and restore</Button>
      </SandboxControls>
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
    </>
  );
}

const minPanelSize = 24;
const initialPanelSize = 45;
const maxPanelSize = 100 - minPanelSize;
const panelPresets = [50, 65, 35];

export function ResizablePanelsDemo() {
  return <DemoSection id="resizable-panels" title="Resizable panels"><ResizablePanelsStage /></DemoSection>;
}

export function ResizablePanelsStage() {
  const id = useId();
  const primaryId = `${id}-primary`;
  const firstPanel = useRef<ResizablePanelHandle>(null);
  const [percentage, setPercentage] = useState(initialPanelSize);
  const collapsed = percentage === 0;
  const selectedPreset = panelPresets.find((preset) => Math.abs(percentage - preset) < 0.01);

  return (
    <>
      <ResizablePanelGroup className="h-32 rounded-lg border bg-card text-card-foreground" onLayoutChange={(layout) => {
        const size = layout[primaryId];
        if (size !== undefined) setPercentage(size);
      }}>
        <ResizablePanel id={primaryId} panelRef={firstPanel} collapsible
          defaultSize={`${initialPanelSize}%`} minSize={`${minPanelSize}%`}>
          <p className="p-3 text-ui-body">First panel</p>
        </ResizablePanel>
        <ResizableHandle withHandle className="resizable-specimen-handle"
          aria-label="Resize first panel" aria-valuetext={`${percentage}%`} />
        <ResizablePanel id={`${id}-secondary`} minSize={`${minPanelSize}%`}>
          <p className="p-3 text-ui-body">Second panel</p>
        </ResizablePanel>
      </ResizablePanelGroup>
      <div className="flex flex-wrap items-end gap-(--ole-inline-gap)">
        <Field disabled={collapsed}>
          <FieldLabel>First panel width (%)</FieldLabel>
          <NumberField id={`${id}-percentage`} value={percentage} min={collapsed ? 0 : minPanelSize}
            max={maxPanelSize} step="any" format={{ maximumFractionDigits: 3 }}
            className="max-w-44" onValueCommitted={(value) => {
              if (value !== null) firstPanel.current?.resize(`${value}%`);
            }}>
            <NumberFieldGroup>
              <NumberFieldDecrement className="border-0 bg-muted" aria-label="Decrease first panel width" />
              <NumberFieldInput className="border-0" onKeyDown={(event) => {
                if (event.key !== "Enter" || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
                event.preventDefault();
                // NumberField commits typed text on blur, including locale parsing and clamping.
                const input = event.currentTarget;
                input.blur();
                input.focus({ preventScroll: true });
              }} />
              <NumberFieldIncrement className="border-0 bg-muted" aria-label="Increase first panel width" />
            </NumberFieldGroup>
          </NumberField>
        </Field>
        <Button variant="secondary" aria-controls={primaryId} aria-expanded={!collapsed}
          onClick={() => collapsed ? firstPanel.current?.expand() : firstPanel.current?.collapse()}>
          {collapsed ? "Expand first panel" : "Collapse first panel"}
        </Button>
        <ToggleGroup size="sm" className="b-stage-segmented" aria-label="Panel width presets" multiple={false}
          value={selectedPreset === undefined ? [] : [String(selectedPreset)]}
          onValueChange={([next]) => { if (next) firstPanel.current?.resize(`${next}%`); }}>
          {panelPresets.map((preset) => (
            <ToggleGroupItem key={preset} value={String(preset)} className="b-stage-segment" aria-controls={primaryId}>
              {preset}/{100 - preset}
            </ToggleGroupItem>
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
    </>
  );
}

export function DatePickerDemo() {
  return <DemoSection id="date-picker" title="Date picker">
    <div className="flex flex-wrap gap-2">
      <DatePicker label="Single date" />
      <DatePicker mode="range" label="Date range" />
    </div>
  </DemoSection>;
}

export function EditableDemo() {
  return <DemoSection id="editable" title="Editable">
    <Editable label="Display text" defaultValue="Sample text" className="max-w-sm" />
  </DemoSection>;
}

export function TagsInputDemo() {
  return <DemoSection id="tags-input" title="Tags input"><TagsInputStage /></DemoSection>;
}

export function TagsInputStage() {
  return <TagsInput label="Tags" defaultValue={["Blue", "Green"]} maxTags={5} delimiters={[",", "，"]}
    placeholder="输入标签，按回车或逗号添加" className="max-w-lg" />;
}
