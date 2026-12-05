import { Button, PortalScope, RulerSheet, ToggleGroup, ToggleGroupItem, type OleContext } from "@ole/ui";
import { ExternalLink, RotateCcw } from "lucide-react";
import { lazy, Suspense, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { GallerySelect } from "./gallery-select";
import { GalleryTooltip } from "./gallery-tooltip";
import { galleryLocationChange, galleryLocationHref, previewHref, subscribeToGalleryLocation } from "./gallery-routes";
import { stageOptions, stageOptionsUrl, stageStates, type StageId, type StageWidth } from "./b-stage-routes";
import "./b-stage-preview.css";
import "./b-stage-ruler.css";

const scenes = {
  "date-picker": lazy(() => import("./b-stage-date")),
  "exam-stepper": lazy(() => import("./b-stage-exam")),
  "ai-teaching-input": lazy(() => import("./b-stage-teaching")),
};
const widths = { auto: "跟随画布", "720": "720 px", "960": "960 px" };
const backgrounds = { clean: "纯净", grid: "点阵", ruler: "标尺" } as const;
const canvasThemes = { auto: "跟随", light: "浅色", dark: "深色" } as const;

type StageDetail = {
  theme: Exclude<OleContext, "paperForcedLight">;
  actions: ReactNode;
  inspector: ReactNode;
  inspectorOpen: boolean;
};

export default function StagePreview({ id, standaloneLink = false, detail }: {
  id: StageId;
  standaloneLink?: boolean;
  detail?: StageDetail;
}) {
  const href = useSyncExternalStore(subscribeToGalleryLocation, galleryLocationHref);
  const url = new URL(href);
  const { state, width } = stageOptions(id, url);
  const [generation, setGeneration] = useState(0);
  const [background, setBackground] = useState<keyof typeof backgrounds>("ruler");
  const [canvasTheme, setCanvasTheme] = useState<keyof typeof canvasThemes>("auto");
  const viewport = useRef<HTMLDivElement>(null);
  const examDraftPreset = useRef<HTMLButtonElement>(null);
  const specimen = useMemo(() => ({
    // RulerSheet reads the current node after the lazy scene has mounted or changed.
    get current() {
      return viewport.current?.querySelector<HTMLElement>("[data-stage-specimen]") ?? null;
    },
  }), []);
  const Scene = scenes[id];
  const theme = canvasTheme === "auto" ? detail?.theme : canvasTheme;
  function navigate(nextState: string, nextWidth: StageWidth) {
    const next = stageOptionsUrl(url, id, nextState, nextWidth);
    if (next.href === href) return;
    history.pushState(history.state, "", next);
    window.dispatchEvent(new CustomEvent(galleryLocationChange, { detail: { focusOwner: "control" } }));
  }
  function reset() {
    if (detail) navigate(Object.keys(stageStates[id])[0]!, width);
    setGeneration((value) => value + 1);
  }
  function restartExam() {
    if (state !== "draft") navigate("draft", width);
    setGeneration((value) => value + 1);
    examDraftPreset.current?.focus();
  }

  const widthSetting = <GallerySelect label="视口宽度" size="sm" options={widths} value={width}
    onValueChange={(value) => navigate(state, value)} />;
  const sheet = <RulerSheet specimenRef={specimen}
    showReadout={!detail || background === "ruler"} className="b-stage-sheet"
    data-stage-background={detail ? background : undefined} data-stage-scene={id} data-ole-context={theme}>
    <div ref={viewport} className="b-stage-viewport" data-stage-width={width} data-stage-id={id}>
      <Suspense fallback={<p role="status">正在加载样例…</p>}>
        <div data-stage-state={state} data-visual-scope="component" key={state + generation}>
          <Scene state={state} onRestart={restartExam} />
        </div>
      </Suspense>
    </div>
  </RulerSheet>;

  return <div className="b-stage" data-specimen-stage="" data-visual-scope="stage"
    data-inspector-open={detail?.inspectorOpen}>
    <div className="b-stage-control-row" data-visual-scope="chrome" data-specimen-toolbar=""
      role="group" aria-label="预览画布工具栏">
      <div className="b-stage-controls">
        <ToggleGroup aria-label="场景预设" size="sm" className={detail ? "b-stage-segmented" : undefined} value={[state]}
          onValueChange={([value]) => { if (value) navigate(value, width); }}>
          {Object.entries(stageStates[id]).map(([value, label]) =>
            <ToggleGroupItem key={value} value={value} data-preset={value}
              ref={id === "exam-stepper" && value === "draft" ? examDraftPreset : undefined}
              className={detail ? "b-stage-segment" : undefined}>{label}</ToggleGroupItem>)}
        </ToggleGroup>
        {detail && <div className="b-stage-view-options" role="group" aria-label="画布设置">
          {widthSetting}
          <ToggleGroup aria-label="画布背景" size="sm" className="b-stage-segmented" value={[background]}
            onValueChange={([value]) => { if (value) setBackground(value as keyof typeof backgrounds); }}>
            {Object.entries(backgrounds).map(([value, label]) =>
              <ToggleGroupItem key={value} value={value} data-stage-bg={value} className="b-stage-segment">{label}</ToggleGroupItem>)}
          </ToggleGroup>
          <ToggleGroup aria-label="画布局部主题" size="sm" className="b-stage-segmented" value={[canvasTheme]}
            onValueChange={([value]) => { if (value) setCanvasTheme(value as keyof typeof canvasThemes); }}>
            {Object.entries(canvasThemes).map(([value, label]) =>
              <ToggleGroupItem key={value} value={value} data-canvas-theme-btn={value} className="b-stage-segment">{label}</ToggleGroupItem>)}
          </ToggleGroup>
        </div>}
      </div>
      <div className="b-stage-tools" role="group" aria-label="样例设置">
        {!detail && widthSetting}
        <Button size="xs" variant="ghost" onClick={reset}>
          {detail && <RotateCcw aria-hidden="true" />}重置
        </Button>
        {standaloneLink && (detail ? <GalleryTooltip description="在新窗口打开独立预览"
          trigger={<Button size="xs" variant="ghost" aria-label="独立预览"
            render={<a href={previewHref(id)} target="_blank" rel="noreferrer" />} />}>
          <ExternalLink aria-hidden="true" /><span className="b-stage-action-label">独立预览</span>
        </GalleryTooltip> : <Button size="xs" variant="ghost" render={<a href={previewHref(id)} target="_blank" rel="noreferrer" />}>
          独立预览
        </Button>)}
        {detail?.actions}
      </div>
    </div>
    {theme ? <PortalScope oleContext={theme}>{sheet}</PortalScope> : sheet}
    {detail?.inspector}
  </div>;
}
