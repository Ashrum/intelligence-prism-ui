// Focused examples of the public composition used by the Agent specimens.
export const agentSpecimenUsages: Readonly<Record<string, { title: string; code: string } | undefined>> = {
  "ai-message": {
    title: "消息、引用与复制操作",
    code: `import { useState } from "react";
import { AgentMessage, EvidencePopover, Trace } from "@ole/ui/ai";

const reply = "首期聚焦桌面端核心链路。";
const source = {
  conversationId: "project", branchId: "review", messageId: "summary",
};
const actions = [{
  label: "复制回复", availability: "enabled", intent: { kind: "copy", source },
}] as const;

export function ProjectMessage() {
  const [notice, setNotice] = useState("");

  return (
    <AgentMessage variant="conversation" aria-label="回复"
      messageActions={<AgentMessage.Actions actions={actions} onAction={async () => {
        try {
          await navigator.clipboard.writeText(reply);
          setNotice("已复制回复");
        } catch {
          setNotice("可选中正文手动复制");
        }
      }} />}>
      <AgentMessage.Body>
        <Trace title="思考与规则校验轨迹">
          <p>核对资料第 3 页的交付范围。</p>
        </Trace>
        <p>{reply}{" "}
          <EvidencePopover>
            <EvidencePopover.Trigger>第 3 页</EvidencePopover.Trigger>
            <EvidencePopover.Content title="项目材料.pdf" description="首期交付范围">
              <p>聚焦桌面端核心链路，先收口通用交互。</p>
            </EvidencePopover.Content>
          </EvidencePopover>
        </p>
      </AgentMessage.Body>
      <span role="status">{notice}</span>
    </AgentMessage>
  );
}`,
  },
  "ai-trace": {
    title: "过程与计划",
    code: `import { ExecutionTrace } from "@ole/ui/ai";

export function ProjectTrace({ completed }: { completed: boolean }) {
  return (
    <ExecutionTrace
      state={completed ? "completed" : "running"}
      title={completed ? "已完成" : "正在检索"}
      summary={completed ? "已整理资料第 3–4 页" : undefined}
      variant="subtle"
      showState={false}
    >
      <ExecutionTrace.Reasoning label="过程">
        <p>查阅项目材料中的桌面交付和附件恢复说明。</p>
      </ExecutionTrace.Reasoning>
      <ExecutionTrace.Plan label="计划">
        <ol>
          <li>提取首期项目范围</li>
          <li>核对附件恢复风险</li>
        </ol>
      </ExecutionTrace.Plan>
    </ExecutionTrace>
  );
}`,
  },
  "ai-tool": {
    title: "调用参数与返回的摘录",
    code: `import { CodeBlock, ToolCallCard } from "@ole/ui/ai";

const input = JSON.stringify({
  file: "项目材料.pdf",
  pages: [3, 4],
}, null, 2);

export function ProjectToolResult() {
  return (
    <ToolCallCard state="output-available" title="读取项目材料"
      stateLabel="结果可用" tone="neutral" variant="subtle"
      input={<ToolCallCard.Input label="读取参数">
        <CodeBlock code={input} language="json" />
      </ToolCallCard.Input>}
      output={<ToolCallCard.Output label="第 3 页 · 资料摘录">
        <p>聚焦桌面端核心链路，先收口通用交互。</p>
      </ToolCallCard.Output>}
    />
  );
}`,
  },
};
