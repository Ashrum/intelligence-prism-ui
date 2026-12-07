import { Badge, Button, Tabs, TabsList, TabsPanel, TabsTab } from "@ole/ui";
import { StageArtifactShell } from "@ole/ui/ai";
import { Check, ClipboardCheck, Copy, Download } from "lucide-react";
import { useState } from "react";
import { projectChecklistName, projectChecklistSource, projectChecklistVersions } from "./agent-artifact-data";

type VersionId = keyof typeof projectChecklistVersions;

function formatChecklist(version: (typeof projectChecklistVersions)[VersionId]) {
  const items = version.items.map(({ text, pending }, idx) => `${idx + 1}. ${pending ? "[待确认] " : ""}${text}`);
  return [projectChecklistName, version.label, projectChecklistSource, "", ...items].join("\n");
}

function exportChecklist(version: (typeof projectChecklistVersions)[VersionId]) {
  const content = formatChecklist(version);
  const url = URL.createObjectURL(new Blob([content + "\n"], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = version.filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ChecklistArtifact({ versionId, onVersionChange, allowExport = true }: {
  versionId: VersionId;
  onVersionChange: (version: VersionId) => void;
  allowExport?: boolean;
}) {
  const [download, setDownload] = useState("");
  const [copied, setCopied] = useState(false);
  const version = projectChecklistVersions[versionId];
  const pendingCount = version.items.filter((item) => item.pending).length;

  function copyContent() {
    void navigator.clipboard?.writeText(formatChecklist(version)).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return <Tabs data-stage-specimen="" value={versionId} onValueChange={(value) => {
    if (value !== "draft" && value !== "reviewed") return;
    onVersionChange(value);
    setDownload("");
    setCopied(false);
  }}>
    <StageArtifactShell status={version.state} statusLabel={version.statusLabel} announcement="polite"
      header={<StageArtifactShell.Header
        icon={<ClipboardCheck className="size-4" />}
        title={projectChecklistName}
        subtitle={`共 ${version.items.length} 项 · ${pendingCount > 0 ? `${pendingCount} 项待确认` : "全部已确认"}`}
      />}
      actions={<Button type="button" variant="ghost" size="icon-sm" aria-label="复制清单内容" title={copied ? "已复制" : "复制"} onClick={copyContent}>
        {copied ? <Check className="size-3.5 text-success-text" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
      </Button>}
      tabs={<StageArtifactShell.Tabs><TabsList aria-label="清单版本" size="sm" variant="underline" className="max-w-full flex-wrap justify-start">
        {Object.entries(projectChecklistVersions).map(([id, entry]) => <TabsTab key={id} value={id}>
          {entry.label}<Badge size="sm" variant="secondary">{entry.items.length} 项</Badge>
        </TabsTab>)}
      </TabsList></StageArtifactShell.Tabs>}
      footer={allowExport && <StageArtifactShell.Footer
        exportLabel={<><Download className="size-3.5" aria-hidden="true" />导出 {version.number} 文本</>}
        onExport={() => {
          exportChecklist(version);
          setDownload("已请求下载 " + version.filename);
        }}>
        <span className="text-xs text-muted-foreground tabular-nums">
          {download || `当前版本 ${version.number} · ${version.filename}`}
        </span>
      </StageArtifactShell.Footer>}>
      <StageArtifactShell.Body>
        {Object.entries(projectChecklistVersions).map(([id, entry]) => <TabsPanel key={id} value={id}
          className="focus-visible:outline-solid focus-visible:outline-[length:var(--ole-border-focus-ring-width)] focus-visible:outline-offset-(--ole-border-focus-ring-offset) focus-visible:outline-ring">
          <p className="text-ui-meta text-muted-foreground">{projectChecklistSource}</p>
          <ol className="mt-3 grid list-decimal gap-2.5 ps-5 text-sm leading-relaxed text-card-foreground">
            {entry.items.map(({ text, pending }) => <li key={text} className="rounded-lg bg-muted/35 px-3 py-2">
              <span>{text}</span>
              {pending && <>{" "}<Badge size="sm" variant="warning">待确认</Badge></>}
            </li>)}
          </ol>
        </TabsPanel>)}
        {allowExport && <p role="status" className="sr-only">{download}</p>}
      </StageArtifactShell.Body>
    </StageArtifactShell>
  </Tabs>;
}

export default function StageArtifactSpecimen() {
  const [versionId, setVersionId] = useState<VersionId>("reviewed");
  return <section className="mx-auto w-full min-w-0 max-w-[44rem]" data-agent-experience="artifact" aria-label="项目材料制品工作面">
    <ChecklistArtifact versionId={versionId} onVersionChange={setVersionId} />
  </section>;
}
