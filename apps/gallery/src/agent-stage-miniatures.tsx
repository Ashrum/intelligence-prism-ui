import { Download, FileText, Globe, PanelRightOpen } from "lucide-react";
import { AgentComposerMiniature, AgentQuestionMiniature } from "./agent-execution-miniatures";
import { projectEvidence, projectFindings, projectReplyTitle } from "./agent-project-flow";
import {
  projectChecklistName, projectChecklistVersions, projectEvidenceGroups, projectSourceFiles, projectSourcesCount,
} from "./agent-stage-data";

export function SourcesBarMiniature() {
  return <div className="library-mini-agent-reading">
    <p><strong>{projectReplyTitle}</strong></p>
    <p>{projectEvidence.scope.excerpt} <span className="library-mini-agent-file">第 {projectEvidence.scope.page} 页</span></p>
    <div className="library-mini-agent-trace"><Globe size={13} /><strong>来源</strong><span>{projectSourcesCount}</span></div>
    {projectSourceFiles.map(({ name, references }) => <div key={name} className="grid gap-1">
      <div className="flex items-center gap-1.5"><FileText size={13} />{name}</div>
      <div className="flex flex-wrap gap-2">
        {references.map(({ id, page }) => <span className="library-mini-agent-file" key={id}>
          {projectEvidenceGroups[id]} · 第 {page} 页
        </span>)}
      </div>
    </div>)}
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
    <div className="library-mini-agent-toolbar">
      <span className="library-mini-agent-caption">{draft.label} · {draft.items.length} 项</span>
      <strong>{reviewed.label} · {reviewed.items.length} 项</strong>
    </div>
    {reviewed.items.filter(({ pending }, index) => pending || index === 0).map(({ text, pending }) =>
      <p key={text}>{text}{pending && <>{" "}<span className="library-mini-agent-caption">待确认</span></>}</p>)}
    <div className="library-mini-agent-toolbar"><Download size={13} />导出 {reviewed.number} 文本</div>
  </div>;
}
