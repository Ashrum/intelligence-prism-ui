import { FileText } from "@ole/ui/icons";
import { ConfidenceBadge, ToolCallCard } from "@ole/ui/ai";
import { Pencil } from "lucide-react";
import { ProjectEvidence } from "./agent-evidence-demo";
import { projectEvidence, projectReplyTitle, projectRetrievalTarget, type projectOutput } from "./agent-project-flow";
import "./agent-project-content.css";

export const projectSendRuleQuestion = "采用 ⌘/Ctrl + Enter 发送？";

export function ProjectThinking() {
  return <dl className="project-thinking" data-project-thinking="">
    <dt className="text-ui-meta text-muted-foreground">处理范围</dt>
    <dd className="text-ui-body">交付范围 · 附件恢复 · 待确认项</dd>
  </dl>;
}

export function ProjectResult({ output, paused, showScopePage, focused }: {
  output: ReturnType<typeof projectOutput>; paused: boolean; showScopePage?: boolean; focused?: boolean;
}) {
  const [scope, ...points] = output.completed;
  const { partial } = output;
  return <div className="project-response text-read-body" data-project-response="">
    {!focused && <h2 className="text-ui-title">{projectReplyTitle}</h2>}
    {scope && <p data-project-finding={scope.id} data-project-output="complete">
      <strong>{scope.label}：</strong>{scope.text}
      {scope.sourceId && <>{" "}<ProjectEvidence sourceId={scope.sourceId} showPage={showScopePage || focused} /></>}
    </p>}
    {points.length > 0 && <ul>
      {points.map(({ id, label, text, sourceId }) => <li key={id} data-project-finding={id} data-project-output="complete">
        <strong>{label}：</strong>{text}
        {sourceId && <>{" "}<ProjectEvidence sourceId={sourceId} showPage /></>}
        {id === "risk" && <>{" "}<ConfidenceBadge level="hypothesis" label="待实测"
          detail="样例没有提供弱网重试记录。" /></>}
      </li>)}
    </ul>}
    {partial && <div className="project-writing" data-project-finding={partial.id} data-project-output="partial"
      data-writing={paused ? "paused" : "active"}>
      <p className="project-writing-status text-ui-meta">
        {!paused && <Pencil aria-hidden="true" focusable="false" strokeWidth={1.75} className="size-3" />}
        {paused ? "已暂停" : "正在写"}{" · "}{partial.label}
      </p>
      <p><span data-project-fragment="">{partial.text}</span>
        {!focused && partial.id === "risk" && <>{" "}<ProjectEvidence sourceId="risk" showPage /></>}
      </p>
    </div>}
  </div>;
}

export function ProjectRetrieval() {
  const { fileName, pages } = projectRetrievalTarget;
  const pageSpan = "第 " + pages.join("–") + " 页";
  return <div className="project-retrieval" data-project-retrieval="">
    <ToolCallCard className="project-tool" state="running" icon={<FileText />}
      title={<span className="project-retrieval-name text-ui-action">{fileName}</span>}
      stateLabel={"查找" + pageSpan + "的交付与恢复条款"} tone="neutral" variant="subtle"
      input={<ToolCallCard.Input label="检索范围">{fileName} · {pageSpan}</ToolCallCard.Input>} />
  </div>;
}

export function ProjectEvidenceReview() {
  return <section className="project-evidence-review" data-project-evidence-review="" aria-label="已取得的材料依据">
    <h2 className="text-ui-action">已取得的原文依据</h2>
    <ul className="project-excerpt-list">
      {Object.values(projectEvidence).map(({ id, title, excerpt }) => <li key={id} data-project-excerpt={id}>
        <div className="project-excerpt-heading">
          <h3 className="text-ui-action">{title}</h3>
          <ProjectEvidence sourceId={id} showPage />
        </div>
        <blockquote className="text-ui-body">{excerpt}</blockquote>
      </li>)}
    </ul>
    <p className="project-review-question text-ui-body" data-project-review-question="">
      <strong>待核对</strong>{projectSendRuleQuestion}
    </p>
  </section>;
}
