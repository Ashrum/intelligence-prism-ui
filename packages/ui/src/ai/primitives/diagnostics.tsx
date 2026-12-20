"use client";

import { Button } from "../../coss/button.js";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../../coss/collapsible.js";
import { CodeBlock } from "./code-block.js";
import { Trace } from "./trace.js";
import type { TraceProps } from "./trace-frame.js";

type DiagnosticProps = Omit<TraceProps, "children" | "status" | "title" | "streaming">;

export interface TerminalProps extends DiagnosticProps {
  command: string;
  output: string;
  /** Absent while the command is running. */
  exitCode?: number;
}

export function Terminal({ command, output, exitCode, ...trace }: TerminalProps) {
  const running = exitCode === undefined;
  return <Trace defaultOpen={running || exitCode !== 0} detailAppearance="rail" containDetails {...trace}
    streaming={running} title={<code>{command}</code>}
    status={<span className={!running && exitCode !== 0 ? "text-error-foreground" : "text-muted-foreground"}>
      {running ? "运行中" : "退出码 " + exitCode}
    </span>}>
    <CodeBlock code={output} streaming={running} />
  </Trace>;
}

export interface StackFrame {
  file: string;
  line: number;
  column?: number;
  name?: string;
}

export interface StackTraceProps extends DiagnosticProps {
  error: string;
  frames: readonly StackFrame[];
  onLocate?: (frame: StackFrame) => void;
}

export function StackTrace({ error, frames, onLocate, ...trace }: StackTraceProps) {
  return <Trace detailAppearance="rail" {...trace} title={error} status="调用栈">
    {frames.length > 0 && <ol className="grid min-w-0 list-none gap-2 py-2">
      {frames.map((frame, index) => {
        const location = [frame.file, frame.line, frame.column].filter(value => value != null).join(":");
        return <li key={index} className="grid min-w-0 gap-1">
          {frame.name && <CodeBlock code={frame.name} />}
          {onLocate ? <Button type="button" variant="ghost" size="sm" className="h-auto min-w-0 justify-self-start whitespace-normal wrap-anywhere"
            onClick={() => onLocate(frame)}>{location}</Button> : <code className="wrap-anywhere">{location}</code>}
        </li>;
      })}
    </ol>}
  </Trace>;
}

export interface TestSuite {
  id: string;
  name: string;
  tests: readonly { id: string; name: string; state: "passed" | "failed" | "skipped"; error?: string }[];
}

export interface TestResultsProps extends DiagnosticProps {
  suites: readonly TestSuite[];
}

export function TestResults({ suites, ...trace }: TestResultsProps) {
  const counts = { passed: 0, failed: 0, skipped: 0 };
  for (const suite of suites) for (const test of suite.tests) counts[test.state]++;
  const labels = { passed: "通过", failed: "失败", skipped: "跳过" };
  return <Trace detailAppearance="rail" defaultOpen={counts.failed > 0} {...trace} title="测试结果"
    status={counts.passed + " 通过 · " + counts.failed + " 失败 · " + counts.skipped + " 跳过"}>
    {suites.map(suite => <Collapsible key={suite.id} defaultOpen={suite.tests.some(test => test.state === "failed")}>
      <CollapsibleTrigger type="button" className="flex w-full items-center gap-2 py-2 text-start text-sm font-medium text-foreground">
        <span className="min-w-0 wrap-anywhere">{suite.name}</span><span className="text-muted-foreground">{suite.tests.length} 项</span>
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <ul className="grid min-w-0 list-none gap-2 pb-2 ps-3">
          {suite.tests.map(test => <li key={test.id} className="grid min-w-0 gap-1 wrap-anywhere">
            <span>{labels[test.state]} · {test.name}</span>
            {test.state === "failed" && test.error && <CodeBlock code={test.error} />}
          </li>)}
        </ul>
      </CollapsiblePanel>
    </Collapsible>)}
  </Trace>;
}
