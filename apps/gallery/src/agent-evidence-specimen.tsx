import {
  Button, Field, FieldDescription, FieldLabel, PopoverClose, SplitReviewPane, Tabs, TabsList,
  TabsPanel, TabsTab, Textarea,
} from "@ole/ui";
import { EvidencePopover, Message } from "@ole/ui/ai";
import { ArrowRight, FileText, X } from "@ole/ui/icons";
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type Ref } from "react";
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
      excerpt: "聚焦桌面端核心链路，先收口通用交互再叠加业务上下文。",
    },
    4: {
      title: "附件与发送键",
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
type EvidenceOrigin = CitationOrigin | "document";
type View = "original" | "checklist";
type ChecklistVersion = keyof typeof projectChecklistVersions;
type FocusDestination = EvidenceOrigin | "surface" | "original";

interface EvidenceSurface {
  origin: EvidenceOrigin;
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
  const readOriginal = useRef<HTMLButtonElement>(null);
  const hoverPreview = useRef(false);
  const skipReturnFocus = useRef(false);
  const label = pageLabel(page);
  const evidence = projectMaterial.pages[page];

  function showOriginal() {
    skipReturnFocus.current = true;
    onOpenSurface();
  }

  return <EvidencePopover open={open} onOpenChange={(next, details) => {
    const { reason } = details;
    // A press on an already previewed citation follows it to the matching page.
    if (open && hoverPreview.current && reason === "trigger-press") {
      details.cancel();
      showOriginal();
      return;
    }
    hoverPreview.current = next && reason === "trigger-hover";
    skipReturnFocus.current = !next && (reason === "outside-press" || reason === "focus-out");
    onOpenChange(next);
  }}>
    <EvidencePopover.Trigger ref={triggerRef} openOnHover
      className={inline ? "agent-evidence-citation" : "agent-evidence-source-citation"}
      render={<Button size="xs" variant={inline ? "link" : "ghost"} />}
      aria-label={inline ? `查看${label}证据` : undefined}>
      {label}
    </EvidencePopover.Trigger>
    <EvidencePopover.Content
      title={<span className="agent-evidence-preview-name"><FileText className="size-4" />{projectMaterial.name}</span>}
      description={`${label} · ${evidence.title}`}
      {...materialIdentity} data-evidence-page={page}
      collisionPadding={12} sideOffset={6} className="agent-evidence-popover"
      initialFocus={readOriginal} finalFocus={() => !skipReturnFocus.current}>
      <PopoverClose aria-label="关闭引用预览"
        render={<Button size="icon-xs" variant="ghost" className="agent-evidence-preview-close" />}><X /></PopoverClose>
      <blockquote className="agent-evidence-preview-excerpt text-ui-body">{evidence.excerpt}</blockquote>
      <div className="agent-evidence-preview-footer">
        <span className="text-ui-meta text-muted-foreground">{materialVersionLabel}</span>
        <Button ref={readOriginal} size="sm" variant="link" onClick={showOriginal}>
          查看原文<ArrowRight className="size-3.5" />
        </Button>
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
  const evidenceTriggers = useRef<Partial<Record<EvidenceOrigin, HTMLButtonElement | null>>>({});
  const surfaceHeading = useRef<HTMLHeadingElement>(null);
  const originalTab = useRef<HTMLButtonElement>(null);
  const revokedStatus = useRef<HTMLParagraphElement>(null);
  const previousAccess = useRef(access);
  const nextFocus = useRef<FocusDestination | null>(null);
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
        : target === "original" ? originalTab.current : evidenceTriggers.current[target];
      element?.focus();
    }
    previousAccess.current = access;
  }, [access, readable, surface]);

  function openOriginal(origin: EvidenceOrigin, page: Page) {
    setPreview(null);
    nextFocus.current = "surface";
    setSurface({ origin, page, view: "original" });
  }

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
      triggerRef={(element) => { evidenceTriggers.current[id] = element; }}
      onOpenChange={(open) => setPreview((current) => open ? id : current === id ? null : current)}
      onOpenSurface={() => openOriginal(id, page)} />;
  }

  return <section ref={host} data-stage-specimen="" data-agent-experience="evidence" data-evidence-mode={mode}
    className="agent-evidence-specimen" aria-label="材料证据" onKeyDown={onEscape}>
    <SplitReviewPane mode={mode} defaultSecondarySize={500} resizeLabel="调整对话与原文宽度" className="h-auto"
      primary={<div hidden={mode === "secondary"} className="agent-evidence-conversation">
        <div className="agent-evidence-thread">
          <Message align="end" aria-label="你的提问" className="agent-evidence-user-message">
            <p className="agent-evidence-question text-read-body">梳理这份项目材料的重点，列出待确认事项。</p>
          </Message>
          <div className="agent-evidence-reply">
            <Message aria-label="OLE Agent 的回复">
              {readable && <div className="agent-evidence-answer">
                <p>
                  <strong>首期聚焦桌面端核心流程</strong>，先统一通用交互，再接入各业务场景。{" "}{citation(3, "answer")}
                </p>
                <p>
                  弱网下即使附件上传失败，也要保留已写的草稿。现在还需要确认的是<strong>默认用哪个快捷键发送</strong>。{" "}
                  {citation(4, "answer")}
                </p>
              </div>}
              <p ref={revokedStatus} role="status" aria-atomic="true" tabIndex={readable ? undefined : -1}
                className={readable ? "sr-only" : "agent-evidence-focus text-read-body text-muted-foreground"}>
                {readable ? "" : "来源访问已撤回"}
              </p>
            </Message>
            {readable && <section aria-label="来源" className="agent-evidence-sources">
              <span className="text-ui-meta text-muted-foreground" aria-hidden="true">来源</span>
              <div className="agent-evidence-source-row" {...materialIdentity}>
                <Button ref={(element) => { evidenceTriggers.current.document = element; }} size="sm" variant="ghost"
                  className="agent-evidence-file" onClick={() => openOriginal("document", pages[0])}>
                  <FileText className="size-4" /><span>{projectMaterial.name}</span>
                </Button>
                {pages.map((page) => citation(page, "sources"))}
              </div>
            </section>}
          </div>
        </div>
        <Field className="agent-evidence-draft">
          <FieldLabel className="sr-only">后续跟进草稿</FieldLabel>
          <Textarea unstyled rows={1} value={draft} placeholder="记下还要核对的问题…"
            className="agent-evidence-draft-input" data-agent-evidence-draft-text=""
            onChange={(event) => setDraft(event.currentTarget.value)} />
          <FieldDescription className={draft.trim() ? "agent-evidence-draft-description text-ui-meta" : "sr-only"}>
            仅本页暂存
          </FieldDescription>
        </Field>
      </div>}
      secondary={readable && surface && <section className="agent-evidence-surface" aria-label="证据工作面">
        <header className="agent-evidence-surface-header">
          <div className="agent-evidence-document">
            <span className="agent-evidence-document-icon"><FileText className="size-4" /></span>
            <div>
              <h2 ref={surfaceHeading} tabIndex={-1} className="agent-evidence-focus text-ui-title">{projectMaterial.name}</h2>
              <p className="text-ui-meta text-muted-foreground">{materialVersionLabel}</p>
            </div>
          </div>
          <Button size="icon-sm" variant="ghost" aria-label="关闭工作面" onClick={closeSurface}><X /></Button>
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
              <div className="agent-evidence-pagination">
                <span className="text-ui-meta text-muted-foreground">原文节选</span>
                <TabsList aria-label="原文页码" size="sm" className="max-w-full flex-wrap justify-start">
                  {pages.map((page) => <TabsTab key={page} value={page}>{pageLabel(page)}</TabsTab>)}
                </TabsList>
              </div>
              {pages.map((page) => <TabsPanel key={page} value={page} className="agent-evidence-focus agent-evidence-page">
                <h3 className="agent-evidence-page-title">{projectMaterial.pages[page].title}</h3>
                <blockquote className="text-read-body">{projectMaterial.pages[page].excerpt}</blockquote>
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
