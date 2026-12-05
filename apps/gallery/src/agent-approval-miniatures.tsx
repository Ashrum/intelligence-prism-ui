import { Badge } from "@ole/ui";
import { FileText } from "lucide-react";
import { MiniatureTrace } from "./agent-execution-miniatures";

export function ApprovalGateMiniature() {
  return <div className="library-mini-agent-reading">
    <MiniatureTrace><strong>更新项目核对清单</strong><span>等待你的决定</span></MiniatureTrace>
    <div className="library-mini-thread-reply">
      <p>项目材料.pdf · 只读取第 3–4 页</p>
      <p>加入三条待确认项，替换前说明理由。</p>
    </div>
    <ul className="library-mini-agent-suggestions">
      <li>追加到核对清单</li><li>退回补充材料</li><li>替换原清单</li>
    </ul>
  </div>;
}

export function ConfidenceBadgeMiniature() {
  return <div className="library-mini-agent-reading">
    <strong>项目材料的核对要点</strong>
    <ul className="library-mini-thread-reply">
      <li className="flex items-start gap-2"><Badge size="sm" variant="success">事实</Badge><span>项目材料.pdf 共 14 页。</span></li>
      <li className="flex items-start gap-2"><Badge size="sm" variant="secondary">假设</Badge><span>首期暂按桌面端核心链路估算。</span></li>
      <li className="flex items-start gap-2"><Badge size="sm" variant="warning">警告</Badge><span>直接重发可能遗漏上传失败的文件。</span></li>
    </ul>
  </div>;
}

export function EvidencePopoverMiniature() {
  return <div className="library-mini-agent-reading">
    <p><strong>先收口桌面端核心链路</strong></p>
    <p>聚焦桌面端核心链路，先收口通用交互再叠加业务上下文。{" "}
      <span className="library-mini-agent-file"><FileText size={13} />项目材料.pdf</span>
    </p>
  </div>;
}
