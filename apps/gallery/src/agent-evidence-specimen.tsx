import {
  Button, Field, FieldLabel, PopoverClose, SplitReviewPane, Tabs, TabsList, TabsPanel, TabsTab, Textarea,
} from "@ole/ui";
import { EvidencePopover, Message } from "@ole/ui/ai";
import { FileText } from "@ole/ui/icons";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type Ref } from "react";
import { projectChecklistName, projectChecklistVersions, projectMaterialName } from "./agent-artifact-data";
import { ChecklistArtifact } from "./agent-artifact-specimen";
import "./agent-evidence-specimen.css";

const projectMaterial = {
  id: "project-materials-pdf",
  name: projectMaterialName,
  version: 1,
  pageNumbers: [3, 4],
  pages: {
    3: {
      title: "首期交付范围",
      summary: "先完成桌面端核心链路，统一通用交互后再接入业务场景。",
      excerpt: "聚焦桌面端核心链路，先收口通用交互再叠加业务上下文。",
    },
    4: {
      title: "附件与发送键",
      summary: "弱网下上传失败时保留草稿并就地重试，默认发送方式待确认。",
      excerpt: "弱网下附件上传失败不能丢失已编辑草稿。默认发送快捷键需要单独确认。",
    },
  },
} as const;

const { pageNumbers: pages } = projectMaterial;
const materialVersionLabel = `材料版本 ${projectMaterial.version}`;
const materialIdentity = {
  "data-evidence-source": projectMaterial.id,
  "data-evidence-version": projectMaterial.version,
} as const;
type Page = (typeof pages)[number];
type CitationOrigin = `${"answer" | "sources"}-${Page}`;
type View = "original" | "checklist";
type ChecklistVersion = keyof typeof projectChecklistVersions;
type FocusDestination = CitationOrigin | "surface" | "original";
interface EvidenceSurface {
  origin: CitationOrigin;
  page: Page;
  view: View;
}

function pageLabel(page: Page) {
  return `第 ${page} 页`;
}

function CitationPreview({ page, inline, open, onOpenChange, onOpenSurface, triggerRef }: {
  page: Page;
  inline: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenSurface: () => void;
  triggerRef: Ref<HTMLButtonElement>;
}) {
  const openSurface = useRef<HTMLButtonElement>(null);
  const skipReturnFocus = useRef(false);
  const label = pageLabel(page);
  const evidence = projectMaterial.pages[page];

  return <EvidencePopover open={open} onOpenChange={(next, { reason }) => {
    skipReturnFocus.current = !next && (reason === "outside-press" || reason === "focus-out");
    onOpenChange(next);
  }}>
    <EvidencePopover.Trigger ref={triggerRef} openOnHover={false} className="agent-evidence-citation"
      aria-label={inline ? `查看${label}证据` : undefined}>
      {label}
    </EvidencePopover.Trigger>
    <EvidencePopover.Content title={projectMaterial.name} description={`${label} · ${evidence.title}`}
      {...materialIdentity} data-evidence-page={page}
      collisionPadding={12} className="agent-evidence-popover"
      initialFocus={openSurface} finalFocus={() => !skipReturnFocus.current}>
      <p className="text-ui-meta text-muted-foreground">{materialVersionLabel}</p>
      <blockquote className="agent-evidence-excerpt text-ui-body">{evidence.excerpt}</blockquote>
      <div className="agent-evidence-preview-actions">
        <Button ref={openSurface} size="sm" variant="outline" className="w-fit" onClick={() => {
          skipReturnFocus.current = true;
          onOpenSurface();
        }}>在工作面查看</Button>
        <PopoverClose aria-label="关闭引用预览" render={<Button size="sm" variant="ghost" />}>关闭</PopoverClose>
      </div>
    </EvidencePopover.Content>
  </EvidencePopover>;
}

