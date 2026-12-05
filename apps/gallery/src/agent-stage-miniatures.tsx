import { Download, FileText, PanelRightOpen } from "lucide-react";
import { AgentComposerMiniature, AgentQuestionMiniature } from "./agent-execution-miniatures";
import { projectEvidence, projectFindings, projectReplyTitle, type ProjectEvidenceId } from "./agent-project-flow";
import { projectChecklistName, projectChecklistVersions, projectEvidenceGroups } from "./agent-stage-data";

function ProjectFile({ sourceId }: { sourceId: ProjectEvidenceId }) {
  const source = projectEvidence[sourceId];
  return <span className="library-mini-agent-file"><FileText size={13} />{source.fileName} · 第 {source.page} 页</span>;
}

function SourceGroupsMiniature() {
  return <div className="flex flex-wrap gap-2">
    {Object.values(projectEvidence).map(({ id }) => <div key={id} className="grid gap-0.5">
      <small className="library-mini-agent-caption">{projectEvidenceGroups[id]}</small>
      <ProjectFile sourceId={id} />
    </div>)}
  </div>;
}

export function SourcesBarMiniature() {
  return <div className="library-mini-agent-reading">
    <p><strong>{projectReplyTitle}</strong></p>
    <p>{projectEvidence.scope.excerpt} <span className="library-mini-agent-file">第 {projectEvidence.scope.page} 页</span></p>
    <SourceGroupsMiniature />
  </div>;
}

export function AgentStageLayoutMiniature() {
  return <div className="library-mini-agent-reading">
    <AgentQuestionMiniature fileDetails />
    <div className="library-mini-thread-reply">
      <p><strong>{projectReplyTitle}</strong></p>
      <p>{projectFindings[0]?.text}</p>
      <span className="library-mini-agent-file"><PanelRightOpen size={13} />打开项目核对清单</span>
    </div>
    <AgentComposerMiniature attachment={false} disabled />
  </div>;
}

export function StageArtifactMiniature() {
  const { draft, reviewed } = projectChecklistVersions;
  return <div className="library-mini-agent-reading">
    <div className="library-mini-agent-trace"><strong>{projectChecklistName}</strong><span>{reviewed.statusLabel}</span></div>
    <p className="library-mini-agent-caption">{draft.label} · {reviewed.label}</p>
    {reviewed.items.slice(0, 2).map((item) => <p key={item}>{item}</p>)}
    <div className="library-mini-agent-toolbar"><Download size={13} />导出文本</div>
  </div>;
}
