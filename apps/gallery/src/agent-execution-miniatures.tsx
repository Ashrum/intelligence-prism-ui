import { Badge } from "@ole/ui";
import { ChevronDown, FileText, Paperclip } from "@ole/ui/icons";
import { Send } from "lucide-react";

export function ComposerControlMiniature() {
  return <div className="library-mini-composer library-mini-agent">
    <div className="library-mini-modes"><span className="library-mini-mode library-mini-mode-active">通用对话</span></div>
    <div className="library-mini-message">
      <p>梳理这份项目材料的重点，列出待确认事项。</p>
      <span className="library-mini-attachment"><Paperclip size={14} />项目材料.pdf · 2.4 MB · 14 页</span>
    </div>
    <div className="library-mini-toolbar">
      <span>围绕项目材料提问</span><span className="library-mini-send"><Send size={14} /></span>
    </div>
  </div>;
}

export function ExecutionTraceMiniature() {
  return <div className="library-mini-composer library-mini-agent">
    <div className="library-mini-modes library-mini-message-meta">
      <span className="library-mini-agent-byline">OLE Agent</span><Badge variant="outline" size="sm">正在生成</Badge>
    </div>
    <div className="library-mini-message library-mini-response">
      <div className="library-mini-trace"><span>执行过程 · 查看计划</span><ChevronDown size={13} /></div>
      <p><strong>核心要点梳理</strong></p>
      <p>聚焦桌面端核心链路，先收口通用交互再叠加业务上下文。</p>
    </div>
  </div>;
}

export function ToolCallMiniature() {
  return <div className="library-mini-composer library-mini-agent">
    <div className="library-mini-modes library-mini-message-meta">
      <span className="library-mini-agent-byline">OLE Agent</span><span className="library-mini-message-status">对话仍在整理</span>
    </div>
    <div className="library-mini-message library-mini-response">
      <div className="library-mini-trace">
        <span className="inline-flex items-center gap-1.5"><FileText size={13} />读取项目材料</span>
        <Badge variant="outline" size="sm">结果可用</Badge>
      </div>
      <p>项目材料.pdf · 第 3–4 页</p>
      <p>聚焦桌面端核心链路，先收口通用交互再叠加业务上下文。</p>
    </div>
  </div>;
}
