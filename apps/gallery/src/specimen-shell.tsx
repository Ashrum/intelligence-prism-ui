import { Badge, Button, Popover, PopoverPopup, PopoverTitle, PopoverTrigger, Tabs, TabsList, TabsPanel, TabsTab } from "@ole/ui";
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { EmbeddedSpecimenStage, type GalleryDisplay } from "./gallery-embedded";
import { ExampleDetails } from "./gallery-index";
import { useEmbeddedPresetHost, usePresetAvailability } from "./gallery-presets";
import { goldenSpecimenId, legacyHrefForEntry, previewHref, type GalleryEntry } from "./gallery-routes";
import { GallerySelect } from "./gallery-select";
import { SpecimenShowcaseMount } from "./showcase-frame";
import { specimenProfiles } from "./specimen-profiles";
import { TeachingInputPresetControls, useTeachingInputPresetHost } from "./teaching-input-presets";
import source from "./layout-fixtures.tsx?scene-source";
import "./specimen-shell.css";

const viewportPresets = {
  auto: "跟随宽度",
  tablet: "平板 768 px",
  mobile: "手机 390 px",
};

export function SpecimenShell({ entry, theme, density, renderHomeSample }: GalleryDisplay & {
  entry: GalleryEntry;
  renderHomeSample: (entry: GalleryEntry, standalone?: boolean) => ReactNode;
}) {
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

  return <section id={entry.flowAnchor} className="specimen-shell" data-specimen-id={canonicalId} data-specimen-layout={layout}
    aria-labelledby="specimen-title" tabIndex={-1}>
    <header className="specimen-header" data-visual-scope="chrome">
      <h1 id="specimen-title" className="specimen-title">{example.label}</h1>
      <p className="specimen-purpose">{example.action}</p>
      <div className="specimen-status">
        <Badge variant="outline">@ole/ui@{source.uiVersion}</Badge>
        <Badge variant="secondary">{example.fidelity ? "合成场景" : "Gallery 样例"}</Badge>
      </div>
    </header>

    <div className="specimen-stage-group">
      <div className="specimen-toolbar" data-visual-scope="chrome" data-specimen-toolbar="" role="group" aria-label="标本工具栏">
        <GallerySelect label="视口预设" size="sm" options={viewportPresets} value={viewport} onValueChange={setViewport} />
        {(golden || inlinePresetAvailable) && <Popover open={presetsOpen} onOpenChange={setPresetsOpen}>
          <PopoverTrigger render={<Button type="button" size="sm" variant="ghost" />}>场景预置</PopoverTrigger>
          <PopoverPopup data-visual-scope="chrome" data-specimen-presets="" align="start" className="specimen-preset-popup">
            <PopoverTitle className="text-ui-body">场景预置</PopoverTitle>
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
        {embeddedPresets.available && <Button ref={legacyPresetsButton} type="button" size="sm" variant="ghost"
          aria-expanded={embeddedPresets.open} onClick={embeddedPresets.toggle}>场景预置</Button>}
        <Button type="button" size="sm" variant="ghost" onClick={reset}>重置</Button>
        <Button size="sm" variant="ghost" render={<a href={previewHref(canonicalId)} target="_blank" rel="noopener noreferrer" />}>
          独立预览
        </Button>
      </div>
      <div className="specimen-stage" data-visual-scope="stage" data-specimen-stage="" data-stage-mode={stageMode}
        data-stage-layout={layout} data-specimen-viewport={viewport} data-stage-inline-debug={profile?.inlineDebug || undefined}>
        <div className="specimen-viewport" key={generation}>
          {inline ? <SpecimenShowcaseMount.Provider value={inlineMount}>
            {renderHomeSample(entry, true)}
          </SpecimenShowcaseMount.Provider> : <EmbeddedSpecimenStage entry={entry} theme={theme} density={density} frame={frame} />}
        </div>
      </div>
    </div>

    <footer className="specimen-footer" data-visual-scope="chrome">
      <Tabs defaultValue="sources">
        <TabsList variant="underline" size="sm" aria-label="标本资料">
          <TabsTab value="sources">公开 API 与来源</TabsTab>
          <TabsTab value="acceptance">验收信息</TabsTab>
        </TabsList>
        <TabsPanel value="sources" className="specimen-footer-panel">
          <ExampleDetails example={example} fixture={entry.kind === "fixture"} />
        </TabsPanel>
        <TabsPanel value="acceptance" className="specimen-footer-panel">
          <dl className="review-details">
            <div><dt>成熟度</dt><dd>未登记</dd></div>
            <div><dt>业务验收</dt><dd>未验证</dd></div>
            {source.revision && <div><dt>组件仓源码</dt><dd><code>{source.revision}</code></dd></div>}
            {source.unbound && <div><dt>源码依据</dt><dd>{source.unbound}</dd></div>}
            <div><dt>原入口</dt><dd><a href={legacyHrefForEntry(entry)}>打开原样例</a></dd></div>
          </dl>
        </TabsPanel>
      </Tabs>
    </footer>
  </section>;
}
