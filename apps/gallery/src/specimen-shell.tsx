import {
  Badge, Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
  Button, Popover, PopoverPopup, PopoverTitle, PopoverTrigger, RulerSheet, ScrollArea, Tabs, TabsList, TabsPanel, TabsTab, ToggleGroup, ToggleGroupItem,
} from "@ole/ui";
import { CodeBlock } from "@ole/ui/ai";
import { ArrowLeft, Check, Copy, Maximize2, PanelRight, RotateCcw, X } from "lucide-react";
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { agentSpecimenUsages } from "./gallery-agent-specimen-usages";
import { agentSpecimenPresetFor, agentSpecimenPresetMessage, applyAgentSpecimenState, readAgentSpecimenState } from "./gallery-agent-presets";
import { agentExperienceExamples, agentExperienceVariantFor, type GalleryExample } from "./gallery-catalog";
import { EmbeddedSpecimenStage, type GalleryDisplay } from "./gallery-embedded";
import { featuredSpecimen } from "./gallery-featured";
import { ExampleDetails } from "./gallery-index";
import { useEmbeddedPresetHost, usePresetAvailability } from "./gallery-presets";
import { GalleryTooltip } from "./gallery-tooltip";
import StagePreview from "./b-stage-preview";
import { isStageId, type StageBackground, type StageCanvasTheme } from "./b-stage-routes";
import {
  agentContractPath, agentExperienceHref, galleryHref, galleryRouteGroups, goldenSpecimenId, hasAgentExperienceVariant,
  isAgentExperienceVariant, previewHref, type GalleryEntry,
} from "./gallery-routes";
import { StageCanvasControls } from "./gallery-stage-canvas";
import { GallerySelect } from "./gallery-select";
import { SpecimenShowcaseMount } from "./showcase-frame";
import { specimenProfiles } from "./specimen-profiles";
import source from "./layout-fixtures.tsx?scene-source";
import "./specimen-shell.css";

const viewportPresets = {
  auto: "跟随宽度",
  tablet: "平板 768 px",
  mobile: "手机 390 px",
};

const smallStageTool = "text-muted-foreground hover:text-foreground focus-visible:text-foreground";
const toolbarButton = `specimen-tool ${smallStageTool}`;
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

