import { ArrowUp, ChevronDown, FileText, Plus } from "@ole/ui/icons";

export function AgentComposerMiniature({ attachment = true, placeholder = "围绕项目材料提问…", disabled = false }: {
  attachment?: boolean;
  placeholder?: string;
  disabled?: boolean;
}) {
  return <div className="library-mini-agent-input" data-mini-composer-disabled={disabled || undefined}>
    {attachment && <span className="library-mini-agent-file"><FileText size={16} /><span>项目材料.pdf<small>2.4 MB · 14 页</small></span></span>}
    <p>{placeholder}</p>
    <div className="library-mini-agent-toolbar">
      <Plus size={16} /><span>@</span><span>/</span>
      <span className="library-mini-send"><ArrowUp size={16} /></span>
    </div>
  </div>;
}

export function AgentQuestionMiniature({ fileDetails = false }: { fileDetails?: boolean }) {
  return <div className="library-mini-thread-user">
    <p>梳理这份项目材料的重点，列出待确认事项。</p>
    <span className="library-mini-agent-file"><FileText size={14} />项目材料.pdf{fileDetails && " · 2.4 MB · 14 页"}</span>
  </div>;
}

export function MiniatureTrace({ children }: { children: React.ReactNode }) {
  return <div className="library-mini-agent-trace">{children}<ChevronDown size={13} /></div>;
}

export function ComposerControlMiniature() {
  return <div className="library-mini-agent-reading"><AgentComposerMiniature /></div>;
}

export function ExecutionTraceMiniature() {
  return <div className="library-mini-agent-reading">
    <AgentQuestionMiniature />
    <MiniatureTrace>正在检索</MiniatureTrace>
    <div className="library-mini-thread-reply">
      <p><strong>核心要点梳理</strong></p>
      <p>聚焦桌面端核心链路，先收口通用交互再叠加业务上下文。</p>
    </div>
  </div>;
}

export function ToolCallMiniature() {
  return <div className="library-mini-agent-reading">
    <AgentQuestionMiniature />
    <MiniatureTrace><FileText size={14} /><strong>读取项目材料</strong><span>结果可用</span></MiniatureTrace>
  </div>;
}