export default function AgentEvidenceSpecimen({ access }: { access: "readable" | "revoked" }) {
  const readable = access === "readable";
  const [preview, setPreview] = useState<CitationOrigin | null>(null);
  const [surface, setSurface] = useState<EvidenceSurface | null>(null);
  const [versionId, setVersionId] = useState<ChecklistVersion>("reviewed");
  const [draft, setDraft] = useState("");
  const [wide, setWide] = useState(false);
  const host = useRef<HTMLElement>(null);
  const previewTriggers = useRef<Partial<Record<CitationOrigin, HTMLButtonElement | null>>>({});
  const surfaceHeading = useRef<HTMLHeadingElement>(null);
  const originalTab = useRef<HTMLButtonElement>(null);
  const revokedStatus = useRef<HTMLParagraphElement>(null);
  const previousAccess = useRef(access);
  const nextFocus = useRef<FocusDestination | null>(null);
  const surfaceLabel = useId();
  const surfaceOpen = readable && !!surface;
  const mode = surfaceOpen ? wide ? "split" : "secondary" : "primary";

  useLayoutEffect(() => {
    const element = host.current;
    if (!element || !surfaceOpen) return;
    const measure = () => setWide((wasWide) => element.clientWidth >= (wasWide ? 1016 : 1064));
    // A newly opened pane can split at 1016 px. Resizing a full pane back to split needs 1064 px.
    setWide(element.clientWidth >= 1016);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [surfaceOpen]);

  useLayoutEffect(() => {
    if (!readable) {
      nextFocus.current = null;
      if (previousAccess.current !== access) {
        setPreview(null);
        setSurface(null);
        setVersionId("reviewed");
        revokedStatus.current?.focus();
      }
    } else if (nextFocus.current) {
      const target = nextFocus.current;
      nextFocus.current = null;
      const element = target === "surface" ? surfaceHeading.current
        : target === "original" ? originalTab.current : previewTriggers.current[target];
      element?.focus();
    }
    previousAccess.current = access;
  }, [access, readable, surface]);

  function closeSurface() {
    if (!surface) return;
    nextFocus.current = surface.origin;
    setSurface(null);
  }

  function onEscape(event: KeyboardEvent) {
    if (!readable || !surface || preview || event.key !== "Escape" || event.defaultPrevented ||
      event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
    event.preventDefault();
    event.stopPropagation();
    if (surface.view === "checklist") {
      nextFocus.current = "original";
      setSurface({ ...surface, view: "original" });
    } else {
      closeSurface();
    }
  }

  function citation(page: Page, origin: "answer" | "sources") {
    const id: CitationOrigin = `${origin}-${page}`;
    return <CitationPreview key={id} page={page} inline={origin === "answer"} open={preview === id}
      triggerRef={(element) => { previewTriggers.current[id] = element; }}
      onOpenChange={(open) => setPreview((current) => open ? id : current === id ? null : current)}
      onOpenSurface={() => {
        setPreview(null);
        nextFocus.current = "surface";
        setSurface({ origin: id, page, view: "original" });
      }} />;
  }

  return <section ref={host} data-stage-specimen="" data-agent-experience="evidence" data-evidence-mode={mode}
    className="agent-evidence-specimen" aria-label="材料证据" onKeyDown={onEscape}>
    <SplitReviewPane mode={mode} className="h-auto"
      primary={<div hidden={mode === "secondary"} className="agent-evidence-conversation">
        <Message author="你" align="end">梳理这份项目材料的重点，列出待确认事项。</Message>
        <Message author="Agent">
          {readable && <ul className="agent-evidence-findings">
            {pages.map((page) => <li key={page}>{projectMaterial.pages[page].summary}{" "}{citation(page, "answer")}</li>)}
          </ul>}
          <p ref={revokedStatus} role="status" aria-atomic="true" tabIndex={readable ? undefined : -1}
            className="agent-evidence-focus text-ui-body text-muted-foreground">{readable ? "" : "来源访问已撤回"}</p>
        </Message>
        {readable && <section aria-label="来源" className="agent-evidence-sources">
          <div className="agent-evidence-source-head">
            <h2 className="text-ui-meta font-semibold">来源</h2>
            <span className="text-ui-meta text-muted-foreground">1 份文件 · 2 处引用</span>
          </div>
          <div className="agent-evidence-source-row" {...materialIdentity}>
            <span className="agent-evidence-file text-ui-body"><FileText aria-hidden="true" />{projectMaterial.name}</span>
            {pages.map((page) => citation(page, "sources"))}
          </div>
        </section>}
        <Field>
          <FieldLabel>后续跟进草稿</FieldLabel>
          <Textarea size="sm" rows={2} value={draft} onChange={(event) => setDraft(event.currentTarget.value)} />
        </Field>
      </div>}
      secondary={readable && surface && <section className="agent-evidence-surface" aria-labelledby={surfaceLabel}>
        <header className="agent-evidence-surface-header">
          <h2 ref={surfaceHeading} tabIndex={-1} id={surfaceLabel}
            className="agent-evidence-focus text-ui-title">证据工作面</h2>
          <Button size="sm" variant="ghost" onClick={closeSurface}>关闭工作面</Button>
        </header>
        <Tabs value={surface.view} onValueChange={(view) => {
          if (view === "original" || view === "checklist") setSurface({ ...surface, view });
        }}>
          <TabsList aria-label="工作面视图" size="sm" variant="underline" className="max-w-full flex-wrap justify-start">
            <TabsTab ref={originalTab} value="original">原文</TabsTab>
            <TabsTab value="checklist">{projectChecklistName}</TabsTab>
          </TabsList>
          <TabsPanel value="original" {...materialIdentity} data-evidence-page={surface.page} className="agent-evidence-focus">
            <Tabs value={surface.page} onValueChange={(page) => {
              if (page === 3 || page === 4) setSurface({ ...surface, page });
            }}>
              <div className="agent-evidence-source-head">
                <p className="text-ui-body font-medium wrap-anywhere">{projectMaterial.name}</p>
                <p className="text-ui-meta text-muted-foreground">{materialVersionLabel}</p>
              </div>
              <TabsList aria-label="原文页码" size="sm" className="max-w-full flex-wrap justify-start">
                {pages.map((page) => <TabsTab key={page} value={page}>{pageLabel(page)}</TabsTab>)}
              </TabsList>
              {pages.map((page) => <TabsPanel key={page} value={page} className="agent-evidence-focus agent-evidence-page">
                <h3 className="text-ui-body font-semibold">{projectMaterial.pages[page].title}</h3>
                <blockquote className="agent-evidence-excerpt text-ui-body">{projectMaterial.pages[page].excerpt}</blockquote>
              </TabsPanel>)}
            </Tabs>
          </TabsPanel>
          <TabsPanel value="checklist" className="agent-evidence-focus">
            <ChecklistArtifact versionId={versionId} onVersionChange={setVersionId} allowExport={false} />
          </TabsPanel>
        </Tabs>
      </section>} />
  </section>;
}
