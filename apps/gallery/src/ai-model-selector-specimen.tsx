import { ModelSelector } from "@ole/ui/ai";
import { useState } from "react";

const groups = [
  { id: "general", label: "通用", options: [{ id: "quick", label: "轻量对话" }, { id: "full", label: "综合分析" }] },
  { id: "education", label: "教学", options: [{ id: "class", label: "课堂讲解" }, { id: "review", label: "教研复核", disabled: true }] },
];
const efforts = [{ id: "fast", label: "快速" }, { id: "standard", label: "标准" }, { id: "deep", label: "深入" }];
const rules = [{ id: "normal", label: "常规" }, { id: "strict", label: "严格" }];

const local = [{ id: "local", label: "模型", options: [{ id: "local", label: "本地模型" }] }];
const levels = [{ id: "off", label: "标准" }, { id: "high", label: "深度分析" }];

export default function ModelSelectorSpecimen({ state }: { state: string }) {
  const [localModel, setLocalModel] = useState("local");
  const [level, setLevel] = useState("off");
  const [model, setModel] = useState("full");
  const [effort, setEffort] = useState("standard");
  const [rule, setRule] = useState("normal");
  const disabled = state === "disabled";
  return <section data-stage-specimen="" className="mx-auto grid w-full max-w-lg min-w-0 gap-6 px-2 py-6 text-foreground">
    <div className="grid min-w-0 justify-items-start gap-2">
      <h3 className="text-sm font-medium">紧凑工具栏 <code className="ms-1 text-xs text-muted-foreground">compact</code></h3>
      <ModelSelector variant="compact" disabled={disabled} disabledReason={disabled ? "含附件时暂固定使用标准模式" : undefined}
        models={{ groups: local, value: localModel, onValueChange: setLocalModel }}
        thinkingLevels={{ value: level, options: levels, onValueChange: setLevel }} />
      <p className="text-ui-hint text-muted-foreground">单模型，仅提供标准和深度分析两档。</p>
    </div>
    <div className="grid min-w-0 gap-2 border-t border-border pt-5">
      <h3 className="text-sm font-medium">分项配置 <code className="ms-1 text-xs text-muted-foreground">inline</code></h3>
      <ModelSelector variant="inline" models={{ groups, value: model, onValueChange: setModel }} disabled={disabled}
        thinkingLevels={{ value: effort, options: efforts, onValueChange: setEffort }}
        ruleProfiles={{ value: rule, options: rules, onValueChange: setRule }} />
      <p className="text-ui-hint text-muted-foreground">按组选择演示模型，思考和规则可独立设置。</p>
    </div>
  </section>;
}
