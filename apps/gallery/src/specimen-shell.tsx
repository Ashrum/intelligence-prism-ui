import {
  Badge, Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
  Button, Popover, PopoverPopup, PopoverTitle, PopoverTrigger, ScrollArea, Tabs, TabsList, TabsPanel, TabsTab, ToggleGroup,
  ToggleGroupItem,
} from "@ole/ui";
import { CodeBlock } from "@ole/ui/ai";
import { ArrowLeft, Check, Copy, Maximize2, PanelRight, RotateCcw, X } from "lucide-react";
import { useCallback, useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { GalleryExample } from "./gallery-catalog";
import { EmbeddedSpecimenStage, type GalleryDisplay } from "./gallery-embedded";
import { featuredSpecimen, type FeaturedSpecimen } from "./gallery-featured";
import { ExampleDetails } from "./gallery-index";
import { useEmbeddedPresetHost, usePresetAvailability } from "./gallery-presets";
import { GalleryTooltip } from "./gallery-tooltip";
import StagePreview from "./b-stage-preview";
import { galleryHref, goldenSpecimenId, legacyHrefForEntry, previewHref, type GalleryEntry } from "./gallery-routes";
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

function AcceptanceDetails({ entry }: { entry: GalleryEntry }) {
  return <dl className="specimen-metadata">
    <div><dt>成熟度</dt><dd>未登记</dd></div>
    <div><dt>业务验收</dt><dd>未验证</dd></div>
    {source.revision && <div><dt>组件仓源码</dt><dd><code>{source.revision}</code></dd></div>}
    {source.unbound && <div><dt>源码依据</dt><dd>{source.unbound}</dd></div>}
    <div><dt>原入口</dt><dd><a href={legacyHrefForEntry(entry)}>打开原样例</a></dd></div>
  </dl>;
}

function StageSpecimen({ featured, entry, theme, backHref }: {
  featured: FeaturedSpecimen;
  entry: GalleryEntry;
  theme: GalleryDisplay["theme"];
  backHref: string;
}) {
  const { example } = entry;
  const { canonicalId: id, title, label, api, description } = featured;
  const inspectorId = useId();
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [copyResult, setCopyResult] = useState<{ href: string; result: "copied" | "manual" }>();
  const inspectorTrigger = useRef<HTMLButtonElement>(null);
  const copy = copyResult?.href === window.location.href ? copyResult.result : undefined;

  async function copyPreset() {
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
    <GalleryTooltip description={copy === "copied" ? "已复制当前预设链接" : "复制当前预设链接"}
      trigger={<Button size="xs" variant="ghost" aria-label="复制预设链接" onClick={() => void copyPreset()} />}>
      {copy === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      <span className="b-stage-action-label specimen-copy-label">{copy === "copied" ? "已复制链接" : "复制预设链接"}</span>
    </GalleryTooltip>
    <Button ref={inspectorTrigger} size="xs" variant={inspectorOpen ? "secondary" : "ghost"}
      aria-expanded={inspectorOpen} aria-controls={inspectorId}
      onClick={() => setInspectorOpen((open) => !open)}>
      <PanelRight aria-hidden="true" />检定面板
    </Button>
    <span className={copy === "manual" ? "specimen-copy-status specimen-copy-feedback" : "sr-only"} role="status">
      {copy === "copied" ? "已复制当前预设链接。" : copy === "manual" ? "请从地址栏复制当前预设链接。" : ""}
    </span>
  </>;

  const inspector = <aside id={inspectorId} className="specimen-inspector" data-specimen-docs="" data-visual-scope="chrome"
    aria-label="检定面板" hidden={!inspectorOpen}>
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
            <SpecimenCodeExample example={example} />
            <ExampleDetails example={example} fixture={entry.kind === "fixture"} specimen />
          </div>
        </ScrollArea>
      </TabsPanel>
      <TabsPanel value="acceptance" className="specimen-docs-panel specimen-inspector-panel focus-visible:ring-2 focus-visible:ring-ring">
        <AcceptanceDetails entry={entry} />
      </TabsPanel>
    </Tabs>
  </aside>;

  return <section id={entry.flowAnchor} className="specimen-shell" data-specimen-id={id} data-specimen-layout="wide"
    data-engineering-stage="" aria-labelledby="specimen-title" tabIndex={-1}>
    <header className="specimen-detail-header" data-specimen-caption="" data-visual-scope="chrome">
      <Breadcrumb aria-label="样例所在位置">
        <BreadcrumbList className="specimen-detail-crumbs">
          <BreadcrumbItem><BreadcrumbLink href={backHref} className="gap-1.5">
            <ArrowLeft aria-hidden="true" className="size-3.5" />返回画廊
          </BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>{label}</BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbPage className="font-mono">{id}</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <div className="specimen-caption">
        <div className="specimen-caption-text">
          <h1 id="specimen-title" tabIndex={-1} className="specimen-title">{title}</h1>
          <p className="specimen-purpose">{description}</p>
        </div>
        <Badge size="sm" variant="outline" data-typography-role="metadata" className="specimen-detail-api font-mono text-muted-foreground">
          {api}
        </Badge>
      </div>
    </header>
    <StagePreview id={id} standaloneLink detail={{ theme, actions, inspector, inspectorOpen }} />
  </section>;
}

type SpecimenShellProps = GalleryDisplay & {
  entry: GalleryEntry;
  renderHomeSample: (entry: GalleryEntry, standalone?: boolean) => ReactNode;
  backHref?: string;
};

export function SpecimenShell(props: SpecimenShellProps) {
  const { entry, theme, backHref = galleryHref() } = props;
  const featured = featuredSpecimen(entry.canonicalId);
  return featured
    ? <StageSpecimen featured={featured} entry={entry} theme={theme} backHref={backHref} />
    : <LegacySpecimen {...props} />;
}

function LegacySpecimen({ entry, theme, density, renderHomeSample }: SpecimenShellProps) {
  const { canonicalId, example } = entry;
  const profile = specimenProfiles[canonicalId];
  const layout = profile?.layout ?? "wide";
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
        <p className="specimen-purpose">{example.action}</p>
      </div>
      <div className="specimen-caption-actions">
        <Badge size="sm" variant="outline" data-typography-role="metadata" className="font-mono text-muted-foreground">@ole/ui@{source.uiVersion}</Badge>
      </div>
    </header>;

  return <section id={entry.flowAnchor} className="specimen-shell" data-specimen-id={canonicalId} data-specimen-layout={layout}
    aria-labelledby="specimen-title" tabIndex={-1}>
    <div className="specimen-stage-group rounded-xl border border-border/60 bg-muted/45" data-specimen-framed-stage=""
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
    </div>

    {caption}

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
          {golden && manualPresets}
          <AcceptanceDetails entry={entry} />
        </TabsPanel>
      </Tabs>
    </div>
  </section>;
}
