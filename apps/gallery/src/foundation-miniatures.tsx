import { PrismRulerShell, Stepper } from "@ole/ui";
import { PanelLeft } from "lucide-react";
import "./ruler-specimen.css";

export function ColorMiniature() {
  return <div className="grid w-52 grid-cols-3 overflow-hidden rounded-md border border-border text-left">
    {[
      ["曜蓝", "var(--ole-action-ai-bg)", "var(--ole-action-ai-fg)"],
      ["曜紫红", "var(--ole-accent-magenta-solid-bg)", "var(--ole-accent-magenta-solid-fg)"],
      ["青柠绿", "var(--ole-accent-lime-badge-bg)", "var(--ole-accent-lime-badge-fg)"],
    ].map(([name, backgroundColor, color]) =>
      <span key={name} className="flex h-16 items-end p-2 text-xs font-semibold" style={{ backgroundColor, color }}>{name}</span>)}
  </div>;
}

export function RulerMiniature() {
  return <div className="ruler-specimen grid w-full max-w-64 grid-cols-[auto_1fr] overflow-hidden rounded-md border border-border bg-background text-left text-xs" aria-hidden="true">
    <div className="row-span-2 bg-muted px-2 py-2.5 text-muted-foreground"><PanelLeft size={14} /></div>
    <div className="px-3 py-1.5 font-medium">智能批阅</div>
    <div className="relative bg-muted/30 pb-3 pe-2 ps-7 pt-6 [--ruler-specimen-track:var(--ole-spacing-16)]">
      <PrismRulerShell appearance="paper" maxWidth="none" data-workbench-content-ruler="" />
      <strong>批阅任务</strong>
      <p className="mt-1 text-muted-foreground">一次函数单元测验</p>
    </div>
  </div>;
}

export function StepperMiniature() {
  return <div className="w-full max-w-72"><Stepper presentation="track" label="批阅准备" value="check" steps={[
    { id: "class", label: "班级", state: "done" },
    { id: "check", label: "校验" },
    { id: "result", label: "结果" },
  ]} /></div>;
}
