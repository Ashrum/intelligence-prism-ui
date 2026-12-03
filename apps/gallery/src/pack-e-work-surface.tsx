import { useLayoutEffect, useRef, useState } from "react";
import {
  BasketTrigger, Button, DrawerChannelHost, Field, FieldLabel, Input, LeaveConfirmDialog, SplitReviewPane,
  ToggleGroup, ToggleGroupItem, useBasketDrawer, useLeaveGuard,
} from "@ole/ui";
import { InlineCitation, Message } from "@ole/ui/ai";
import { SandboxControls, useNextFrame, useSessionStorageEnabled } from "./gallery-sandbox";

const widths = ["1015", "1016", "1064", "1200"];
type View = "workspace" | "document" | "details" | "question";
const titles: Record<View, string> = {
  workspace: "本班学情与资源", document: "课堂练习 · V1", details: "练习对象与适用范围", question: "第一题 · 根据图像判断条件",
};
const preferenceKey = "ole-gallery-pack-e-secondary";
export function clearWorkSurfacePreference() {
  try { sessionStorage.removeItem(preferenceKey); }
  catch { /* Reset still clears the mounted preference when tab storage is disabled. */ }
}

function storedProportion() {
  try {
    const value = Number(sessionStorage.getItem(preferenceKey));
    return value > 0 && value < 100 ? value : undefined;
  } catch { return undefined; }
}

