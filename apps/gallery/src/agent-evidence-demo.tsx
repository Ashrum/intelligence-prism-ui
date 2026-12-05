import { EvidencePopover } from "@ole/ui/ai";
import { Paperclip } from "@ole/ui/icons";
import { useLayoutEffect, useRef, useState } from "react";
import { GallerySelect } from "./gallery-select";
import { SandboxControls } from "./gallery-sandbox";
import { projectEvidence, projectFindings, type ProjectEvidenceId } from "./agent-project-flow";
import "./agent-review-demos.css";

const evidenceAccess = { readable: "可阅读", revoked: "已撤回" } as const;

export function ProjectEvidence({ sourceId = "scope", showPage, sourceContext, open, onOpenChange }: {
  sourceId?: ProjectEvidenceId;
  showPage?: boolean;
  sourceContext?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const source = projectEvidence[sourceId];
  const page = "第 " + source.page + " 页";
  const label = source.fileName + (showPage ? " · " + page : "");
  return <EvidencePopover open={open} onOpenChange={onOpenChange}>
    <EvidencePopover.Trigger aria-label={sourceContext ? label + "，" + sourceContext : undefined}>
      <Paperclip aria-hidden="true" className="size-3.5 shrink-0" />
      {label}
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
  const evidence = useRef<HTMLElement>(null);
  const revokedStatus = useRef<HTMLParagraphElement>(null);
  const focusRevocation = useRef(false);
  const readable = access === "readable";
  const source = projectEvidence.scope;
  const answer = projectFindings.find(({ sourceId }) => sourceId === source.id);

  useLayoutEffect(() => {
    if (access === "revoked" && focusRevocation.current) {
      focusRevocation.current = false;
      revokedStatus.current?.focus({ preventScroll: true });
    }
  }, [access]);

  function changeAccess(next: keyof typeof evidenceAccess) {
    const focused = document.activeElement;
    focusRevocation.current = next === "revoked" &&
      (evidence.current?.contains(focused) === true || (open && !!focused?.closest('[data-slot="ai-evidence-popover"]')));
    setAccess(next);
    setOpen(false);
  }

  return <section data-agent-experience="evidence" className="agent-review-specimen" aria-label="材料证据">
    <SandboxControls><GallerySelect label="证据读取权限" options={evidenceAccess} value={access}
      onValueChange={changeAccess} /></SandboxControls>
    {readable && <article ref={evidence} className="agent-review-evidence" data-project-evidence-readable="">
      <h2 className="text-ui-title">首期交付建议</h2>
      <p className="text-read-body">{answer?.text}{" "}
        {portalReady ? <ProjectEvidence open={open} onOpenChange={setOpen} /> :
          <span className="text-ui-meta text-muted-foreground">{source.fileName}</span>}
      </p>
    </article>}
    <p ref={revokedStatus} role="status" aria-atomic="true" tabIndex={readable ? undefined : -1}
      className="agent-review-revoked text-ui-body text-muted-foreground">
      {readable ? "" : "来源访问已撤回"}
    </p>
  </section>;
}
