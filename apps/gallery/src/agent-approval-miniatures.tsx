import { Badge } from "@ole/ui";
import { FileText } from "lucide-react";

export function ApprovalGateMiniature() {
  return <div className="library-mini-composer library-mini-agent">
    <div className="library-mini-modes library-mini-message-meta">
      <span className="library-mini-agent-byline">OLE Agent</span>
      <Badge size="sm" variant="outline">等待你的决定</Badge>
    </div>
    <div className="library-mini-message library-mini-response">
      <p><strong>更新项目核对清单</strong></p>
      <p>项目材料.pdf · 只读取第 3–4 页</p>
      <p>加入三条待确认项，替换前说明理由。</p>
    </div>
    <div className="library-mini-toolbar library-mini-agent-actions">
      <span>追加到核对清单</span><span>退回补充材料</span><span>替换原清单</span>
    </div>
  </div>;
}

export function ConfidenceBadgeMiniature() {
  return <div className="library-mini-composer library-mini-agent">
    <div className="library-mini-modes"><span className="library-mini-agent-byline">项目材料的核对要点</span></div>
    <ul className="library-mini-message library-mini-response">
      <li className="flex items-start gap-2"><Badge size="sm" variant="success">事实</Badge><span>项目材料.pdf 共 14 页。</span></li>
      <li className="flex items-start gap-2"><Badge size="sm" variant="secondary">假设</Badge><span>首期暂按桌面端核心链路估算。</span></li>
      <li className="flex items-start gap-2"><Badge size="sm" variant="warning">警告</Badge><span>直接重发可能遗漏上传失败的文件。</span></li>
    </ul>
  </div>;
}

export function EvidencePopoverMiniature() {
  return <div className="library-mini-composer library-mini-agent">
    <div className="library-mini-modes"><span className="library-mini-agent-byline">OLE Agent</span></div>
    <div className="library-mini-message library-mini-response">
      <p><strong>先收口桌面端核心链路</strong></p>
      <p>聚焦桌面端核心链路，先收口通用交互再叠加业务上下文。</p>
      <div className="library-mini-trace">
        <span className="inline-flex items-center gap-1.5"><FileText size={13} />项目材料.pdf</span>
        <span>资料摘录</span>
      </div>
    </div>
  </div>;
}
