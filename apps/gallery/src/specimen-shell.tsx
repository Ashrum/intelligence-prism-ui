import {
  Badge, Button, Popover, PopoverPopup, PopoverTitle, PopoverTrigger, Tabs, TabsList, TabsPanel, TabsTab,
  ToggleGroup, ToggleGroupItem,
} from "@ole/ui";
import { CodeBlock } from "@ole/ui/ai";
import { Maximize2, RotateCcw } from "lucide-react";
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import type { GalleryExample } from "./gallery-catalog";
import { EmbeddedSpecimenStage, type GalleryDisplay } from "./gallery-embedded";
import { ExampleDetails } from "./gallery-index";
import { useEmbeddedPresetHost, usePresetAvailability } from "./gallery-presets";
import StagePreview from "./b-stage-preview";
import { isStageId } from "./b-stage-routes";
import { goldenSpecimenId, legacyHrefForEntry, previewHref, type GalleryEntry } from "./gallery-routes";
import { GallerySelect } from "./gallery-select";
import { SpecimenShowcaseMount } from "./showcase-frame";
import { specimenProfiles } from "./specimen-profiles";
import {
  TeachingInputPresetControls, isTeachingInputScene, teachingInputScenes, useTeachingInputPresetHost,
} from "./teaching-input-presets";
import source from "./layout-fixtures.tsx?scene-source";
import "./specimen-shell.css";

const viewportPresets = {
  auto: "跟随宽度",
  tablet: "平板 768 px",
  mobile: "手机 390 px",
};

const smallStageTool = "text-muted-foreground hover:text-foreground focus-visible:text-foreground";
const toolbarButton = `specimen-tool ${smallStageTool}`;
const presetOption = "specimen-preset-choice rounded-(--ole-radius-pill) px-2 text-ui-meta text-muted-foreground hover:text-foreground focus-visible:text-foreground";
const presetBar = "specimen-preset-bar rounded-(--ole-radius-pill) border border-border/80 bg-card";
const docsTab = "text-[length:var(--specimen-docs-font-size)] sm:text-[length:var(--specimen-docs-font-size)] not-data-disabled:data-active:font-medium";

function specimenImport(names: readonly string[] | undefined, module: string) {
  if (!names?.length) return "";
  const imports = names.join(", ");
  if (imports.length < 40) return `import { ${imports} } from "${module}";`;
  const lines: string[] = [];
  let line = "";
  for (const name of names) {
    if (line && line.length + name.length > 55) {
      lines.push(line);
      line = "";
    }
    line += `${line ? " " : ""}${name},`;
  }
  lines.push(line);
  return `import {\n  ${lines.join("\n  ")}\n} from "${module}";`;
}

const receiptExample = `import {
  clearAcceptedComposerDraft,
} from "@ole/ui/ai";

// 收到提交回执后，按原提交标识核对草稿。
setDraft((current) =>
  clearAcceptedComposerDraft(
    current,
    request.identity,
    receipt,
    request.mode ? { mode: request.mode } : undefined,
  ),
);`;

function SpecimenCodeExample({ example }: { example: GalleryExample }) {
  const [copy, setCopy] = useState<"copied" | "manual">();
  const teaching = example.id === goldenSpecimenId;
  const snippet = teaching ? receiptExample : [specimenImport(example.exports, "@ole/ui"), specimenImport(example.aiExports, "@ole/ui/ai"), specimenImport(example.subjectExports, "@ole/subject-tools")]
    .filter(Boolean).join("\n");
  if (!snippet) return null;

  async function copyImports(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopy("copied");
    } catch {
      setCopy("manual");
    }
  }

  return <div className="specimen-imports" data-specimen-imports="">
    <h2>{teaching ? "收到回执后更新草稿" : "导入"}</h2>
    <div className="specimen-code rounded-lg border border-border/80">
      <div className="specimen-code-header">
        <span>{teaching ? "TypeScript" : "TSX"}</span>
        <Button size="sm" variant="ghost" className={smallStageTool} onClick={() => void copyImports(snippet)}>复制代码</Button>
      </div>
      <CodeBlock code={snippet} className="rounded-none border-0 bg-card"
        highlighted={<span className="specimen-code-text whitespace-pre-wrap wrap-anywhere">{snippet}</span>} />
    </div>
    <p role="status" className={copy ? "specimen-copy-status" : "sr-only"}>
      {copy === "copied" ? "已复制代码。" : copy === "manual" ? "请选择代码并手动复制。" : ""}
    </p>
  </div>;
}