function SpecimenCodeExample({ example, agentSpecimen }: { example: GalleryExample; agentSpecimen: boolean }) {
  const [copy, setCopy] = useState<"copied" | "manual">();
  const teaching = example.id === goldenSpecimenId;
  const usage = agentSpecimen ? agentSpecimenUsages[example.id] : undefined;
  const snippet = usage?.code ?? (teaching ? receiptExample
    : [specimenImport(example.exports, "@ole/ui"), specimenImport(example.aiExports, "@ole/ui/ai"), specimenImport(example.subjectExports, "@ole/subject-tools")]
      .filter(Boolean).join("\n"));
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
    <h2>{usage?.title ?? (teaching ? "收到回执后更新草稿" : "导入")}</h2>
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

function AcceptanceDetails({ entry }: { entry: GalleryEntry }) {
  return <dl className="specimen-metadata">
    <div><dt>成熟度</dt><dd>未登记</dd></div>
    <div><dt>业务验收</dt><dd>未验证</dd></div>
    {source.revision && <div><dt>组件仓源码</dt><dd><code>{source.revision}</code></dd></div>}
    {source.unbound && <div><dt>源码依据</dt><dd>{source.unbound}</dd></div>}
    <div><dt>样例标识</dt><dd><code>{entry.canonicalId}</code></dd></div>
  </dl>;
}

type SpecimenShellProps = GalleryDisplay & {
  entry: GalleryEntry;
  renderHomeSample: (entry: GalleryEntry, standalone?: boolean) => ReactNode;
};

export function SpecimenShell({ entry, theme, density, renderHomeSample }: SpecimenShellProps) {
  const { canonicalId: id } = entry;
  const featured = featuredSpecimen(id);
  const hasVariant = hasAgentExperienceVariant(id);
  const showingAgentExperience = isAgentExperienceVariant(id, new URLSearchParams(window.location.search));
  const agentSpecimen = showingAgentExperience || agentExperienceExamples.some((entry) => entry.id === id);
  const example = (showingAgentExperience ? agentExperienceVariantFor(id) : undefined) ?? entry.example;
  const caption = !hasVariant || showingAgentExperience ? featured : undefined;
  const layout = featured && isStageId(id) ? "wide" : specimenProfiles[id]?.layout ?? "wide";
  const category = galleryRouteGroups.find(({ id }) => id === entry.asset.group);
  const categoryHref = featured ? galleryHref(`?view=library&group=${featured.id}`)
    : category ? galleryHref(`?view=library#${category.anchor}`) : undefined;
  const returnHref = agentSpecimen && featured?.id === "agent" ? categoryHref ?? galleryHref() : galleryHref();
  const inspectorId = useId();
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [copyResult, setCopyResult] = useState<{ href: string; result: "copied" | "manual" }>();
  const inspectorTrigger = useRef<HTMLButtonElement>(null);
  const inspectorPanel = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (agentSpecimen && inspectorOpen) {
      inspectorPanel.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
    }
  }, [agentSpecimen, inspectorOpen]);
  const copy = copyResult?.href === window.location.href ? copyResult.result : undefined;
  const copyTarget = isStageId(id) || agentSpecimenPresetFor(id, new URLSearchParams(window.location.search)) ? "预设链接" : "样例链接";

  async function copyLink() {
    const href = window.location.href;
    try {
      await navigator.clipboard.writeText(href);
      setCopyResult({ href, result: "copied" });
    } catch {
      setCopyResult({ href, result: "manual" });
    }
  }

  function closeInspector() {
    setInspectorOpen(false);
    inspectorTrigger.current?.focus();
  }

  const actions = <>
    <GalleryTooltip description={copy === "copied" ? `已复制当前${copyTarget}` : `复制当前${copyTarget}`}
      trigger={<Button size="xs" variant="ghost" aria-label={`复制${copyTarget}`} onClick={() => void copyLink()} />}>
      {copy === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      <span className="b-stage-action-label specimen-copy-label">{copy === "copied" ? "已复制链接" : `复制${copyTarget}`}</span>
    </GalleryTooltip>
    <Button ref={inspectorTrigger} size="xs" variant={inspectorOpen ? "secondary" : "ghost"}
      aria-expanded={inspectorOpen} aria-controls={inspectorId}
      onClick={() => setInspectorOpen((open) => !open)}>
      <PanelRight aria-hidden="true" />检定面板
    </Button>
    <span className={copy === "manual" ? "specimen-copy-status specimen-copy-feedback" : "sr-only"} role="status">
      {copy === "copied" ? `已复制当前${copyTarget}。` : copy === "manual" ? `请从地址栏复制当前${copyTarget}。` : ""}
    </span>
  </>;

  const inspector = <aside ref={inspectorPanel} id={inspectorId} className="specimen-inspector" data-specimen-docs="" data-visual-scope="chrome"
    aria-label="检定面板" hidden={!inspectorOpen} onKeyDown={agentSpecimen ? (event) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      closeInspector();
    } : undefined}>
    <div className="specimen-inspector-heading">
      <h2>检定面板</h2>
      <Button size="icon-xs" variant="ghost" aria-label="收起检定面板" onClick={closeInspector}>
        <X aria-hidden="true" />
      </Button>
    </div>
    <Tabs defaultValue="usage" className="specimen-inspector-tabs">
      <TabsList variant="underline" size="sm" aria-label="单品资料" className="specimen-inspector-tablist">
        <TabsTab value="usage" className={docsTab}>使用方式</TabsTab>
        <TabsTab value="sources" className={docsTab} aria-label="公开 API 与来源">API 与来源</TabsTab>
        <TabsTab value="acceptance" className={docsTab}>验收信息</TabsTab>
      </TabsList>
      <TabsPanel value="usage" className="specimen-docs-panel specimen-inspector-panel focus-visible:ring-2 focus-visible:ring-ring">
        <dl className="specimen-metadata">
          <div><dt>交互说明</dt><dd>{example.action}</dd></div>
          <div><dt>可观察状态</dt><dd>{example.states}</dd></div>
          {example.extension && <div><dt>OLE 扩展</dt><dd>{example.extension}</dd></div>}
        </dl>
      </TabsPanel>
      <TabsPanel value="sources" className="specimen-inspector-source-panel focus-visible:ring-2 focus-visible:ring-ring">
        <ScrollArea>
          <div className="specimen-docs-panel specimen-inspector-panel">
            <SpecimenCodeExample example={example} agentSpecimen={agentSpecimen} />
            <ExampleDetails example={example} fixture={entry.kind === "fixture"} specimen />
          </div>
        </ScrollArea>
      </TabsPanel>
      <TabsPanel value="acceptance" className="specimen-docs-panel specimen-inspector-panel focus-visible:ring-2 focus-visible:ring-ring">
        <AcceptanceDetails entry={entry} />
      </TabsPanel>
    </Tabs>
  </aside>;

  const apiBadge = <Badge size="sm" variant="outline" data-typography-role="metadata" className="specimen-detail-api font-mono text-muted-foreground">
    {caption?.api ?? `@ole/ui@${source.uiVersion}`}
  </Badge>;

  return <section id={entry.flowAnchor} className="specimen-shell" data-specimen-id={id} data-specimen-layout={layout}
    data-agent-specimen={agentSpecimen ? "" : undefined}
    data-engineering-stage="" aria-labelledby="specimen-title" tabIndex={-1}>
    <header className="specimen-detail-header" data-specimen-caption="" data-visual-scope="chrome">
      <Breadcrumb aria-label="样例所在位置">
        <BreadcrumbList className="specimen-detail-crumbs">
          <BreadcrumbItem><BreadcrumbLink href={returnHref} className="gap-1.5">
            <ArrowLeft aria-hidden="true" className="size-3.5" />返回画廊
          </BreadcrumbLink></BreadcrumbItem>
          {categoryHref && <>
            <BreadcrumbSeparator />
            <BreadcrumbItem><BreadcrumbLink href={categoryHref}>{featured?.label ?? entry.group}</BreadcrumbLink></BreadcrumbItem>
          </>}
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbPage className="font-mono">{id}</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <div className="specimen-caption">
        <div className="specimen-caption-text">
          <h1 id="specimen-title" tabIndex={-1} className="specimen-title">{caption?.title ?? example.label}</h1>
          <p className="specimen-purpose">{caption?.description ?? example.action}</p>
        </div>
        {hasVariant || id === goldenSpecimenId ? <div className="specimen-agent-caption-actions">
          {apiBadge}
          {hasVariant && <Button size="xs" variant="outline" render={<a href={agentExperienceHref(id, !showingAgentExperience)} />}>
            {showingAgentExperience ? "切回原样例" : "打开通用变体"}
          </Button>}
          {id === goldenSpecimenId && <Button size="xs" variant="outline" render={<a href={galleryHref(agentContractPath)} />}>
            打开 Agent 对话
          </Button>}
        </div> : apiBadge}
      </div>
    </header>
    {isStageId(id) ? <StagePreview id={id} standaloneLink detail={{ theme, actions, inspector, inspectorOpen }} /> :
      <LegacySpecimenStage key={showingAgentExperience ? "agent" : "original"} entry={entry} theme={theme} density={density} renderHomeSample={renderHomeSample}
        layout={layout} actions={actions} inspector={inspector} inspectorOpen={inspectorOpen} agentSpecimen={agentSpecimen} />}
  </section>;
}

