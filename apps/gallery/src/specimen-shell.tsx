import { categoryHref as libraryGroupHref, shareSpecimenUrl } from "./gallery-routes";
import {
  Badge, Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
  Button, Popover, PopoverPopup, PopoverTitle, PopoverTrigger, ScrollArea, Tabs, TabsList, TabsPanel, TabsTab,
} from "@ole/ui";
import { ArrowLeft, Check, Copy, Maximize2, PanelRight, RotateCcw, X } from "lucide-react";
import { lazy, Suspense, useCallback, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { agentEvidenceExample, catalogSpecimenExample, type GalleryExample } from "./gallery-catalog";
import { EmbeddedSpecimenStage, type GalleryDisplay } from "./gallery-embedded";
import { featuredSpecimen, registeredSpecimens } from "./gallery-featured";
import { ExampleDetails } from "./gallery-index";
import { GalleryLoading } from "./gallery-loading";
import { useEmbeddedPresetHost, usePresetAvailability } from "./gallery-presets";
import { GalleryTooltip } from "./gallery-tooltip";
import StagePreview from "./b-stage-preview";
import { isStageSpecimen } from "./b-stage-routes";
import { galleryHref, galleryRouteGroups, goldenSpecimenId, previewHref, type GalleryEntry } from "./gallery-routes";
import { GallerySelect } from "./gallery-select";
import { SpecimenShowcaseMount } from "./showcase-frame";
import { specimenProfiles } from "./specimen-profiles";
import source from "./layout-fixtures.tsx?scene-source";
import "./specimen-shell.css";

const CodeBlock = lazy(() => import("./specimen-code-block"));

const viewportPresets = {
  auto: "跟随宽度",
  tablet: "平板 768 px",
  mobile: "手机 390 px",
};

const smallStageTool = "text-muted-foreground hover:text-foreground focus-visible:text-foreground";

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

const evidenceExample = `import { Button } from "@ole/ui";
import { EvidencePopover } from "@ole/ui/ai";

<EvidencePopover open={canRead && previewOpen}
  onOpenChange={(open) => setPreviewOpen(canRead && open)}>
  {canRead && <>
    <EvidencePopover.Trigger>
      {selectedPageLabel}
    </EvidencePopover.Trigger>
    <EvidencePopover.Content title={source.name} description={selectedPageLabel}>
      <Button size="sm" onClick={openSource}>打开原文</Button>
    </EvidencePopover.Content>
  </>}
</EvidencePopover>`;

function SpecimenCodeExample({ example }: { example: GalleryExample }) {
  const [copy, setCopy] = useState<"copied" | "manual">();
  const teaching = example.id === goldenSpecimenId;
  const evidence = example === agentEvidenceExample;
  const snippet = teaching ? receiptExample : evidence ? evidenceExample
    : [
      specimenImport(example.exports, example.exportModule ?? "@ole/ui"),
      specimenImport(example.aiExports, "@ole/ui/ai"),
      specimenImport(example.subjectExports, "@ole/subject-tools"),
    ].filter(Boolean).join("\n");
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
    <h2>{teaching ? "收到回执后更新草稿" : evidence ? "打开获权的证据预览" : "导入"}</h2>
    <div className="specimen-code rounded-lg border border-border/80">
      <div className="specimen-code-header">
        <span>{teaching ? "TypeScript" : "TSX"}</span>
        <Button size="sm" variant="ghost" className={smallStageTool} onClick={() => void copyImports(snippet)}>复制代码</Button>
      </div>
      <Suspense fallback={<GalleryLoading label="正在加载代码…" />}>
        <CodeBlock code={snippet} className="rounded-none border-0 bg-card"
          highlighted={<span className="specimen-code-text whitespace-pre-wrap wrap-anywhere">{snippet}</span>} />
      </Suspense>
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
    {registeredSpecimens.filter(item => item.parent === entry.canonicalId).map(item =>
      <div key={item.canonicalId}><dt>兼容入口</dt><dd>
        <a href={`?view=specimen#${item.canonicalId}`}>#{item.galleryNumber} {item.title}</a>
      </dd></div>)}
  </dl>;
}

type SpecimenShellProps = GalleryDisplay & {
  entry: GalleryEntry;
  renderHomeSample: (entry: GalleryEntry, standalone?: boolean) => ReactNode;
};

export function SpecimenShell({ entry, theme, density, renderHomeSample }: SpecimenShellProps) {
  const { canonicalId: id } = entry;
  const showStage = isStageSpecimen(id);
  const example = showStage ? catalogSpecimenExample(entry.example) : entry.example;
  const featured = featuredSpecimen(id);
  const layout = featured ? "wide" : specimenProfiles[id]?.layout ?? "wide";
  const category = galleryRouteGroups.find(({ id }) => id === entry.asset.group);
  const isAgentGroup = entry.asset.group === "agent-components" || entry.asset.group === "agent-flows";
  const categoryHref = featured ? libraryGroupHref(featured.id, new URL(window.location.href))
    : isAgentGroup ? galleryHref("?view=library&group=agent")
    : category ? galleryHref(`?view=library#${category.anchor}`) : undefined;
  const inspectorId = useId();
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [copyResult, setCopyResult] = useState<{ href: string; result: "copied" | "manual" }>();
  const inspectorTrigger = useRef<HTMLButtonElement>(null);
  const copy = copyResult?.href === window.location.href ? copyResult.result : undefined;
  const copyTarget = showStage ? "预设链接" : "样例链接";

  async function copyLink() {
    const href = window.location.href;
    try {
      await navigator.clipboard.writeText(shareSpecimenUrl(id, new URL(href)));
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
      trigger={<Button size="sm" variant="ghost" className="text-xs" aria-label={`复制${copyTarget}`} onClick={() => void copyLink()} />}>
      {copy === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      <span className="b-stage-action-label specimen-copy-label">{copy === "copied" ? "已复制链接" : `复制${copyTarget}`}</span>
    </GalleryTooltip>
    <Button ref={inspectorTrigger} size="sm" variant={inspectorOpen ? "secondary" : "ghost"} className="text-xs"
      aria-expanded={inspectorOpen} aria-controls={inspectorId}
      onClick={() => setInspectorOpen((open) => !open)}>
      <PanelRight aria-hidden="true" />检定面板
    </Button>
    <span className={copy === "manual" ? "specimen-copy-status specimen-copy-feedback" : "sr-only"} role="status">
      {copy === "copied" ? `已复制当前${copyTarget}。` : copy === "manual" ? `请从地址栏复制当前${copyTarget}。` : ""}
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
      <TabsList variant="underline" size="sm" aria-label="单品资料"
        className="specimen-inspector-tablist w-full flex-wrap justify-start">
        <TabsTab value="usage" className="grow-0">使用方式</TabsTab>
        <TabsTab value="sources" className="grow-0" aria-label="公开 API 与来源">API 与来源</TabsTab>
        <TabsTab value="acceptance" className="grow-0">验收信息</TabsTab>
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

  return <section id={entry.flowAnchor} className="specimen-shell" data-specimen-id={id} data-specimen-layout={layout}
    data-engineering-stage="" aria-labelledby="specimen-title" tabIndex={-1}>
    <header className="specimen-detail-header" data-specimen-caption="" data-visual-scope="chrome">
      <Breadcrumb aria-label="样例所在位置">
        <BreadcrumbList className="specimen-detail-crumbs">
          <BreadcrumbItem><BreadcrumbLink href={categoryHref ?? galleryHref()} className="gap-1.5">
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
          <h1 id="specimen-title" tabIndex={-1} className="specimen-title">{featured?.title ?? example.label}</h1>
          <p className="specimen-purpose">{featured?.description ?? example.action}</p>
        </div>
        <Badge size="sm" variant="outline" data-typography-role="metadata" className="specimen-detail-api font-mono text-muted-foreground">
          {featured?.api ?? `@ole/ui@${source.uiVersion}`}
        </Badge>
      </div>
    </header>
    {showStage ? <StagePreview id={id} standaloneLink detail={{ theme, actions, inspector, inspectorOpen }} /> :
      <LegacySpecimenStage entry={entry} theme={theme} density={density} renderHomeSample={renderHomeSample}
        layout={layout} actions={actions} inspector={inspector} inspectorOpen={inspectorOpen} />}
  </section>;
}

function LegacySpecimenStage({ entry, theme, density, renderHomeSample, layout, actions, inspector, inspectorOpen }: SpecimenShellProps & {
  layout: string;
  actions: ReactNode;
  inspector: ReactNode;
  inspectorOpen: boolean;
}) {
  const { canonicalId } = entry;
  const profile = specimenProfiles[canonicalId];
  const stageMode = profile?.stageMode ?? "auto";
  const inline = entry.kind === "sample";
  const [viewport, setViewport] = useState<keyof typeof viewportPresets>("auto");
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [generation, setGeneration] = useState(0);
  const inlineReset = useRef<(() => void) | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const legacyPresetsButton = useRef<HTMLButtonElement>(null);
  const embeddedPresets = useEmbeddedPresetHost(frame, legacyPresetsButton, !inline, generation);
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

  const manualPresets = (inlinePresetAvailable || embeddedPresets.available) && (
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

  return <div className="b-stage specimen-stage-group" data-specimen-framed-stage=""
    data-visual-scope="stage" data-specimen-stage="" data-stage-mode={stageMode} data-stage-layout={layout}
    data-specimen-viewport={viewport} data-stage-inline-debug={profile?.inlineDebug || undefined} data-inspector-open={inspectorOpen}>
    <div className="b-stage-control-row" data-visual-scope="chrome" data-specimen-toolbar="" role="group" aria-label="单品工具栏">
      <div className="b-stage-controls">
        {manualPresets}
        <GallerySelect label="视口预设" size="sm" options={viewportPresets} value={viewport} onValueChange={setViewport} />
      </div>
      <div className="b-stage-tools" role="group" aria-label="样例设置">
        <Button size="sm" variant="ghost" className={`text-xs ${smallStageTool}`} onClick={reset}>
          <RotateCcw aria-hidden="true" />重置
        </Button>
        <GalleryTooltip description="在新窗口打开独立预览"
          trigger={<Button size="sm" variant="ghost" className="text-xs" aria-label="在新窗口打开独立预览"
            render={<a href={standaloneHref} target="_blank" rel="noopener noreferrer" />} />}>
          <Maximize2 aria-hidden="true" /><span className="b-stage-action-label">独立预览</span>
        </GalleryTooltip>
        {actions}
      </div>
    </div>
    <div className="specimen-stage">
      <div className="specimen-viewport rounded-lg border border-border/80 bg-card" data-specimen-body="" key={generation}>
        {inline ? <SpecimenShowcaseMount.Provider value={inlineMount}>
          {renderHomeSample(entry, true)}
        </SpecimenShowcaseMount.Provider> : <EmbeddedSpecimenStage entry={entry} theme={theme} density={density} frame={frame} />}
      </div>
    </div>
    {inspector}
  </div>;
}