export function DocumentBasket({ portalReady, showcase = false }: { portalReady: boolean; showcase?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const persist = useSessionStorageEnabled();
  const nextFrame = useNextFrame();
  const [preset, setPreset] = useState(() => {
    const width = new URLSearchParams(location.search).get("reviewWidth");
    return width && widths.includes(width) ? width : "";
  });
  const [width, setWidth] = useState(0);
  const [split, setSplit] = useState<boolean | null>(null);
  const [stack, setStack] = useState<View[]>([]);
  const [percentage, setPercentage] = useState(() => persist ? storedProportion() : undefined);
  const [inBasket, setInBasket] = useState(false);
  const [note, setNote] = useState("");
  const [savedNote, setSavedNote] = useState("");
  const basket = useBasketDrawer({ title: "题篮" });
  const guard = useLeaveGuard();
  const heading = useRef<HTMLHeadingElement>(null);
  const citation = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const noteInput = useRef<HTMLInputElement>(null);
  const childAction = useRef<HTMLButtonElement>(null);
  const previousStack = useRef<View[]>([]);
  const origin = useRef<"citation" | "toolbar">("citation");
  const sequence = useRef(0);
  const navigating = useRef(false);
  const current = stack.at(-1);
  const mode = current ? split ? "split" : "secondary" : "primary";

  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    setSplit((previous) => {
      if (!current) return null;
      if (width >= (previous === false ? 1064 : 1016)) return true;
      return previous === null ? null : false;
    });
  }, [current, width]);

  function commit(next: number) {
    setPercentage(next);
    if (!persist) return;
    try { sessionStorage.setItem(preferenceKey, String(next)); }
    catch { /* The proportion still persists in the current fixture. */ }
  }

  function focusAfterRender(destination: () => HTMLElement | null) {
    nextFrame(() => destination()?.focus({ preventScroll: true }));
  }

  function navigate(next: View[], focus: "heading" | "child" | "origin") {
    const id = `gallery-surface-${++sequence.current}`;
    const target = next.at(-1) ?? "conversation";
    navigating.current = false;
    guard.request({
      id, target,
      read: () => ({
        intentId: id, target, valid: true,
        hosts: current ? [{
          id: "surface-note", objectId: current, dirty: note !== savedNote,
          discard: () => setNote(savedNote),
          save: () => setSavedNote(note),
          returnToEdit: () => noteInput.current?.focus(),
        }] : [],
      }),
      navigate: () => {
        if (stack.length && next.length === 0) previousStack.current = stack;
        navigating.current = true;
        setStack(next);
        focusAfterRender(() => focus === "heading" ? heading.current : focus === "child"
          ? childAction.current ?? heading.current : origin.current === "toolbar" ? opener.current : citation.current);
      },
    });
  }

  function openRoot(source: "citation" | "toolbar") {
    origin.current = source;
    navigate(source === "citation" ? ["document"] : previousStack.current.length ? previousStack.current : ["workspace"], "heading");
  }

  function deeper() {
    const next = current === "workspace" ? "document" : current === "document" ? "details" : "question";
    navigate(stack.length < 3 ? [...stack, next] : [...stack.slice(0, 2), next], "heading");
  }

  function back() {
    navigate(stack.slice(0, -1), stack.length === 1 ? "origin" : "child");
  }

  const secondaryMin = 480;
  const available = Math.max(width - 1, 1);
  const secondaryWidth = percentage === undefined ? 560 : available * percentage / 100;
  return <div className="grid min-w-0 gap-3">
    <header className="flex min-w-0 flex-wrap items-center justify-between gap-2">
      <div className="agent-controls">
        <SandboxControls>
          <ToggleGroup className="max-w-full flex-wrap" aria-label="分栏预设" variant="default" size="sm" multiple={false}
            value={preset ? [preset] : []} onValueChange={([next]) => setPreset(next ?? "")}>
            {widths.map((value) => <ToggleGroupItem key={value} value={value}>{value} px</ToggleGroupItem>)}
          </ToggleGroup>
        </SandboxControls>
        {mode === "split" && <>
          <Button size="sm" variant="outline" disabled={secondaryWidth >= available - 360 - 0.5} onClick={() => commit(100 * (available - 360) / available)}>较宽审阅面</Button>
          <Button size="sm" variant="outline" disabled={secondaryWidth <= secondaryMin + 0.5} onClick={() => commit(100 * secondaryMin / available)}>较窄审阅面</Button>
        </>}
      </div>
      <div className="agent-controls">
        {!showcase && <BasketTrigger label="题篮" count={inBasket ? 1 : 0} onClick={() => basket.onOpenChange(true)} />}
        <Button ref={opener} size="sm" variant="outline" aria-expanded={!!current} onClick={() => {
          if (current) {
            origin.current = "toolbar";
            navigate([], "origin");
          } else openRoot("toolbar");
        }}>{current ? "收起工作面" : "打开工作面"}</Button>
      </div>
    </header>
    <p className="text-sm text-muted-foreground tabular-nums" role="status">
      净宽 {width} px · {mode === "split" ? "并排审阅" : mode === "secondary" ? "工作面全幅" : "主对话独占"}{current && ` · 第 ${stack.length} 层`}
    </p>
    <div ref={host} data-review-width="" data-review-open={current ? "" : undefined}
      className="agent-scroll-stage agent-work-surface-stage"
      style={{ maxWidth: preset ? `calc(${preset}px + var(--fixture-scroll-frame-edges, 2 * var(--ole-border-width)))` : undefined }}>
      <SplitReviewPane mode={mode} secondaryPercentage={percentage} onSecondaryPercentageChange={commit}
        primary={<div className="agent-pane">
          <Message author="Agent">请先核对难度与知识点，再决定是否加入题篮。</Message>
          <InlineCitation ref={citation} className="w-fit" label="课堂练习 · v1" preview="固定版引用，包含三道课堂练习。"
            portalReady={portalReady} onOpen={() => openRoot("citation")} />
        </div>}
        secondary={current && <section className="agent-pane" aria-label="审阅文档">
          <header className="flex flex-wrap items-start justify-between gap-2">
            <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold">{titles[current]}</h2>
            <Button size="sm" variant="outline" onClick={back}>{stack.length > 1 ? "返回上一层" : "返回消息"}</Button>
          </header>
          {current === "workspace" && <p className="agent-reading">本周重点是读图、比较变化率、用两组数据说明判断。</p>}
          {current === "document" && <>
            <p className="agent-reading">第一题 · 判断两种解法各自适用的条件。</p>
            <Field><FieldLabel>审阅备注</FieldLabel><Input ref={noteInput} value={note} onChange={(event) => setNote(event.currentTarget.value)} /></Field>
            {!showcase && <Button size="sm" className="w-fit" disabled={inBasket} onClick={() => setInBasket(true)}>
              {inBasket ? "已加入题篮" : "加入题篮"}
            </Button>}
          </>}
          {current === "details" && <p className="agent-reading">适用于初二（2）班，覆盖一次函数的图像、截距和变化趋势。</p>}
          {current === "question" && <p className="agent-reading">比较图像上两点的坐标。写出横坐标增加时纵坐标的变化。</p>}
          {current !== "question" && <Button ref={childAction} size="sm" variant="outline" className="w-fit" onClick={deeper}>
            {current === "workspace" ? "查看课堂练习" : current === "document" ? "查看练习详情" : "查看第一题"}
          </Button>}
        </section>} />
    </div>
    <LeaveConfirmDialog hostLabel={() => "审阅备注"} finalFocus={() => navigating.current ? false : noteInput.current ?? heading.current} />
    {!showcase && <DrawerChannelHost closeLabel="关闭题篮" backLabel="返回" renderView={() => inBasket
      ? <p className="p-4">课堂练习 · V1，第一题</p>
      : <p className="p-4">题篮为空</p>} />}
  </div>;
}
