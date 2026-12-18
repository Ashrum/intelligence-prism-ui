import { ModelSelector } from "@ole/ui/ai";
import { useState } from "react";

const groups = [
  { id: "general", label: "通用", options: [{ id: "quick", label: "轻量对话" }, { id: "full", label: "综合分析" }] },
  { id: "education", label: "教学", options: [{ id: "class", label: "课堂讲解" }, { id: "review", label: "教研复核", disabled: true }] },
];
const efforts = [{ id: "fast", label: "快速" }, { id: "standard", label: "标准" }, { id: "deep", label: "深入" }];
const rules = [{ id: "normal", label: "常规" }, { id: "strict", label: "严格" }];

export default function ModelSelectorSpecimen({ state }: { state: string }) {
  const [model, setModel] = useState("full");
  const [effort, setEffort] = useState("standard");
  const [rule, setRule] = useState("normal");
  return <section data-stage-specimen="" className="mx-auto grid w-full max-w-lg min-w-0 gap-3 px-2 py-6 text-foreground">
    <h3 className="text-sm font-medium">本轮对话</h3>
    <ModelSelector groups={groups} value={model} onValueChange={setModel} disabled={state === "disabled"}
      effort={{ value: effort, options: efforts, onValueChange: setEffort }}
      rules={{ value: rule, options: rules, onValueChange: setRule }} />
    <p className="text-ui-hint text-muted-foreground">使用演示选项，选择仅在当前示例生效。</p>
  </section>;
}
