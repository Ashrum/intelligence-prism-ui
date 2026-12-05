import { Button, Tabs, TabsList, TabsPanel, TabsTab } from "@ole/ui";
import { FileText, PanelRightOpen } from "lucide-react";
import { AgentMessage, AgentStageLayout, EvidencePopover, SourcesBar, StageArtifactShell } from "@ole/ui/ai";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { GalleryComposer, ProjectAttachmentLabel, type GalleryAttachment } from "./agent-gallery-composer";
import { materialName, materialSize, projectEvidence, projectFindings, projectReplyTitle, projectRequest, type ProjectEvidenceId } from "./agent-project-flow";
import { projectChecklistName, projectChecklistSource, projectChecklistVersions, projectEvidenceGroups } from "./agent-stage-data";
import "./agent-stage-demos.css";

export { projectRecoveryRule } from "./agent-stage-data";

type OpenSource = (source: ProjectEvidenceId, opener: HTMLButtonElement) => void;
type VersionId = keyof typeof projectChecklistVersions;
type StageMessage = { id: number; text: string; attachment?: GalleryAttachment };

const sources = Object.values(projectEvidence);
const sourcePage = (page: number) => "第 " + page + " 页";

function SourceEvidence({ sourceId, inline, portalReady, onOpenSource }: {
  sourceId: ProjectEvidenceId;
  inline?: boolean;
  portalReady: boolean;
  onOpenSource?: OpenSource;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const source = projectEvidence[sourceId];
  const page = sourcePage(source.page);
  const location = source.fileName + " · " + page;
  const name = inline ? source.title + " · " + location : location;
  if (!portalReady) return <span className="text-ui-meta text-muted-foreground">{inline ? page : location}</span>;

  return <EvidencePopover open={open} onOpenChange={setOpen}>
    <EvidencePopover.Trigger ref={trigger} aria-label={name}
      render={inline ? undefined : <SourcesBar.Pill />}>{inline ? page : location}</EvidencePopover.Trigger>
    <EvidencePopover.Content align="start" title={source.title} description={location}>
      <p>{source.excerpt}</p>
      {onOpenSource && <Button size="sm" variant="outline" className="mt-2" onClick={() => {
        const opener = trigger.current;
        if (!opener) return;
        setOpen(false);
        onOpenSource(sourceId, opener);
      }}><PanelRightOpen aria-hidden="true" />在工作面查看</Button>}
    </EvidencePopover.Content>
  </EvidencePopover>;
}

function ProjectSources({ portalReady, onOpenSource }: {
  portalReady: boolean;
  onOpenSource?: OpenSource;
}) {
  return <SourcesBar ariaLabel="项目材料来源">
    {sources.map(({ id }) => <SourcesBar.Group key={id} label={projectEvidenceGroups[id]}>
      <SourceEvidence sourceId={id} portalReady={portalReady} onOpenSource={onOpenSource} />
    </SourcesBar.Group>)}
  </SourcesBar>;
}

function ProjectQuestion({ text, attachment }: { text: string; attachment?: GalleryAttachment }) {
  return <AgentMessage variant="conversation" align="end" aria-label="我的消息">
    <AgentMessage.Body>
      <p className="whitespace-pre-wrap">{text}</p>
      {attachment && <ProjectAttachmentLabel attachment={attachment} />}
    </AgentMessage.Body>
  </AgentMessage>;
}

function ProjectThread({ portalReady, onOpenSource, onOpenChecklist, children }: {
  portalReady: boolean;
  onOpenSource?: OpenSource;
  onOpenChecklist?: (opener: HTMLButtonElement) => void;
  children?: ReactNode;
}) {
  return <div className="agent-stage-thread">
    <ProjectQuestion text={projectRequest} attachment={{ name: materialName, detail: materialSize }} />
    <AgentMessage variant="conversation" aria-label="回复">
      <AgentMessage.Body className="agent-stage-claims text-read-body">
        <h2 className="text-ui-title">{projectReplyTitle}</h2>
        {projectFindings.map(({ id, label, text, sourceId }) => <p key={id}>
          <strong>{label}：</strong>{text}
          {sourceId && <>{" "}<SourceEvidence sourceId={sourceId} inline portalReady={portalReady} onOpenSource={onOpenSource} /></>}
        </p>)}
      </AgentMessage.Body>
      <ProjectSources portalReady={portalReady} onOpenSource={onOpenSource} />
      {onOpenChecklist && <Button size="sm" variant="outline" className="justify-self-start"
        onClick={(event) => onOpenChecklist(event.currentTarget)}>
        <FileText aria-hidden="true" />打开项目核对清单
      </Button>}
    </AgentMessage>
    {children}
  </div>;
}

export function SourcesBarExperience({ portalReady }: { portalReady: boolean }) {
  return <section data-agent-experience="sources" aria-label="项目材料来源分组">
    <ProjectThread portalReady={portalReady} />
  </section>;
}

function exportChecklist(version: (typeof projectChecklistVersions)[VersionId]) {
  const content = [projectChecklistName, version.label, projectChecklistSource, "", ...version.items].join("\n");
  const url = URL.createObjectURL(new Blob([content + "\n"], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = version.filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ChecklistArtifact() {
  const [versionId, setVersionId] = useState<VersionId>("reviewed");
  const [download, setDownload] = useState("");
  const version = projectChecklistVersions[versionId];

  return <Tabs value={versionId} onValueChange={(value) => {
    if (value !== "draft" && value !== "reviewed") return;
    setVersionId(value);
    setDownload("");
  }}>
    <StageArtifactShell status={version.state} statusLabel={version.statusLabel}
      header={<StageArtifactShell.Header title={projectChecklistName} />}
      tabs={<StageArtifactShell.Tabs><TabsList aria-label="清单版本" size="sm" variant="underline">
        <TabsTab value="draft">{projectChecklistVersions.draft.label}</TabsTab>
        <TabsTab value="reviewed">{projectChecklistVersions.reviewed.label}</TabsTab>
      </TabsList></StageArtifactShell.Tabs>}
      footer={<StageArtifactShell.Footer exportLabel="导出文本" onExport={() => {
        exportChecklist(version);
        setDownload("已请求下载 " + version.filename);
      }} />}>
      <StageArtifactShell.Body>
        {Object.entries(projectChecklistVersions).map(([id, entry]) => <TabsPanel key={id} value={id}>
          <p className="text-ui-meta text-muted-foreground">{projectChecklistSource}</p>
          <ol className="mt-3 list-decimal space-y-2 ps-5">
            {entry.items.map((item) => <li key={item}>{item}</li>)}
          </ol>
        </TabsPanel>)}
        <p role="status" className={download ? "mt-3 text-ui-meta text-muted-foreground" : "sr-only"}>{download}</p>
      </StageArtifactShell.Body>
    </StageArtifactShell>
  </Tabs>;
}

export function StageArtifactShellExperience() {
  return <section className="agent-stage-artifact-demo" data-agent-experience="artifact" aria-label="项目材料制品工作面">
    <ChecklistArtifact />
  </section>;
}

function SourceArtifact({ sourceId }: { sourceId: ProjectEvidenceId }) {
  const source = projectEvidence[sourceId];
  return <article className="grid min-w-0 gap-3 rounded-lg border border-border bg-card p-3">
    <header className="grid gap-1">
      <h3 className="text-ui-body font-semibold">{source.title}</h3>
      <p className="text-ui-meta text-muted-foreground">
        {source.fileName} · {sourcePage(source.page)} · <span>示例材料摘录</span>
      </p>
    </header>
    <blockquote className="border-s border-border ps-3 text-read-body">{source.excerpt}</blockquote>
  </article>;
}

const ratioStorage = "ole-gallery:agent-stage:project-material:ratio";

function savedRatio() {
  try {
    const value = Number(window.localStorage.getItem(ratioStorage));
    if (Number.isFinite(value) && value > 0 && value < 100) return value;
  } catch { /* The layout stays usable in storage-restricted previews. */ }
  return 48;
}

export function AgentStageLayoutExperience({ portalReady }: { portalReady: boolean }) {
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<ProjectEvidenceId | null>(null);
  const [ratio, setRatio] = useState(savedRatio);
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<GalleryAttachment>();
  const [messages, setMessages] = useState<StageMessage[]>([]);
  const opener = useRef<HTMLButtonElement | null>(null);
  const workPane = useRef<HTMLDivElement>(null);
  const reading = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const nextMessageId = useRef(0);

  useLayoutEffect(() => {
    if (messages.length && reading.current) reading.current.scrollTop = reading.current.scrollHeight;
  }, [messages.length]);

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  }

  function openWorkPane(next: ProjectEvidenceId | null, trigger: HTMLButtonElement) {
    opener.current = trigger;
    setSource(next);
    setOpen(true);
    requestAnimationFrame(() => workPane.current?.focus({ preventScroll: true }));
  }

  function send(text: string) {
    const message = text.trim();
    if (!message) return;
    const id = ++nextMessageId.current;
    setMessages((current) => [...current, { id, text: message, attachment }]);
    setDraft("");
    setAttachment(undefined);
    input.current?.focus({ preventScroll: true });
  }

  return <section data-agent-experience="stage" aria-label="项目材料工作面" className="agent-stage-layout-demo">
    <AgentStageLayout open={open} onOpenChange={changeOpen} secondaryPercentage={ratio}
      onSecondaryPercentageChange={(value) => {
        setRatio(value);
        try { window.localStorage.setItem(ratioStorage, String(value)); } catch { /* Keep the in-memory width. */ }
      }}
      renderToggle={({ open: expanded, onToggle }) => expanded ?
        <Button size="sm" variant="ghost" onClick={onToggle}>关闭工作面</Button> : null}
      thread={<AgentStageLayout.ThreadPane>
        <div className="agent-stage-reading" ref={reading} role="region" aria-label="项目材料对话" tabIndex={0}>
          <ProjectThread portalReady={portalReady} onOpenSource={openWorkPane}
            onOpenChecklist={(trigger) => openWorkPane(null, trigger)}>
            {messages.map(({ id, text, attachment }) => <ProjectQuestion key={id} text={text} attachment={attachment} />)}
          </ProjectThread>
        </div>
        <div className="agent-stage-composer">
          <GalleryComposer value={draft} onValueChange={setDraft} onSubmit={send} fieldRef={input}
            attachment={attachment} onAttachmentChange={setAttachment} portalReady={portalReady} />
          <p role="status" className="sr-only">{messages.length ? "已发送消息 " + messages.length : ""}</p>
        </div>
      </AgentStageLayout.ThreadPane>}
      stage={<AgentStageLayout.StagePane ref={workPane} tabIndex={-1} role="region" aria-label="右侧工作面"
        className="agent-stage-work-pane" onKeyDown={(event) => {
          if (event.key !== "Escape" || event.defaultPrevented) return;
          event.preventDefault();
          changeOpen(false);
        }}>
        {source ? <SourceArtifact sourceId={source} /> : <ChecklistArtifact />}
      </AgentStageLayout.StagePane>}
      handle={<AgentStageLayout.Handle aria-label="调整工作面宽度" />} />
  </section>;
}
