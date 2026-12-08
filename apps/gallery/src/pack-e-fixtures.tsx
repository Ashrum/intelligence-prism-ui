import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Button, DrawerChannelProvider, LeaveGuardProvider, PortalScope, type OleContext, type OleDensity } from "@ole/ui";
import { GallerySelect } from "./gallery-select";
import { GallerySandbox } from "./gallery-sandbox";
import { hasEmbeddedSpecimenToolbar } from "./gallery-embedded";
import { EmbeddedPresets } from "./gallery-presets";
import { ExampleDetails } from "./gallery-index";
import { galleryHref, goldenSpecimenId } from "./gallery-routes";
import type { GalleryExample } from "./gallery-catalog";
import { ToolsApproval } from "./pack-e-approval";
import { OriginalAttachmentExample } from "./pack-e-attachments";
import { CodeBlockExample, StreamedAnswer } from "./pack-e-answer";
import { InlineCitationExample, MessageExample, MessageScrollerExample, SplitReviewPaneExample, StateChipExample, ToolExample, TraceExample } from "./pack-e-component-demos";
import { ConversationDirectoryExample, ExternalLinkExample } from "./pack-e-conversation";
import { PaperVersionsExample, QuestionBasketExample } from "./pack-e-paper";
import { TeachingInputExample, clearTeachingInputStorage } from "./pack-e-teaching-input";
import { DocumentBasket, clearWorkSurfacePreference } from "./pack-e-work-surface";
import { FixtureDrawerViewport } from "./fixture-viewport";
import { specimenProfiles } from "./specimen-profiles";
import "./embedded-fixtures.css";

type PackEPage = { example: GalleryExample; fixture: boolean };

const examples: Record<string, (portalReady: boolean, externalPresets: boolean) => ReactNode> = {
  "ai-conversation-directory": () => <ConversationDirectoryExample />,
  "ai-teaching-input": (portalReady, externalPresets) => <TeachingInputExample portalReady={portalReady} externalPresets={externalPresets} />,
  "ai-streamed-answer": () => <StreamedAnswer />,
  "ai-external-link": (portalReady) => <ExternalLinkExample portalReady={portalReady} />,
  "ai-generation-approval": () => <ToolsApproval generation />,
  "ai-original-attachment": () => <OriginalAttachmentExample />,
  "ai-question-basket": () => <QuestionBasketExample />,
  "ai-paper-versions": () => <PaperVersionsExample />,
  "ai-work-surface": (portalReady) => <DocumentBasket portalReady={portalReady} showcase />,
  "ai-attachment": () => <OriginalAttachmentExample />,
  "ai-composer": (portalReady) => <TeachingInputExample portalReady={portalReady} standalone />,
  "ai-message-scroller": () => <MessageScrollerExample />,
  "ai-message": () => <MessageExample />,
  "ai-trace": () => <TraceExample />,
  "ai-tool": () => <ToolExample />,
  "ai-confirmation": () => <ToolsApproval standalone />,
  "ai-state-chip": () => <StateChipExample />,
  "ai-inline-citation": (portalReady) => <InlineCitationExample portalReady={portalReady} />,
  "ai-code-block": () => <CodeBlockExample />,
  "split-review-pane": () => <SplitReviewPaneExample />,
};

export function PackEFixtures({ page, theme, density, themeSelector, embedded = false }: {
  page: PackEPage; theme: OleContext; density: OleDensity; themeSelector: ReactNode; embedded?: boolean;
}) {
  const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);
  const [generation, setGeneration] = useState(0);
  const controlsHost = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const { example, fixture } = page;
  const renderExample = examples[example.id];
  const specimenToolbar = embedded && hasEmbeddedSpecimenToolbar();
  const externalPresets = specimenToolbar && example.id === goldenSpecimenId;
  useLayoutEffect(() => {
    if (generation) stage.current?.focus({ preventScroll: true });
  }, [generation]);

  function resetExample() {
    if (!embedded && example.id === goldenSpecimenId) clearTeachingInputStorage();
    if (!embedded && example.id === "ai-work-surface") clearWorkSurfacePreference();
    setGeneration((value) => value + 1);
  }

  if (!renderExample) throw new Error(`Missing interactive Gallery example ${example.id}`);
  const resetControl = <Button size="sm" variant="ghost" data-role="sandbox-control" onClick={resetExample}>重置演示</Button>;
  const controls = <div ref={controlsHost} />;

  return <div className="gallery agent-fixture-page" data-embedded-fixture={embedded ? "" : undefined}
    data-visual-scope={embedded ? undefined : "stage"}
    data-stage-mode={embedded ? undefined : specimenProfiles[example.id]?.stageMode ?? "auto"}
    data-ole-context={theme} data-ole-density={density} data-prism-theme={theme} lang="zh">
    {!embedded && <a className="skip-link" href="#gallery-main">跳转到操作样例</a>}
    <PortalScope container={portalHost} oleContext={theme} oleDensity={density}>
    <div className="gallery-layout">
      {!embedded && <header className="agent-fixture-header">
        <Button size="sm" variant="ghost" render={<a href={galleryHref()} />}>OLE UI 画廊</Button>
        <nav className="agent-controls" aria-label="样例目录">
          <Button size="sm" variant="ghost" render={<a href={galleryHref("?view=agent")} />}>Agent 操作样例</Button>
          <Button size="sm" variant="ghost" render={<a href={galleryHref("?view=review&query=Agent+组件")} />}>Agent 组件</Button>
        </nav>
        {themeSelector}
      </header>}
      <main id="gallery-main" data-gallery-example={example.id} tabIndex={-1} className="agent-fixture-main">
        {!embedded && <header className="grid gap-1.5">
          <h1 className="text-xl font-semibold">{example.label}</h1>
          <p className="text-sm text-muted-foreground">{example.fidelity}</p>
        </header>}
        <div ref={stage} data-slot="stage" data-visual-scope="component"
          data-stage-mode={specimenProfiles[example.id]?.stageMode ?? "auto"} tabIndex={-1} className="min-w-0">
          <GallerySandbox key={generation} storage={embedded ? "memory" : "session"} controlsHost={controlsHost}>
            <LeaveGuardProvider>
              <DrawerChannelProvider>
                {embedded && <FixtureDrawerViewport />}
                {renderExample(portalHost !== null, externalPresets)}
              </DrawerChannelProvider>
            </LeaveGuardProvider>
          </GallerySandbox>
        </div>
        {embedded ? (externalPresets ? null :
          <EmbeddedPresets external={specimenToolbar} reset={resetControl}>{controls}</EmbeddedPresets>) : <>
          <section className="showcase-sandbox" data-slot="sandbox-controls" aria-label="演示设置">{resetControl}{controls}</section>
          <details className="agent-fixture-details">
            <summary>公开 API、来源与相关样例</summary>
            <ExampleDetails example={example} fixture={fixture} />
          </details>
        </>}
      </main>
    </div>
    </PortalScope>
    <div ref={setPortalHost} data-gallery-portal="" />
  </div>;
}
