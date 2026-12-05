import { Button, Kbd, Toolbar, ToolbarButton, ToolbarSeparator, Tooltip, TooltipPopup, TooltipProvider, TooltipTrigger } from "@ole/ui";
import { BookOpen, ListChecks, Maximize, MoveHorizontal, Scan, StickyNote } from "lucide-react";
import { useEffect, useId, useState, type ComponentProps, type ReactNode } from "react";
import coordinateImage from "./fixtures/coordinate-example.png";

type TooltipPreset = "icon-short" | "grouped" | "keyboard";
type TriggerProps = Pick<ComponentProps<typeof TooltipTrigger>, "id" | "aria-describedby" | "onPointerEnter" | "onFocus">;
type StageProps = { previewOnMount: boolean };
const demonstrationDuration = 2200;

function ResourcePreview({ preset, previewOnMount, initialTool, title, filename, tools, children, footer }: StageProps & {
  preset: TooltipPreset; initialTool: string; title: string; filename: string;
  tools: (triggerProps: (tool: string) => TriggerProps) => ReactNode; children: ReactNode; footer: ReactNode;
}) {
  const id = useId();
  const popupId = `${id}-tooltip`;
  const initialTriggerId = `${id}-${initialTool}`;
  const [popup, setPopup] = useState({ open: previewOnMount, triggerId: initialTriggerId, demonstrating: previewOnMount });

  useEffect(() => {
    if (!popup.demonstrating) return;

    const timeout = window.setTimeout(() => {
      setPopup((current) => current === popup ? { ...current, open: false, demonstrating: false } : current);
    }, demonstrationDuration);
    return () => window.clearTimeout(timeout);
  }, [popup]);

  function takeOverDemonstration(triggerId: string) {
    setPopup((current) => current.demonstrating && current.triggerId === triggerId
      ? { ...current, demonstrating: false }
      : current);
  }

  function triggerProps(tool: string): TriggerProps {
    const triggerId = `${id}-${tool}`;
    return {
      id: triggerId,
      "aria-describedby": popup.open && popup.triggerId === triggerId ? popupId : undefined,
      onPointerEnter: (event) => { if (event.pointerType !== "touch") takeOverDemonstration(triggerId); },
      onFocus: (event) => { if (event.currentTarget.matches(":focus-visible")) takeOverDemonstration(triggerId); },
    };
  }

  return (
    <Tooltip<string> open={popup.open} triggerId={popup.triggerId}
      onOpenChange={(open, { trigger }) => setPopup((current) => ({ open, triggerId: trigger?.id ?? current.triggerId, demonstrating: false }))}>
      {({ payload }) => (
        <>
          <section aria-labelledby={`${id}-title`} data-stage-specimen="" data-visual-scope="component" data-tooltip-specimen={preset}
            className="mx-auto w-full min-w-0 max-w-xl rounded-(--ole-radius-floating) border border-border bg-card text-card-foreground">
            <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="grid min-w-0 gap-0.5">
                <h3 id={`${id}-title`} className="text-item-title font-semibold">{title}</h3>
                <p className="text-ui-meta break-all text-muted-foreground">{filename}</p>
              </div>
              {tools(triggerProps)}
            </header>
            {children}
            <footer className="flex flex-wrap items-center justify-between gap-2 rounded-b-[inherit] border-t border-border px-4 py-1.5 text-ui-meta text-muted-foreground">
              {footer}
              <Button size="xs" variant="ghost" onClick={() => setPopup({ open: true, triggerId: initialTriggerId, demonstrating: true })}>
                演示提示
              </Button>
            </footer>
          </section>
          {/* Skip the coordinate transition from the Positioner's measuring origin. */}
          <TooltipPopup id={popupId} role="tooltip" side="bottom" sideOffset={6}
            portalProps={{ className: "[&>[data-slot=tooltip-positioner]]:transition-none" }}>{payload}</TooltipPopup>
        </>
      )}
    </Tooltip>
  );
}

function ImageTipStage({ previewOnMount }: StageProps) {
  const [original, setOriginal] = useState(false);
  const previewId = useId();

  return (
    <ResourcePreview preset="icon-short" previewOnMount={previewOnMount} initialTool="original" title="课堂图片" filename="一次函数坐标图.png"
      tools={(triggerProps) => <TooltipTrigger {...triggerProps("original")}
        render={<Button size="icon-sm" variant="outline" aria-label="原始大小"
        aria-controls={previewId} aria-pressed={original} onClick={() => setOriginal((value) => !value)} />}
        payload={original ? "适应预览区" : "按原始大小查看"}>
        <Scan aria-hidden="true" />
      </TooltipTrigger>}
      footer={<p role="status">{original ? "原始大小 · 480 × 240 像素" : "适合窗口"}</p>}>
      <div id={previewId} role="region" aria-label="坐标图预览" tabIndex={original ? 0 : undefined}
        data-image-size={original ? "original" : "fit"}
        className="grid min-h-48 min-w-0 items-center overflow-auto border-t border-border bg-muted p-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
        <img src={coordinateImage} alt="坐标平面上的上升直线经过 A、B、C 三点。"
          width={original ? 480 : 360} height={original ? 240 : 180}
          className={`mx-auto h-auto rounded-md ${original ? "max-w-none" : "max-w-full"}`} />
      </div>
    </ResourcePreview>
  );
}