function LegacySpecimenStage({ entry, theme, density, renderHomeSample, layout, actions, inspector, inspectorOpen, agentSpecimen }: SpecimenShellProps & {
  layout: string;
  actions: ReactNode;
  inspector: ReactNode;
  inspectorOpen: boolean;
  agentSpecimen: boolean;
}) {
  const { canonicalId } = entry;
  const profile = specimenProfiles[canonicalId];
  const stageMode = agentSpecimen && canonicalId === "ai-inline-citation" ? "auto" : profile?.stageMode ?? "auto";
  const inline = entry.kind === "sample";
  const [viewport, setViewport] = useState<keyof typeof viewportPresets>("auto");
  const [background, setBackground] = useState<StageBackground>("ruler");
  const [canvasTheme, setCanvasTheme] = useState<StageCanvasTheme>("auto");
  const specimenViewport = useRef<HTMLDivElement>(null);
  const stageTheme = canvasTheme === "auto" ? theme : canvasTheme;
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [generation, setGeneration] = useState(0);
  const inlineReset = useRef<(() => void) | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const legacyPresetsButton = useRef<HTMLButtonElement>(null);
  const embeddedPresets = useEmbeddedPresetHost(frame, legacyPresetsButton, !inline, generation,
    agentSpecimen ? canonicalId : undefined);
  const standaloneHref = previewHref(canonicalId);
  const params = new URLSearchParams(window.location.search);
  const agentPreset = agentSpecimen && agentSpecimenPresetFor(canonicalId, params);
  const directAgentPresets = agentPreset && Object.keys(agentPreset.options).length <= 4;
  const activeAgentState = agentPreset ? readAgentSpecimenState(canonicalId, params) ?? agentPreset.initial : undefined;

  function selectAgentState(state: string) {
    if (!applyAgentSpecimenState(canonicalId, state)) return;
    frame.current?.contentWindow?.postMessage({
      type: agentSpecimenPresetMessage, id: canonicalId, state,
    }, window.location.origin);
  }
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
    setBackground("ruler");
    setCanvasTheme("auto");
    setPresetsOpen(false);
    if (agentPreset) applyAgentSpecimenState(canonicalId, agentPreset.initial);
    if (inlineReset.current) inlineReset.current();
    else setGeneration((value) => value + 1);
  }

  const manualPresets = !agentPreset && (inlinePresetAvailable || embeddedPresets.available) && (
    <div data-specimen-manual-presets="" data-specimen-presets="">
      {inlinePresetAvailable && <Popover open={presetsOpen} onOpenChange={setPresetsOpen}>
        <PopoverTrigger render={<Button size="xs" variant="ghost" />}>场景预置</PopoverTrigger>
        <PopoverPopup data-visual-scope="chrome" data-specimen-preset-popup="" align="start" className="specimen-preset-popup">
          <PopoverTitle className="text-ui-meta">场景预置</PopoverTitle>
          <div ref={attachInlinePresets} />
        </PopoverPopup>
      </Popover>}
      {embeddedPresets.available && <Button ref={legacyPresetsButton} size="xs" variant="ghost"
        aria-expanded={embeddedPresets.open} onClick={embeddedPresets.toggle}>场景预置</Button>}
    </div>
  );

  const stage = <div className="specimen-stage">
    <div ref={specimenViewport} className="specimen-viewport rounded-lg border border-border/80 bg-card"
      data-specimen-body="" key={generation}>
      {inline ? <SpecimenShowcaseMount.Provider value={inlineMount}>
        {renderHomeSample(entry, true)}
      </SpecimenShowcaseMount.Provider> : <EmbeddedSpecimenStage entry={entry} theme={stageTheme} density={density} frame={frame} />}
    </div>
  </div>;

  return <div className="b-stage specimen-stage-group" data-specimen-framed-stage=""
    data-visual-scope="stage" data-specimen-stage="" data-stage-mode={stageMode} data-stage-layout={layout}
    data-specimen-viewport={viewport} data-stage-inline-debug={profile?.inlineDebug || undefined} data-inspector-open={inspectorOpen}>
    <div className="b-stage-control-row" data-visual-scope="chrome" data-specimen-toolbar="" role="group" aria-label="单品工具栏">
      <div className="b-stage-controls">
        {manualPresets}
        {agentPreset && embeddedPresets.agentReady && (directAgentPresets
          ? <ToggleGroup size="sm" aria-label={agentPreset.label} className="b-stage-segmented"
              data-specimen-presets="" value={activeAgentState ? [activeAgentState] : []}
              onValueChange={([value]) => { if (value) selectAgentState(value); }}>
              {Object.entries(agentPreset.options).map(([value, label]) =>
                <ToggleGroupItem key={value} value={value} data-preset={value} className="b-stage-segment">{label}</ToggleGroupItem>)}
            </ToggleGroup>
          : <div data-specimen-presets=""><GallerySelect<string> size="sm" label={agentPreset.label}
              options={agentPreset.options} value={activeAgentState} onValueChange={selectAgentState} /></div>)}
        <GallerySelect label="视口预设" size="sm" options={viewportPresets} value={viewport} onValueChange={setViewport} />
        {agentSpecimen && <div className="b-stage-view-options" role="group" aria-label="画布设置">
          <StageCanvasControls background={background} onBackgroundChange={setBackground} theme={canvasTheme} onThemeChange={setCanvasTheme} />
        </div>}
      </div>
      <div className="b-stage-tools" role="group" aria-label="样例设置">
        <Button size="xs" variant="ghost" className={toolbarButton} onClick={reset}>
          <RotateCcw aria-hidden="true" />重置
        </Button>
        <GalleryTooltip description="在新窗口打开独立预览"
          trigger={<Button size="xs" variant="ghost" aria-label="在新窗口打开独立预览"
            render={<a href={standaloneHref} target="_blank" rel="noopener noreferrer" />} />}>
          <Maximize2 aria-hidden="true" /><span className="b-stage-action-label">独立预览</span>
        </GalleryTooltip>
        {actions}
      </div>
    </div>
    {agentSpecimen ? <RulerSheet className="b-stage-sheet specimen-agent-sheet" specimenRef={specimenViewport}
      showReadout={background === "ruler"} data-stage-background={background}
      data-ole-context={stageTheme} data-prism-theme={stageTheme}>{stage}</RulerSheet> : stage}
    {inspector}
  </div>;
}
