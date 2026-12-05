import { Button, RulerSheet, ToggleGroup, ToggleGroupItem } from "@ole/ui";
import { lazy, Suspense, useRef, useState, useSyncExternalStore } from "react";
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

export default function StagePreview({ id, standaloneLink = false }: { id: StageId; standaloneLink?: boolean }) {
  const href = useSyncExternalStore(subscribeToGalleryLocation, galleryLocationHref);
  const url = new URL(href);
  const { state, width } = stageOptions(id, url);
  const [generation, setGeneration] = useState(0);
  const specimen = useRef<HTMLDivElement>(null);
  const Scene = scenes[id];
  function navigate(nextState: string, nextWidth: StageWidth) {
    const next = stageOptionsUrl(url, id, nextState, nextWidth);
    if (next.href === href) return;
    history.pushState(history.state, "", next);
    window.dispatchEvent(new CustomEvent(galleryLocationChange, { detail: { focusOwner: "control" } }));
  }
  return <div className="b-stage" data-specimen-stage="" data-visual-scope="stage">
    <div className="b-stage-control-row" data-visual-scope="chrome">
      <ToggleGroup aria-label="场景预设" size="sm" value={[state]}
        onValueChange={([value]) => { if (value) navigate(value, width); }}>
        {Object.entries(stageStates[id]).map(([value, label]) =>
          <ToggleGroupItem key={value} value={value} data-preset={value}>{label}</ToggleGroupItem>)}
      </ToggleGroup>
      <div className="b-stage-tools" data-specimen-toolbar="" role="group" aria-label="样例设置">
        <GallerySelect label="视口宽度" size="sm" options={widths} value={width} onValueChange={(value) => navigate(state, value)} />
        <Button size="xs" variant="ghost" onClick={() => setGeneration((v) => v + 1)}>重置</Button>
        {standaloneLink && <Button size="xs" variant="ghost" render={<a href={previewHref(id)} target="_blank" rel="noreferrer" />}>独立预览</Button>}
      </div>
    </div>
    <RulerSheet specimenRef={specimen} className="b-stage-sheet">
      <div ref={specimen} className="b-stage-viewport" data-stage-width={width} data-stage-id={id}>
        <Suspense fallback={<p role="status">正在加载样例…</p>}>
          <div data-stage-state={state} data-visual-scope="component" key={state + generation}><Scene state={state} /></div>
        </Suspense>
      </div>
    </RulerSheet>
  </div>;
}
