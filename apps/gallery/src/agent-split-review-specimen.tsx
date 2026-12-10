import { Button, ToggleGroup, ToggleGroupItem } from "@ole/ui";
import { RotateCcw } from "@ole/ui/icons";
import { AgentEvidenceReview } from "./agent-evidence-specimen";

export default function AgentSplitReviewSpecimen({ state }: { state: string }) {
  const modeStyle = "text-xs sm:text-xs font-medium text-muted-foreground aria-pressed:bg-(--ole-accent-blue-subtle-bg) aria-pressed:text-(--ole-accent-blue-text) disabled:border-transparent disabled:bg-transparent disabled:text-muted-foreground data-disabled:border-transparent data-disabled:bg-transparent data-disabled:text-muted-foreground";
  const preset = state === "primary" || state === "secondary" || state === "revoked" ? state : "split";

  return <AgentEvidenceReview preset={preset} renderControls={({
    readable, requestedMode, mode, secondaryPercentage, changeMode, resetPercentage, setModeTrigger,
  }) => <div className="agent-evidence-review-controls">
    <ToggleGroup aria-label="审阅布局" size="sm" value={[readable ? requestedMode : "primary"]}
      onValueChange={([value]) => {
        if (value === "primary" || value === "split" || value === "secondary") changeMode(value);
      }}>
      <ToggleGroupItem className={modeStyle} value="primary">仅对话</ToggleGroupItem>
      <ToggleGroupItem className={modeStyle} value="split" disabled={!readable}
        ref={(element) => setModeTrigger("split", element)}>并排</ToggleGroupItem>
      <ToggleGroupItem className={modeStyle} value="secondary" disabled={!readable}
        ref={(element) => setModeTrigger("secondary", element)}>独占工作面</ToggleGroupItem>
    </ToggleGroup>
    {readable && mode === "split" && <div className="agent-evidence-review-size">
      <span className="text-ui-meta text-muted-foreground tabular-nums" data-evidence-proportion="">
        工作面占比 {Math.round(secondaryPercentage)}%
      </span>
      {Math.abs(secondaryPercentage - 50) >= 1 &&
        <Button size="xs" variant="ghost" className="text-xs font-medium text-muted-foreground" onClick={event => {
          // Reset removes this button. Keep keyboard focus on the same adjustment, not on the document.
          event.currentTarget.closest('[data-agent-experience="split-review"]')
            ?.querySelector<HTMLElement>('[role="separator"]')?.focus({ preventScroll: true });
          resetPercentage();
        }}><RotateCcw aria-hidden="true" className="size-3.5" />恢复 50% 比例</Button>}
    </div>}
  </div>} />;
}
