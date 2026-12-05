import { Button, Tabs, TabsList, TabsPanel, TabsTab } from "@ole/ui";
import { FileText, PanelRightOpen } from "lucide-react";
import { AgentMessage, AgentStageLayout, EvidencePopover, SourcesBar, StageArtifactShell } from "@ole/ui/ai";
import { useRef, useState } from "react";
import "./agent-stage-demos.css";

const materialName = "项目材料.pdf";
const projectPrompt = "梳理这份项目材料的重点，列出待确认事项。";
const checklistName = "项目核对清单";

const sources = [
  { id: "scope", group: "项目范围", location: "第 3 页", title: "首期交付范围",
    excerpt: "聚焦桌面端核心链路，先收口通用交互再叠加业务上下文。" },
  { id: "risks", group: "交互与风险", location: "第 4 页", title: "附件与发送键",
    excerpt: "弱网下附件上传失败不能丢失已编辑草稿。默认发送快捷键需要单独确认。" },
] as const;
type ProjectSource = (typeof sources)[number];

export const projectRecoveryRule = {
  draft: "请确认附件失败后是否继续保留编辑草稿。",
  reviewed: "附件上传失败后保留草稿，并支持就地重试。",
} as const;

const versions = {
  draft: { label: "V1 草稿", state: "unsynced", statusLabel: "待同步", filename: "项目核对清单-V1.txt", items: [
    "请确认首期是否只覆盖桌面端核心链路。",
    projectRecoveryRule.draft,
  ] },
  reviewed: { label: "V2 已确认", state: "synced", statusLabel: "已同步", filename: "项目核对清单-V2.txt", items: [
    "首期交付聚焦桌面端核心链路。",
    projectRecoveryRule.reviewed,
    "默认发送快捷键仍待确认，暂保留手动发送。",
  ] },
} as const;
type VersionId = keyof typeof versions;