export function SpecimenShell({ entry, theme, density, renderHomeSample }: GalleryDisplay & {
  entry: GalleryEntry;
  renderHomeSample: (entry: GalleryEntry, standalone?: boolean) => ReactNode;
}) {
  const { canonicalId, example } = entry;
  const profile = specimenProfiles[canonicalId];
  const layout = isStageId(canonicalId) ? "wide" : profile?.layout ?? "wide";
  const stageMode = profile?.stageMode ?? "auto";
  const golden = canonicalId === goldenSpecimenId;
  const inline = entry.kind === "sample";
  const [viewport, setViewport] = useState<keyof typeof viewportPresets>("auto");
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [generation, setGeneration] = useState(0);
  const inlineReset = useRef<(() => void) | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const legacyPresetsButton = useRef<HTMLButtonElement>(null);
  const presets = useTeachingInputPresetHost(frame, golden, generation);
  const embeddedPresets = useEmbeddedPresetHost(frame, legacyPresetsButton, !inline && !golden, generation);
  const standaloneHref = previewHref(canonicalId);
  // Keep the sample's one set of preset controls mounted while the popup is closed.
  const inlineHosts = useMemo(() => inline ? Array.from({ length: 2 }, () => {
    const host = document.createElement("div");
    host.className = "specimen-preset-actions";
    return host;
  }) : [], [inline]);
  const inlinePresetAvailable = usePresetAvailability(inlineHosts, inline);
  const attachInlinePresets = useCallback((node: HTMLDivElement | null) => {
    if (node) node.replaceChildren(...inlineHosts);
  }, [inlineHosts]);
  const inlineMount = useMemo(() => ({
    controlsHost: { current: inlineHosts[1] ?? null },
    staticControlsHost: inlineHosts[0] ?? null,
    reset: inlineReset,
  }), [inlineHosts]);

  function reset() {
    setViewport("auto");
    setPresetsOpen(false);
    if (inlineReset.current) inlineReset.current();
    else setGeneration((value) => value + 1);
  }

  const manualPresets = (golden || inlinePresetAvailable || embeddedPresets.available) && (
    <div className={golden ? undefined : presetBar} data-visual-scope="chrome" data-specimen-manual-presets=""
      data-specimen-presets={golden ? undefined : ""}>
      {(golden || inlinePresetAvailable) && <Popover open={presetsOpen} onOpenChange={setPresetsOpen}>
        <PopoverTrigger render={<Button size={golden ? "sm" : "xs"} variant={golden ? "outline" : "ghost"} />}>场景预置</PopoverTrigger>
        <PopoverPopup data-visual-scope="chrome" data-specimen-preset-popup="" align="start" className="specimen-preset-popup">
          <PopoverTitle className="text-ui-meta">场景预置</PopoverTitle>
          {golden ? (presets.state ? <div className="specimen-preset-actions">
            <TeachingInputPresetControls state={presets.state} onAction={(action) => {
              presets.onAction(action);
              if (typeof action !== "string" || action === "revise") setPresetsOpen(false);
            }} />
          </div> : <p className="specimen-preset-empty text-ui-meta" role="status">正在准备预置…</p>) : (
            <div ref={attachInlinePresets} />
          )}
        </PopoverPopup>
      </Popover>}
      {embeddedPresets.available && <Button ref={legacyPresetsButton} size="xs" variant="ghost"
        aria-expanded={embeddedPresets.open} onClick={embeddedPresets.toggle}>场景预置</Button>}
    </div>
  );

  const caption = <header className="specimen-caption" data-specimen-caption="" data-visual-scope="chrome">
      <div className="specimen-caption-text">
        <h1 id="specimen-title" tabIndex={-1} className="specimen-title">{example.label}</h1>
        <p className="specimen-purpose">{golden ? "回复教学澄清问题，保留附件草稿，并按原稿续发未送达的消息。" : example.action}</p>
      </div>
      <div className="specimen-caption-actions">
        <Badge size="sm" variant="outline" data-typography-role="metadata" className="font-mono text-muted-foreground">@ole/ui@{source.uiVersion}</Badge>
      </div>
    </header>;

  return <section id={entry.flowAnchor} className="specimen-shell" data-specimen-id={canonicalId} data-specimen-layout={layout}
    data-engineering-stage={isStageId(canonicalId) || undefined}
    aria-labelledby="specimen-title" tabIndex={-1}>
    {isStageId(canonicalId) && caption}
    {isStageId(canonicalId) ? <StagePreview id={canonicalId} standaloneLink /> : <div className="specimen-stage-group rounded-xl border border-border/60 bg-muted/45" data-specimen-framed-stage=""
      data-visual-scope="stage" data-specimen-stage="" data-stage-mode={stageMode} data-stage-layout={layout}
      data-specimen-viewport={viewport} data-stage-inline-debug={profile?.inlineDebug || undefined}>
      <div className="specimen-toolbar" data-visual-scope="chrome" data-specimen-toolbar="" role="group" aria-label="单品工具栏">
        <GallerySelect label="视口预设" size="sm" options={viewportPresets} value={viewport} onValueChange={setViewport}
          triggerClassName={`border-transparent bg-transparent px-1.5 text-ui-meta sm:text-ui-meta ${toolbarButton}`} />
        <Button size="xs" variant="ghost" className={toolbarButton} aria-label="重置" title="重置" onClick={reset}>
          <RotateCcw aria-hidden="true" className="size-3.5" strokeWidth={1.5} />
        </Button>
        <Button size="xs" variant="ghost" className={toolbarButton} aria-label="在新窗口打开独立预览" title="独立预览"
          render={<a href={standaloneHref} target="_blank" rel="noopener noreferrer" />}>
          <Maximize2 aria-hidden="true" className="size-3.5" strokeWidth={1.5} />
        </Button>
      </div>
      <div className="specimen-stage">
        <div className="specimen-viewport rounded-lg border border-border/80 bg-card" data-specimen-body="" key={generation}>
          {inline ? <SpecimenShowcaseMount.Provider value={inlineMount}>
            {renderHomeSample(entry, true)}
          </SpecimenShowcaseMount.Provider> : <EmbeddedSpecimenStage entry={entry} theme={theme} density={density} frame={frame} />}
        </div>
      </div>
      {golden ? <div className={presetBar} data-visual-scope="chrome" data-specimen-presets="">
        <ToggleGroup aria-label="教学输入场景" size="sm" multiple={false}
          disabled={!presets.state} value={[presets.state?.scene ?? "default"]} onValueChange={([scene]) => {
            if (isTeachingInputScene(scene)) presets.onAction({ scene });
          }}>
          {Object.entries(teachingInputScenes).map(([scene, label]) => (
            <ToggleGroupItem key={scene} value={scene} className={presetOption}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div> : manualPresets}
    </div>}

    {!isStageId(canonicalId) && caption}

    <div className="specimen-docs" data-visual-scope="chrome" data-specimen-docs="">
      <Tabs defaultValue="sources" className="gap-(--ole-spacing-20) sm:gap-(--ole-spacing-24)">
        <div className="specimen-docs-tabs">
          <TabsList variant="underline" size="sm" aria-label="单品资料" className="data-[orientation=horizontal]:border-b-0">
            <TabsTab value="sources" className={docsTab}>公开 API 与来源</TabsTab>
            <TabsTab value="acceptance" className={docsTab}>验收信息</TabsTab>
          </TabsList>
        </div>
        <TabsPanel value="sources" className="specimen-docs-panel focus-visible:ring-2 focus-visible:ring-ring">
          <SpecimenCodeExample example={example} />
          <ExampleDetails example={example} fixture={entry.kind === "fixture"} specimen />
        </TabsPanel>
        <TabsPanel value="acceptance" className="specimen-docs-panel focus-visible:ring-2 focus-visible:ring-ring">
          {golden && !isStageId(canonicalId) && manualPresets}
          <dl className="specimen-metadata">
            <div><dt>成熟度</dt><dd>未登记</dd></div>
            <div><dt>业务验收</dt><dd>未验证</dd></div>
            {source.revision && <div><dt>组件仓源码</dt><dd><code>{source.revision}</code></dd></div>}
            {source.unbound && <div><dt>源码依据</dt><dd>{source.unbound}</dd></div>}
            <div><dt>原入口</dt><dd><a href={legacyHrefForEntry(entry)}>打开原样例</a></dd></div>
          </dl>
        </TabsPanel>
      </Tabs>
    </div>
  </section>;
}
