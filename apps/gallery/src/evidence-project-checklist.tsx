import { Badge, Button, Tabs, TabsList, TabsPanel, TabsTab } from "@ole/ui";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { projectChecklistName, projectChecklistSource, projectChecklistVersions } from "./evidence-project-data";

type Version = keyof typeof projectChecklistVersions;

export function EvidenceProjectChecklist({ versionId, onVersionChange }: {
  versionId: Version;
  onVersionChange: (version: Version) => void;
}) {
  const [copied, setCopied] = useState(false);
  const current = projectChecklistVersions[versionId];
  async function copyChecklist() {
    const rows = current.items.map(({ text, pending }, i) => `${i + 1}. ${pending ? "[待确认] " : ""}${text}`);
    try {
      await navigator.clipboard.writeText([projectChecklistName, current.label, projectChecklistSource, "", ...rows].join("\n"));
      setCopied(true);
    } catch { setCopied(false); }
  }
  return <Tabs data-evidence-checklist="" value={versionId} onValueChange={value => {
    if (value === "draft" || value === "reviewed") { onVersionChange(value); setCopied(false); }
  }}>
    <header className="flex items-center gap-2">
      <h3 className="flex-1 text-ui-title">{projectChecklistName}</h3>
      <Badge size="sm" variant="secondary">{current.statusLabel}</Badge>
      <Button type="button" variant="ghost" size="icon-sm" aria-label="复制清单内容" title={copied ? "已复制" : "复制"} onClick={copyChecklist}>
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      </Button>
    </header>
    <TabsList aria-label="清单版本" size="sm" variant="underline">
      {Object.entries(projectChecklistVersions).map(([id, entry]) => <TabsTab key={id} value={id}>{entry.label}<Badge size="sm" variant="secondary">{entry.items.length} 项</Badge></TabsTab>)}
    </TabsList>
    {Object.entries(projectChecklistVersions).map(([id, entry]) => <TabsPanel key={id} value={id}>
      <p className="text-ui-meta text-muted-foreground">{projectChecklistSource}</p>
      <ol className="mt-3 grid list-decimal gap-2.5 ps-5 text-ui-body">
        {entry.items.map(({ text, pending }) => <li key={text}>{text} {pending && <Badge size="sm" variant="warning">待确认</Badge>}</li>)}
      </ol>
    </TabsPanel>)}
  </Tabs>;
}
