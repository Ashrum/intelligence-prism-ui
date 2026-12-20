"use client";

import { Badge } from "../../coss/badge.js";
import { CodeBlock } from "./code-block.js";
import { ToolChain, type ToolChainProps } from "./tool-chain.js";
import { Trace } from "./trace.js";
import type { TraceProps } from "./trace-frame.js";

export type RunStep = { id: string; title: string } & (
  | { kind: "summary"; text: string }
  | { kind: "code"; code: string; language?: string }
  | { kind: "tools"; calls: ToolChainProps["steps"] }
);

export interface ChainOfThoughtProps extends Omit<TraceProps, "children"> {
  /** Public summaries supplied by the host. */
  steps: readonly RunStep[];
}

export function ChainOfThought({ steps, summary, ...trace }: ChainOfThoughtProps) {
  return <Trace detailAppearance="rail" summary={summary ?? <Badge variant="secondary">{steps.length} 步</Badge>} {...trace}>
    {steps.length > 0 && <ol className="m-0 grid min-w-0 list-none gap-3 py-2">
      {steps.map(step => <li key={step.id} className="grid min-w-0 gap-1 wrap-anywhere">
        <strong className="font-medium text-foreground">{step.title}</strong>
        {step.kind === "tools" ? <ToolChain steps={step.calls} /> : step.kind === "code"
          ? <CodeBlock code={step.code} language={step.language} /> : step.text}
      </li>)}
    </ol>}
  </Trace>;
}

export interface SubagentProps extends Omit<TraceProps, "children" | "status"> {
  state: "running" | "completed" | "failed";
  calls: ToolChainProps["steps"];
  result?: string;
}

export function Subagent({ state, calls, result, ...trace }: SubagentProps) {
  const running = state === "running";
  return <Trace detailAppearance="rail" defaultOpen={state !== "completed"} streaming={running} {...trace}
    status={<Badge variant={running ? "secondary" : state === "failed" ? "error" : "success"}>
      {running ? "执行中" : state === "failed" ? "失败" : "已完成"}
    </Badge>}>
    {(calls.length > 0 || result != null) && <div className="grid min-w-0 gap-2 py-2">
      <ToolChain steps={calls} />
      {result != null && <CodeBlock code={result} language="返回结果" streaming={running} />}
    </div>}
  </Trace>;
}
