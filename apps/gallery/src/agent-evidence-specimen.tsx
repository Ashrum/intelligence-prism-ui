import {
  Button, Field, FieldDescription, FieldLabel, PopoverClose, SplitReviewPane, Tabs, TabsList,
  TabsPanel, TabsTab, Textarea, type SplitReviewPaneMode,
} from "@ole/ui";
import { AgentMessage, ConfidenceBadge, EvidencePopover, SourcesBar } from "@ole/ui/ai";
import { ArrowRight, FileText, X } from "@ole/ui/icons";
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from "react";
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
type EvidenceOrigin = CitationOrigin | "document" | "split" | "secondary";
type View = "original" | "checklist";
type ChecklistVersion = keyof typeof projectChecklistVersions;
type FocusDestination = EvidenceOrigin | "surface" | "original";
type Preset = SplitReviewPaneMode | "revoked";

interface EvidenceSurface {
  origin: EvidenceOrigin | null;
  page: Page;
  view: View;
}

function pageLabel(page: Page) {
  return `第 ${page} 页`;
}

function CitationPreview({ page, inline, current, open, onOpenChange, onOpenSurface, triggerRef }: {
  page: Page;
  inline: boolean;
  current: boolean;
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
      render={inline ? undefined : <SourcesBar.Pill />}
      aria-current={current || undefined}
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

interface ReviewControls {
  readable: boolean;
  requestedMode: SplitReviewPaneMode;
  mode: SplitReviewPaneMode;
  secondaryPercentage: number;
  changeMode: (mode: SplitReviewPaneMode) => void;
  resetPercentage: () => void;
  setModeTrigger: (mode: "split" | "secondary", element: HTMLButtonElement | null) => void;
}

const initialSurface: EvidenceSurface = { origin: null, page: pages[0], view: "original" };
const modeForPreset = (preset: Preset) => preset === "revoked" ? "primary" : preset;

export function AgentEvidenceReview({ preset, renderControls }: {
  preset: Preset;
  renderControls?: (controls: ReviewControls) => ReactNode;
}) {
  const readable = preset !== "revoked";
  const hasControls = renderControls !== undefined;
  const [preview, setPreview] = useState<CitationOrigin | null>(null);
  const [surface, setSurface] = useState(initialSurface);
  const [requestedMode, setRequestedMode] = useState(() => modeForPreset(preset));
  const [versionId, setVersionId] = useState<ChecklistVersion>("reviewed");
  const [sourcesOpen, setSourcesOpen] = useState(true);
  const [draft, setDraft] = useState("");
  const [wide, setWide] = useState(false);
  const [preferredPercentage, setPreferredPercentage] = useState<number | undefined>(50);
  const [measuredPercentage, setMeasuredPercentage] = useState(50);
  const host = useRef<HTMLElement>(null);
  const evidenceTriggers = useRef<Partial<Record<EvidenceOrigin, HTMLButtonElement | null>>>({});
  const surfaceHeading = useRef<HTMLHeadingElement>(null);
  const originalTab = useRef<HTMLButtonElement>(null);
  const revokedStatus = useRef<HTMLParagraphElement>(null);
  const previousPreset = useRef(preset);
  const nextFocus = useRef<FocusDestination | null>(null);
  const mode = !readable ? "primary" : requestedMode === "split" && !wide ? "secondary" : requestedMode;
  const surfaceOpen = mode !== "primary";

  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    // Allow true side-by-side split inside desktop Gallery canvases (~920px+) while collapsing on narrow viewports.
    setWide(element.clientWidth >= 760);
    const observer = new ResizeObserver(() => {
      setWide((wasWide) => element.clientWidth >= (wasWide ? 760 : 800));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [surfaceOpen]);

  useLayoutEffect(() => {
    if (!hasControls || mode !== "split") return;
    const primary = host.current?.querySelector<HTMLElement>('[data-slot="split-review-primary"]');
    const secondary = host.current?.querySelector<HTMLElement>('[data-slot="split-review-secondary"]');
    if (!primary || !secondary) return;
    const observer = new ResizeObserver(() => {
      const available = primary.offsetWidth + secondary.offsetWidth;
      if (available > 0) setMeasuredPercentage(Math.round(100 * secondary.offsetWidth / available));
    });
    observer.observe(primary);
    observer.observe(secondary);
    return () => observer.disconnect();
  }, [hasControls, mode]);

  useLayoutEffect(() => {
    // Host resizing can change the measured ratio while the 50% preference is still set.
    // Reapply that preference before paint when a reset has cleared it.
    if (preferredPercentage === undefined) setPreferredPercentage(50);
  }, [preferredPercentage]);

  useLayoutEffect(() => {
    if (previousPreset.current !== preset) {
      previousPreset.current = preset;
      nextFocus.current = null;
      setPreview(null);
      setRequestedMode(modeForPreset(preset));
      if (preset === "split") setSurface(initialSurface);
      if (!readable) {
        setSurface(initialSurface);
        setVersionId("reviewed");
        setSourcesOpen(true);
        revokedStatus.current?.focus();
      }
    }

    const target = nextFocus.current;
    if (!readable || !target) return;
    nextFocus.current = null;
    const element = target === "surface" ? surfaceHeading.current
      : target === "original" ? originalTab.current : evidenceTriggers.current[target];
    element?.focus();
  }, [mode, preset, readable, surface]);

  function openOriginal(origin: EvidenceOrigin, page: Page) {
    setPreview(null);
    nextFocus.current = "surface";
    setRequestedMode("split");
    setSurface({ origin, page, view: "original" });
  }

  function closeSurface() {
    const origin = surface.origin ?? "answer-3";
    if (origin === "document" || origin.startsWith("sources-")) setSourcesOpen(true);
    nextFocus.current = origin;
    setRequestedMode("primary");
  }

  function changeMode(next: SplitReviewPaneMode) {
    setPreview(null);
    if (next === "primary" && surfaceOpen) {
      closeSurface();
      return;
    }
    if (next !== "primary" && !surfaceOpen) {
      nextFocus.current = "surface";
      setSurface({ ...surface, origin: next });
    }
    setRequestedMode(next);
  }

  function onEscape(event: KeyboardEvent) {
    if (!surfaceOpen || preview || event.key !== "Escape" || event.defaultPrevented ||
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
    return <CitationPreview key={id} page={page} inline={origin === "answer"}
      current={surfaceOpen && surface.page === page} open={preview === id}
      triggerRef={(element) => { evidenceTriggers.current[id] = element; }}
      onOpenChange={(open) => setPreview((current) => open ? id : current === id ? null : current)}
      onOpenSurface={() => openOriginal(id, page)} />;
  }

  return <section ref={host} data-stage-specimen="" data-agent-experience={hasControls ? "split-review" : "evidence"}
    data-evidence-mode={mode} className="agent-evidence-specimen" aria-label="材料证据" onKeyDown={onEscape}>
    {renderControls?.({
      readable, requestedMode, mode,
      secondaryPercentage: mode === "split" ? measuredPercentage : Math.round(preferredPercentage ?? 50),
      changeMode,
      resetPercentage: () => setPreferredPercentage(
        mode === "split" && preferredPercentage === 50 && measuredPercentage !== 50 ? undefined : 50,
      ),
      setModeTrigger: (mode, element) => { evidenceTriggers.current[mode] = element; },
    })}
    <SplitReviewPane mode={mode} secondaryPercentage={preferredPercentage}
      onSecondaryPercentageChange={setPreferredPercentage}
      primaryMinSize={300} secondaryMinSize={300}
      resizeLabel="调整对话与原文宽度" className="h-auto"
      primary={<div hidden={mode === "secondary"} className="agent-evidence-conversation">
        <div className="agent-evidence-thread">
          <AgentMessage variant="conversation" align="end" aria-label="你的提问" className="agent-evidence-user-message">
            <p className="agent-evidence-question text-read-body">梳理这份项目材料的重点，列出待确认事项。</p>
          </AgentMessage>
          <div className="agent-evidence-reply">
            <AgentMessage variant="conversation" aria-label="OLE Agent 的回复">
              {readable && <div className="agent-evidence-answer">
                <ConfidenceBadge level="fact" label="依据材料" className="justify-self-start" />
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
            </AgentMessage>
            {readable && <SourcesBar count={1} open={sourcesOpen} onOpenChange={(open) => {
              setSourcesOpen(open);
              if (!open) setPreview((current) => current?.startsWith("sources-") ? null : current);
            }}>
              <SourcesBar.Group {...materialIdentity}>
                <SourcesBar.Pill ref={(element) => { evidenceTriggers.current.document = element; }}
                  onClick={() => openOriginal("document", pages[0])}>
                  <FileText className="size-3.5" aria-hidden="true" />{projectMaterial.name}
                </SourcesBar.Pill>
                {pages.map((page) => citation(page, "sources"))}
              </SourcesBar.Group>
            </SourcesBar>}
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
      secondary={surfaceOpen && <section className="agent-evidence-surface" aria-label="证据工作面">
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

export default function AgentEvidenceSpecimen({ state }: { state: string }) {
  return <AgentEvidenceReview preset={state === "revoked" ? "revoked" : state === "split" ? "split" : "primary"} />;
}
