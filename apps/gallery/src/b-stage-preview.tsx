import { Button, PortalScope, RulerSheet, ToggleGroup, ToggleGroupItem, type OleContext } from "@ole/ui";
import { ExternalLink, RotateCcw } from "lucide-react";
import { lazy, Suspense, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { GallerySelect } from "./gallery-select";
import { galleryLocationChange, galleryLocationHref, previewHref, subscribeToGalleryLocation } from "./gallery-routes";
import { stageOptions, stageOptionsUrl, stageStates, type StageId, type StageWidth } from "./b-stage-routes";
import "./b-stage-preview.css";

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
  const specimen = useRef<HTMLDivElement>(null);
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

  const widthSetting = <GallerySelect label="视口宽度" size="sm" options={widths} value={width}
    onValueChange={(value) => navigate(state, value)} />;
  const sheet = <RulerSheet specimenRef={specimen} className="b-stage-sheet"
    data-stage-background={detail ? background : undefined} data-stage-scene={id} data-ole-context={theme}>
    <div ref={specimen} className="b-stage-viewport" data-stage-width={width} data-stage-id={id}>
      <Suspense fallback={<p role="status">正在加载样例…</p>}>
        <div data-stage-state={state} data-visual-scope="component" key={state + generation}><Scene state={state} /></div>
      </Suspense>
    </div>
  </RulerSheet>;

  return <div className="b-stage" data-specimen-stage="" data-visual-scope="stage"
    data-inspector-open={detail?.inspectorOpen}>
    <div className="b-stage-control-row" data-visual-scope="chrome" data-specimen-toolbar=""
      role="group" aria-label="预览画布工具栏">
      <div className="b-stage-controls">
        <ToggleGroup aria-label="场景预设" size="sm" variant={detail ? "outline" : undefined} value={[state]}
          onValueChange={([value]) => { if (value) navigate(value, width); }}>
          {Object.entries(stageStates[id]).map(([value, label]) =>
            <ToggleGroupItem key={value} value={value} data-preset={value}>{label}</ToggleGroupItem>)}
        </ToggleGroup>
        {detail && <>
          {widthSetting}
          <ToggleGroup aria-label="画布背景" size="sm" variant="outline" value={[background]}
            onValueChange={([value]) => { if (value) setBackground(value as keyof typeof backgrounds); }}>
            {Object.entries(backgrounds).map(([value, label]) =>
              <ToggleGroupItem key={value} value={value} data-stage-bg={value}>{label}</ToggleGroupItem>)}
          </ToggleGroup>
          <ToggleGroup aria-label="画布局部主题" size="sm" variant="outline" value={[canvasTheme]}
            onValueChange={([value]) => { if (value) setCanvasTheme(value as keyof typeof canvasThemes); }}>
            {Object.entries(canvasThemes).map(([value, label]) =>
              <ToggleGroupItem key={value} value={value} data-canvas-theme-btn={value}>{label}</ToggleGroupItem>)}
          </ToggleGroup>
        </>}
      </div>
      <div className="b-stage-tools" role="group" aria-label="样例设置">
        {!detail && widthSetting}
        <Button size="xs" variant="ghost" onClick={reset}>
          {detail && <RotateCcw aria-hidden="true" />}重置
        </Button>
        {standaloneLink && <Button size="xs" variant="ghost" render={<a href={previewHref(id)} target="_blank" rel="noreferrer" />}>
          {detail && <ExternalLink aria-hidden="true" />}独立预览
        </Button>}
        {detail?.actions}
      </div>
    </div>
    {theme ? <PortalScope oleContext={theme}>{sheet}</PortalScope> : sheet}
    {detail?.inspector}
  </div>;
}
