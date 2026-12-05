import { PrismRulerShell, Stepper } from "@ole/ui";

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
  return <div className="w-full max-w-60">
    <PrismRulerShell appearance="paper" maxWidth="100%">
      <div className="grid gap-1.5 px-3 py-2 text-left text-xs">
        <strong>批阅任务</strong><span className="text-muted-foreground">一次函数单元测验</span>
      </div>
    </PrismRulerShell>
  </div>;
}

export function StepperMiniature() {
  return <Stepper label="考试流程" value="scope" steps={[
    { id: "info", label: "信息", state: "done" },
    { id: "scope", label: "范围" },
    { id: "confirm", label: "确认" },
  ]} />;
}
