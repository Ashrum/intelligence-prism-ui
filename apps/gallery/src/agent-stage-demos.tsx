import { Badge, Button, Tabs, TabsList, TabsPanel, TabsTab } from "@ole/ui";
import { ArrowLeft, FileText, PanelRightOpen, X } from "lucide-react";
import { AgentMessage, AgentStageLayout, EvidencePopover, SourcesBar, StageArtifactShell } from "@ole/ui/ai";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { GalleryComposer, ProjectAttachmentLabel, type GalleryAttachment } from "./agent-gallery-composer";
import { materialName, materialSize, projectEvidence, projectFindings, projectReplyTitle, projectRequest, type ProjectEvidenceId } from "./agent-project-flow";
import {
  projectChecklistName, projectChecklistSource, projectChecklistVersions, projectEvidenceGroups, projectSourceFiles, projectSourcesCount,
} from "./agent-stage-data";
import "./agent-stage-demos.css";

export { projectRecoveryRule } from "./agent-stage-data";

type OpenSource = (source: ProjectEvidenceId, opener: HTMLButtonElement) => void;
type VersionId = keyof typeof projectChecklistVersions;
type WorkPaneTarget = ProjectEvidenceId | "checklist";
type StageMessage = { id: number; text: string; attachment?: GalleryAttachment };

const sourcePage = (page: number) => "第 " + page + " 页";

