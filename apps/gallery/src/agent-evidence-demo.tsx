import { EvidencePopover } from "@ole/ui/ai";
import { Paperclip } from "@ole/ui/icons";
import { useState } from "react";
import { GallerySelect } from "./gallery-select";
import { SandboxControls } from "./gallery-sandbox";
import { materialName, projectEvidence, type ProjectEvidenceId } from "./agent-project-flow";
import "./agent-experience-demos.css";

const evidenceAccess = { readable: "可阅读", revoked: "已撤回" } as const;

export function ProjectEvidence({ sourceId = "scope", showPage, open, onOpenChange }: {
  sourceId?: ProjectEvidenceId;
  showPage?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const source = projectEvidence[sourceId];
  const page = "第 " + source.page + " 页";
  return <EvidencePopover open={open} onOpenChange={onOpenChange}>
    <EvidencePopover.Trigger>
      <Paperclip aria-hidden="true" className="size-3.5 shrink-0" />
      {source.fileName}{showPage && (" · " + page)}
    </EvidencePopover.Trigger>
    <EvidencePopover.Content title={source.fileName} description={source.title + " · 资料摘录"} align="start">
      <p className="text-ui-meta text-muted-foreground">{page} · 示例资料</p>
      <p className="text-ui-body">{source.excerpt}</p>
    </EvidencePopover.Content>
  </EvidencePopover>;
}

export function EvidencePopoverExperience({ portalReady }: { portalReady: boolean }) {
  const [access, setAccess] = useState<keyof typeof evidenceAccess>("readable");
  const [open, setOpen] = useState(false);

  return <section data-agent-experience="evidence" className="agent-experience agent-experience-message" aria-label="项目材料依据">
    <SandboxControls><GallerySelect label="证据读取权限" options={evidenceAccess} value={access}
      onValueChange={(next) => { setAccess(next); setOpen(false); }} /></SandboxControls>
    <article className="grid min-w-0 gap-2">
      <h2 className="text-base font-semibold">先收口桌面端核心链路</h2>
      <p className="text-read-body">
        聚焦桌面端核心链路，先收口通用交互再叠加业务上下文。{" "}
        {access === "readable"
          ? portalReady ? <ProjectEvidence open={open} onOpenChange={setOpen} /> : <span className="text-xs text-muted-foreground">{materialName}</span>
          : <span role="status" className="text-xs text-muted-foreground">来源访问已撤回</span>}
      </p>
    </article>
  </section>;
}
