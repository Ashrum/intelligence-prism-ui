import { Badge } from "@ole/ui";
import { FileText } from "lucide-react";
import "./agent-stage-miniatures.css";

const ProjectFile = () => <span className="inline-flex items-center gap-1.5"><FileText size={13} />项目材料.pdf</span>;

export function SourcesBarMiniature() {
  return <div className="library-mini-composer library-mini-agent">
    <div className="library-mini-modes"><span className="library-mini-agent-byline">OLE Agent</span></div>
    <div className="library-mini-message library-mini-response">
      <p><strong>核心要点梳理</strong></p>
      <p>聚焦桌面端核心链路，先收口通用交互再叠加业务上下文。</p>
      <div className="library-mini-trace"><span>项目范围</span><span><ProjectFile /> · 第 3 页</span></div>
      <div className="library-mini-trace"><span>交互与风险</span><span><ProjectFile /> · 第 4 页</span></div>
    </div>
  </div>;
}

export function AgentStageLayoutMiniature() {
  return <div className="library-mini-composer library-mini-agent">
    <div className="library-mini-modes"><span className="library-mini-agent-byline">项目材料梳理</span></div>
    <div className="library-mini-agent-stage">
      <div className="library-mini-message library-mini-response">
        <span className="library-mini-agent-byline">OLE Agent</span>
        <p><strong>核心要点梳理</strong></p>
        <span className="text-muted-foreground"><ProjectFile /></span>
      </div>
      <div className="library-mini-message library-mini-response">
        <p><strong>项目核对清单</strong></p>
        <Badge variant="outline" size="sm" className="justify-self-start">V2 已确认</Badge>
        <p>首期交付聚焦桌面端核心链路。</p>
      </div>
    </div>
  </div>;
}

export function StageArtifactMiniature() {
  return <div className="library-mini-composer library-mini-agent">
    <div className="library-mini-modes library-mini-message-meta">
      <span className="library-mini-agent-byline">项目核对清单</span><Badge variant="success" size="sm">已同步</Badge>
    </div>
    <div className="library-mini-message library-mini-response">
      <div className="library-mini-trace"><span>V1 草稿</span><strong>V2 已确认</strong></div>
      <p>首期交付聚焦桌面端核心链路。</p>
      <p>附件上传失败后保留草稿，并支持就地重试。</p>
    </div>
    <div className="library-mini-toolbar library-mini-agent-actions"><span><ProjectFile /></span><span>导出文本</span></div>
  </div>;
}