function SourceEvidence({ sourceId, inline, current, portalReady, onOpenSource }: {
  sourceId: ProjectEvidenceId;
  inline?: boolean;
  current?: boolean;
  portalReady: boolean;
  onOpenSource?: OpenSource;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const source = projectEvidence[sourceId];
  const page = sourcePage(source.page);
  const location = source.fileName + " · " + page;
  const name = inline ? source.title + " · " + location : location;
  if (!portalReady) return <span className="text-ui-meta text-muted-foreground">{page}</span>;

  return <EvidencePopover open={open} onOpenChange={setOpen}>
    <EvidencePopover.Trigger ref={trigger} aria-label={name} aria-current={current ? "true" : undefined}
      className={current ? "agent-stage-current-source" : undefined}
      render={inline ? undefined : <SourcesBar.Pill />}>
      {page}
    </EvidencePopover.Trigger>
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

function ProjectSources({ current, portalReady, onOpenSource }: {
  current?: WorkPaneTarget;
  portalReady: boolean;
  onOpenSource?: OpenSource;
}) {
  return <SourcesBar ariaLabel="项目材料来源" className="agent-source-files" defaultOpen
    summary={<span className="agent-sources-summary"><span>来源</span>
      <span className="text-ui-meta text-muted-foreground">{projectSourcesCount}</span>
    </span>}>
    {projectSourceFiles.map(({ name, references }) => <section key={name} aria-label={name} className="agent-source-file">
      <div className="agent-source-file-name"><FileText size={15} aria-hidden="true" />{name}</div>
      <div className="agent-source-groups">
        {references.map(({ id }) => <SourcesBar.Group key={id} label={projectEvidenceGroups[id]}>
          <SourceEvidence sourceId={id} current={current === id} portalReady={portalReady} onOpenSource={onOpenSource} />
        </SourcesBar.Group>)}
      </div>
    </section>)}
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

function ProjectReply({ current, currentVersion, portalReady, onOpenSource, onOpenChecklist }: {
  current?: WorkPaneTarget;
  currentVersion?: VersionId;
  portalReady: boolean;
  onOpenSource?: OpenSource;
  onOpenChecklist?: (opener: HTMLButtonElement) => void;
}) {
  const versionId = useId();
  const checklistCurrent = current === "checklist" && currentVersion !== undefined;
  return <AgentMessage variant="conversation" aria-label="回复">
    <AgentMessage.Body className="agent-stage-claims text-read-body">
      <h2 className="text-ui-title">{projectReplyTitle}</h2>
      {projectFindings.map(({ id, label, text, sourceId }) => <p key={id}>
        <strong>{label}：</strong>{text}
        {sourceId && <>{" "}<SourceEvidence sourceId={sourceId} inline current={current === sourceId}
          portalReady={portalReady} onOpenSource={onOpenSource} /></>}
      </p>)}
    </AgentMessage.Body>
    <ProjectSources current={current} portalReady={portalReady} onOpenSource={onOpenSource} />
    {onOpenChecklist && <div className="agent-stage-checklist-link">
      <Button size="sm" variant={checklistCurrent ? "secondary" : "outline"} aria-current={checklistCurrent ? "true" : undefined}
        aria-describedby={checklistCurrent ? versionId : undefined} onClick={(event) => onOpenChecklist(event.currentTarget)}>
        <FileText aria-hidden="true" />打开项目核对清单
      </Button>
      {checklistCurrent && <span id={versionId} className="text-ui-meta text-muted-foreground">
        {projectChecklistVersions[currentVersion].label}
      </span>}
    </div>}
  </AgentMessage>;
}

export function SourcesBarExperience({ portalReady }: { portalReady: boolean }) {
  return <section data-agent-experience="sources" className="agent-stage-thread" aria-label="项目材料来源分组">
    <ProjectReply portalReady={portalReady} />
  </section>;
}

function exportChecklist(version: (typeof projectChecklistVersions)[VersionId]) {
  const items = version.items.map(({ text, pending }) => pending ? "[待确认] " + text : text);
  const content = [projectChecklistName, version.label, projectChecklistSource, "", ...items].join("\n");
  const url = URL.createObjectURL(new Blob([content + "\n"], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = version.filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ChecklistArtifact({ versionId, onVersionChange }: { versionId: VersionId; onVersionChange: (version: VersionId) => void }) {
  const [download, setDownload] = useState("");
  const version = projectChecklistVersions[versionId];

  return <Tabs value={versionId} onValueChange={(value) => {
    if (value !== "draft" && value !== "reviewed") return;
    onVersionChange(value);
    setDownload("");
  }}>
    <StageArtifactShell status={version.state} statusLabel={version.statusLabel}
      header={<StageArtifactShell.Header title={projectChecklistName} />}
      tabs={<StageArtifactShell.Tabs><TabsList aria-label="清单版本" size="sm" variant="underline">
        {Object.entries(projectChecklistVersions).map(([id, entry]) => <TabsTab key={id} value={id}>
          {entry.label}<Badge size="sm" variant="secondary">{entry.items.length} 项</Badge>
        </TabsTab>)}
      </TabsList></StageArtifactShell.Tabs>}
      footer={<StageArtifactShell.Footer exportLabel={"导出 " + version.number + " 文本"} onExport={() => {
        exportChecklist(version);
        setDownload("已请求下载 " + version.filename);
      }} />}>
      <StageArtifactShell.Body>
        {Object.entries(projectChecklistVersions).map(([id, entry]) => <TabsPanel key={id} value={id}>
          <p className="text-ui-meta text-muted-foreground">{projectChecklistSource}</p>
          <ol className="agent-checklist-items">
            {entry.items.map(({ text, pending }) => <li key={text}>
              {text}{pending && <>{" "}<Badge size="sm" variant="outline">待确认</Badge></>}
            </li>)}
          </ol>
        </TabsPanel>)}
        <p role="status" className={download ? "mt-3 text-ui-meta text-muted-foreground" : "sr-only"}>{download}</p>
      </StageArtifactShell.Body>
    </StageArtifactShell>
  </Tabs>;
}

export function StageArtifactShellExperience() {
  const [versionId, setVersionId] = useState<VersionId>("reviewed");
  return <section className="agent-stage-artifact-demo" data-agent-experience="artifact" aria-label="项目材料制品工作面">
    <ChecklistArtifact versionId={versionId} onVersionChange={setVersionId} />
  </section>;
}

function SourceArtifact({ sourceId }: { sourceId: ProjectEvidenceId }) {
  const source = projectEvidence[sourceId];
  return <article data-agent-stage-source={sourceId} className="grid min-w-0 gap-3 rounded-lg border border-border bg-card p-3">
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
  const [target, setTarget] = useState<WorkPaneTarget>();
  const [versionId, setVersionId] = useState<VersionId>("reviewed");
  const [ratio, setRatio] = useState(savedRatio);
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<GalleryAttachment>();
  const [messages, setMessages] = useState<StageMessage[]>([]);
  const opener = useRef<HTMLButtonElement | null>(null);
  const workPane = useRef<HTMLDivElement>(null);
  const reading = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const nextMessageId = useRef(0);
  const workPaneTitle = target === "checklist" ? projectChecklistName
    : target ? projectEvidence[target].title : undefined;

  useLayoutEffect(() => {
    if (messages.length && reading.current) reading.current.scrollTop = reading.current.scrollHeight;
  }, [messages.length]);

  function closeWorkPane() {
    setTarget(undefined);
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  }

  function openWorkPane(next: WorkPaneTarget, trigger: HTMLButtonElement) {
    opener.current = trigger;
    setTarget(next);
    requestAnimationFrame(() => workPane.current?.focus({ preventScroll: true }));
  }

  function returnToDraft() {
    const field = input.current;
    if (!field) return;
    if (field.closest("[inert]")) {
      setTarget(undefined);
      requestAnimationFrame(() => field.focus({ preventScroll: true }));
    } else field.focus({ preventScroll: true });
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
    <AgentStageLayout open={target !== undefined} onOpenChange={(open) => { if (!open) closeWorkPane(); }}
      secondaryPercentage={ratio} onSecondaryPercentageChange={(value) => {
        setRatio(value);
        try { window.localStorage.setItem(ratioStorage, String(value)); } catch { /* Keep the in-memory width. */ }
      }}
      renderToggle={() => null}
      thread={<AgentStageLayout.ThreadPane>
        <div className="agent-stage-reading" ref={reading} role="region" aria-label="项目材料对话" tabIndex={0}>
          <div className="agent-stage-thread">
            <ProjectQuestion text={projectRequest} attachment={{ name: materialName, detail: materialSize }} />
            <ProjectReply current={target} currentVersion={versionId} portalReady={portalReady} onOpenSource={openWorkPane}
              onOpenChecklist={(trigger) => openWorkPane("checklist", trigger)} />
            {messages.map(({ id, text, attachment }) => <ProjectQuestion key={id} text={text} attachment={attachment} />)}
          </div>
        </div>
        <div className="agent-stage-composer">
          <GalleryComposer value={draft} onValueChange={setDraft} onSubmit={send} fieldRef={input}
            attachment={attachment} onAttachmentChange={setAttachment} portalReady={portalReady} />
          <p role="status" className="sr-only">{messages.length ? "已发送消息 " + messages.length : ""}</p>
        </div>
      </AgentStageLayout.ThreadPane>}
      stage={<AgentStageLayout.StagePane ref={workPane} tabIndex={-1} role="region"
        aria-label={workPaneTitle ? "右侧工作面 · " + workPaneTitle : "右侧工作面"}
        className="agent-stage-work-pane" onKeyDown={(event) => {
          if (event.key !== "Escape" || event.defaultPrevented) return;
          event.preventDefault();
          if (event.target === event.currentTarget) closeWorkPane();
          else event.currentTarget.focus({ preventScroll: true });
        }}>
        {target && <>
          <div className="agent-stage-work-actions">
            <Button size="sm" variant="ghost" onClick={returnToDraft}><ArrowLeft aria-hidden="true" />回到草稿</Button>
            <Button size="sm" variant="ghost" onClick={closeWorkPane}><X aria-hidden="true" />关闭工作面</Button>
          </div>
          {target === "checklist" ? <ChecklistArtifact versionId={versionId} onVersionChange={setVersionId} />
            : <SourceArtifact sourceId={target} />}
        </>}
      </AgentStageLayout.StagePane>}
      handle={<AgentStageLayout.Handle aria-label="调整工作面宽度" />} />
  </section>;
}