function Handout({ children }: { children?: ReactNode }) {
  return (
    <>
      <h4 className="border-b border-border pb-2 text-item-title font-semibold">一次函数课堂练习</h4>
      <p className="mt-3">直线经过（0，2）和（3，8）两点。</p>
      <p className="mt-1">求这条直线的斜率。</p>
      {children}
    </>
  );
}

function GroupedTipsStage({ previewOnMount }: StageProps) {
  const [fitWidth, setFitWidth] = useState(false);
  const [notes, setNotes] = useState(false);
  const previewId = useId();
  const notesId = useId();

  return (
    <ResourcePreview preset="grouped" previewOnMount={previewOnMount} initialTool="width" title="讲义预览" filename="一次函数课堂练习.pdf"
      tools={(triggerProps) => (
        <Toolbar aria-label="讲义预览工具" className="gap-1 rounded-lg border-border">
          <TooltipTrigger {...triggerProps("page")} render={<ToolbarButton render={<Button variant="ghost" size="icon-sm" />}
            aria-label="显示整页" aria-pressed={!fitWidth} aria-controls={previewId} onClick={() => setFitWidth(false)} />}
            payload="完整显示这一页讲义">
            <Maximize aria-hidden="true" />
          </TooltipTrigger>
          <TooltipTrigger {...triggerProps("width")} render={<ToolbarButton render={<Button variant="ghost" size="icon-sm" />}
            aria-label="适合宽度" aria-pressed={fitWidth} aria-controls={previewId} onClick={() => setFitWidth(true)} />}
            payload="将讲义铺满预览宽度">
            <MoveHorizontal aria-hidden="true" />
          </TooltipTrigger>
          <ToolbarSeparator orientation="vertical" />
          <TooltipTrigger {...triggerProps("notes")} render={<ToolbarButton render={<Button variant="ghost" size="icon-sm" />}
            aria-label="课堂讲解" aria-pressed={notes} aria-controls={notesId} onClick={() => setNotes((value) => !value)} />}
            payload={notes ? "隐藏课堂讲解" : "显示课堂讲解"}>
            <StickyNote aria-hidden="true" />
          </TooltipTrigger>
        </Toolbar>
      )}
      footer={<p role="status">{fitWidth ? "适合宽度" : "整页"} · {notes ? "显示讲解" : "隐藏讲解"}</p>}>
      <div className="min-w-0 border-t border-border bg-muted p-4">
        <article id={previewId} data-document-fit={fitWidth ? "width" : "page"} data-ole-context="paperForcedLight"
          className={`mx-auto w-full rounded-md border border-border bg-background p-4 text-ui-body leading-relaxed text-foreground ${fitWidth ? "" : "max-w-xs"}`}>
          <Handout>
            <p id={notesId} hidden={!notes} className="mt-3 border-s-2 border-border ps-3 text-muted-foreground">
              课堂讲解：斜率是函数值改变量与横坐标改变量之比。
            </p>
          </Handout>
        </article>
      </div>
    </ResourcePreview>
  );
}

function KeyboardTipsStage({ previewOnMount }: StageProps) {
  const [hint, setHint] = useState(false);
  const [answer, setAnswer] = useState(false);
  const hintId = useId();
  const answerId = useId();

  return (
    <ResourcePreview preset="keyboard" previewOnMount={previewOnMount} initialTool="hint" title="备课讲义" filename="一次函数课堂练习.pdf"
      tools={(triggerProps) => (
        <div className="flex flex-wrap gap-2">
          <TooltipTrigger {...triggerProps("hint")} render={<Button size="sm" variant="outline" aria-pressed={hint} aria-controls={hintId}
            onClick={() => setHint((value) => !value)} />} payload="查看求斜率的第一步">
            <BookOpen aria-hidden="true" />解题提示
          </TooltipTrigger>
          <TooltipTrigger {...triggerProps("answer")} render={<Button size="sm" variant="outline" aria-pressed={answer} aria-controls={answerId}
            onClick={() => setAnswer((value) => !value)} />} payload="核对斜率计算结果">
            <ListChecks aria-hidden="true" />参考答案
          </TooltipTrigger>
        </div>
      )}
      footer={<p><Kbd>Tab</Kbd> 查看提示，<Kbd>Esc</Kbd> 关闭，<Kbd>Enter</Kbd> 执行。</p>}>
      <div className="min-w-0 border-t border-border bg-muted p-4">
        <article data-ole-context="paperForcedLight"
          className="mx-auto max-w-sm rounded-md border border-border bg-background p-4 text-ui-body leading-relaxed text-foreground">
          <Handout>
            <div aria-live="polite">
              <p id={hintId} hidden={!hint} className="mt-3 border-s-2 border-border ps-3 text-muted-foreground">
                解题提示：先分别求出两点横坐标和纵坐标的差。
              </p>
              <p id={answerId} hidden={!answer} className="mt-3 border-s-2 border-border ps-3 text-muted-foreground">
                参考答案：斜率为 2。
              </p>
            </div>
          </Handout>
        </article>
      </div>
    </ResourcePreview>
  );
}

export default function TooltipSpecimen({ state, previewOnMount = true }: { state: string; previewOnMount?: boolean }) {
  const Stage = state === "grouped" ? GroupedTipsStage : state === "keyboard" ? KeyboardTipsStage : ImageTipStage;

  return <TooltipProvider><Stage previewOnMount={previewOnMount} /></TooltipProvider>;
}