function SourceEvidence({ source, portalReady, onOpenSource }: {
  source: ProjectSource;
  portalReady: boolean;
  onOpenSource?: (source: ProjectSource, opener: HTMLButtonElement | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const label = `${materialName} · ${source.location}`;

  if (!portalReady) return <span className="text-ui-meta text-muted-foreground">{label}</span>;
  return <EvidencePopover open={open} onOpenChange={setOpen}>
    <EvidencePopover.Trigger render={<SourcesBar.Pill ref={trigger} />}>{label}</EvidencePopover.Trigger>
    <EvidencePopover.Content align="start" title={materialName} description={`${source.title} · ${source.location}`}>
      <p>{source.excerpt}</p>
      {onOpenSource && <Button size="sm" variant="outline" className="mt-2" onClick={() => {
        setOpen(false);
        onOpenSource(source, trigger.current);
      }}><PanelRightOpen aria-hidden="true" />在工作面查看</Button>}
    </EvidencePopover.Content>
  </EvidencePopover>;
}

function ProjectSources({ portalReady, onOpenSource }: {
  portalReady: boolean;
  onOpenSource?: (source: ProjectSource, opener: HTMLButtonElement | null) => void;
}) {
  return <SourcesBar ariaLabel="项目材料来源">
    {sources.map((source) => <SourcesBar.Group key={source.id} label={source.group}>
      <SourceEvidence source={source} portalReady={portalReady} onOpenSource={onOpenSource} />
    </SourcesBar.Group>)}
  </SourcesBar>;
}

function ProjectThread({ portalReady, onOpenSource, onOpenChecklist }: {
  portalReady: boolean;
  onOpenSource?: (source: ProjectSource, opener: HTMLButtonElement | null) => void;
  onOpenChecklist?: (opener: HTMLButtonElement) => void;
}) {
  return <div className="agent-stage-thread">
    <AgentMessage variant="conversation" align="end" aria-label="我的消息">
      <AgentMessage.Body>
        <p>{projectPrompt}</p>
        <span className="inline-flex items-center gap-1.5 text-ui-meta text-muted-foreground">
          <FileText size={14} aria-hidden="true" />{materialName} · 2.4 MB · 14 页
        </span>
      </AgentMessage.Body>
    </AgentMessage>
    <AgentMessage variant="conversation" aria-label="回复">
      <AgentMessage.Body>
        <h2 className="font-semibold">核心要点梳理</h2>
        <p>{sources[0].excerpt}</p>
        <p>{sources[1].excerpt}</p>
      </AgentMessage.Body>
      <ProjectSources portalReady={portalReady} onOpenSource={onOpenSource} />
      {onOpenChecklist && <Button size="sm" variant="outline" className="justify-self-start"
        onClick={(event) => onOpenChecklist(event.currentTarget)}>
        <FileText aria-hidden="true" />打开项目核对清单
      </Button>}
    </AgentMessage>
  </div>;
}

export function SourcesBarExperience({ portalReady }: { portalReady: boolean }) {
  return <section data-agent-experience="sources" aria-label="项目材料来源分组">
    <ProjectThread portalReady={portalReady} />
  </section>;
}

function exportChecklist(version: (typeof versions)[VersionId]) {
  const content = [checklistName, version.label, `${materialName} · 第 3–4 页`, "", ...version.items].join("\n");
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
  const version = versions[versionId];

  function changeVersion(value: unknown) {
    if (value !== "draft" && value !== "reviewed") return;
    setVersionId(value);
    setDownload("");
  }

  return <Tabs value={versionId} onValueChange={changeVersion}>
    <StageArtifactShell status={version.state} statusLabel={version.statusLabel}
      header={<StageArtifactShell.Header title={checklistName} />}
      tabs={<StageArtifactShell.Tabs><TabsList aria-label="清单版本" size="sm" variant="underline">
        <TabsTab value="draft">{versions.draft.label}</TabsTab>
        <TabsTab value="reviewed">{versions.reviewed.label}</TabsTab>
      </TabsList></StageArtifactShell.Tabs>}
      footer={<StageArtifactShell.Footer exportLabel="导出文本" onExport={() => {
        exportChecklist(version);
        setDownload(`已请求下载 ${version.filename}`);
      }} />}>
      <StageArtifactShell.Body>
        {Object.entries(versions).map(([id, entry]) => <TabsPanel key={id} value={id}>
          <p className="text-ui-meta text-muted-foreground">{materialName} · 第 3–4 页</p>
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

function SourceArtifact({ source }: { source: ProjectSource }) {
  return <StageArtifactShell status="synced" statusLabel="固定版原文"
    header={<StageArtifactShell.Header title={materialName} />}>
    <StageArtifactShell.Body>
      <p className="text-ui-meta text-muted-foreground">{source.title} · {source.location}</p>
      <blockquote className="mt-3 border-s border-border ps-3">{source.excerpt}</blockquote>
    </StageArtifactShell.Body>
  </StageArtifactShell>;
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
  const [source, setSource] = useState<ProjectSource | null>(null);
  const [ratio, setRatio] = useState(savedRatio);
  const opener = useRef<HTMLButtonElement | null>(null);

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  }

  function openSource(next: ProjectSource, trigger: HTMLButtonElement | null) {
    opener.current = trigger;
    setSource(next);
    setOpen(true);
  }

  return <section data-agent-experience="stage" aria-label="项目材料工作面" className="agent-stage-layout-demo">
    <AgentStageLayout open={open} onOpenChange={changeOpen} secondaryPercentage={ratio}
      onSecondaryPercentageChange={(value) => {
        setRatio(value);
        try { window.localStorage.setItem(ratioStorage, String(value)); } catch { /* Keep the in-memory width. */ }
      }}
      renderToggle={({ open: expanded, onToggle }) => expanded ?
        <Button size="sm" variant="ghost" onClick={onToggle}>关闭工作面</Button> : null}
      thread={<AgentStageLayout.ThreadPane><ProjectThread portalReady={portalReady} onOpenSource={openSource}
        onOpenChecklist={(trigger) => { opener.current = trigger; setSource(null); setOpen(true); }} />
      </AgentStageLayout.ThreadPane>}
      stage={<AgentStageLayout.StagePane>
        {source ? <SourceArtifact source={source} /> : <ChecklistArtifact />}
      </AgentStageLayout.StagePane>}
      handle={<AgentStageLayout.Handle aria-label="调整工作面宽度" />} />
  </section>;
}
