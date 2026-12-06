import { Badge, Tabs, TabsList, TabsPanel, TabsTab } from "@ole/ui";
import { StageArtifactShell } from "@ole/ui/ai";
import { useState } from "react";
import { projectChecklistName, projectChecklistSource, projectChecklistVersions } from "./agent-artifact-data";

type VersionId = keyof typeof projectChecklistVersions;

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

export function ChecklistArtifact({ versionId, onVersionChange, allowExport = true }: {
  versionId: VersionId;
  onVersionChange: (version: VersionId) => void;
  allowExport?: boolean;
}) {
  const [download, setDownload] = useState("");
  const version = projectChecklistVersions[versionId];

  return <Tabs data-stage-specimen="" value={versionId} onValueChange={(value) => {
    if (value !== "draft" && value !== "reviewed") return;
    onVersionChange(value);
    setDownload("");
  }}>
    <StageArtifactShell status={version.state} statusLabel={version.statusLabel} announcement="polite"
      header={<StageArtifactShell.Header title={projectChecklistName} />}
      tabs={<StageArtifactShell.Tabs><TabsList aria-label="清单版本" size="sm" variant="underline" className="max-w-full flex-wrap justify-start">
        {Object.entries(projectChecklistVersions).map(([id, entry]) => <TabsTab key={id} value={id}>
          {entry.label}<Badge size="sm" variant="secondary">{entry.items.length} 项</Badge>
        </TabsTab>)}
      </TabsList></StageArtifactShell.Tabs>}
      footer={allowExport && <StageArtifactShell.Footer exportLabel={"导出 " + version.number + " 文本"} onExport={() => {
        exportChecklist(version);
        setDownload("已请求下载 " + version.filename);
      }} />}>
      <StageArtifactShell.Body>
        {Object.entries(projectChecklistVersions).map(([id, entry]) => <TabsPanel key={id} value={id}
          className="focus-visible:outline-solid focus-visible:outline-[length:var(--ole-border-focus-ring-width)] focus-visible:outline-offset-(--ole-border-focus-ring-offset) focus-visible:outline-ring">
          <p className="text-ui-meta text-muted-foreground">{projectChecklistSource}</p>
          <ol className="mt-3 grid list-decimal gap-2 ps-5">
            {entry.items.map(({ text, pending }) => <li key={text}>
              {text}{pending && <>{" "}<Badge size="sm" variant="outline">待确认</Badge></>}
            </li>)}
          </ol>
        </TabsPanel>)}
        {allowExport && <p role="status" className={download ? "mt-3 text-ui-meta text-muted-foreground" : "sr-only"}>{download}</p>}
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
