import { FileText } from "lucide-react";
import { MiniatureTrace } from "./agent-execution-miniatures";
import "./agent-stage-miniatures.css";

function ProjectFile({ page }: { page?: number }) {
  return <span className="library-mini-agent-file"><FileText size={13} />项目材料.pdf{page && " · 第 " + page + " 页"}</span>;
}

export function SourcesBarMiniature() {
  return <div className="library-mini-agent-reading">
    <p><strong>核心要点梳理</strong></p>
    <p>聚焦桌面端核心链路，先收口通用交互再叠加业务上下文。</p>
    <MiniatureTrace>资料摘录</MiniatureTrace>
    <div className="flex flex-wrap gap-1.5"><ProjectFile page={3} /><ProjectFile page={4} /></div>
  </div>;
}

export function AgentStageLayoutMiniature() {
  return <div className="library-mini-agent-reading">
    <div className="library-mini-agent-stage">
      <div className="library-mini-message library-mini-response">
        <p><strong>核心要点梳理</strong></p>
        <ProjectFile />
      </div>
      <div className="library-mini-message library-mini-response">
        <p><strong>项目核对清单</strong></p>
        <p className="library-mini-agent-caption">V2 已确认</p>
        <p>首期交付聚焦桌面端核心链路。</p>
      </div>
    </div>
  </div>;
}

export function StageArtifactMiniature() {
  return <div className="library-mini-agent-reading">
    <div className="library-mini-agent-trace"><strong>项目核对清单</strong><span>已同步</span></div>
    <p className="library-mini-agent-caption">V1 草稿 · V2 已确认</p>
    <p>首期交付聚焦桌面端核心链路。</p>
    <p>附件上传失败后保留草稿，并支持就地重试。</p>
  </div>;
}
