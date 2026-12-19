import { Branch } from "@ole/ui/ai";
import { useState } from "react";

const versions = [
  { id: "first", label: "初稿", metadata: "09:10 · 先估算", content: "先不计算，三分之一加四分之一的和比二分之一大吗？为什么？" },
  { id: "strip", label: "图示版", metadata: "09:18 · 统一分数单位", content: "两条一样长的纸带，一条涂了三分之一，另一条涂了四分之一。怎样重新分格，才能直接数出一共涂了多少格？" },
  { id: "follow", label: "追问版", metadata: "09:26 · 比较两种方法", content: "有人把纸带分成 12 格，有人分成 24 格。两种方法都能把涂色的部分加起来吗？说说你的理由。" },
];

export default function BranchSpecimen({ state }: { state: string }) {
  const single = state === "single";
  const [value, setValue] = useState(single ? "first" : "strip");
  return <section data-stage-specimen="" aria-label="课堂追问" className="mx-auto grid w-full max-w-lg min-w-0 gap-3 px-2 py-6 text-foreground">
    <h3 className="text-sm font-medium text-muted-foreground">课堂追问 · 异分母分数加法</h3>
    <Branch versions={single ? versions.slice(0, 1) : versions} value={value} onValueChange={setValue} className="leading-relaxed" />
  </section>;
}
