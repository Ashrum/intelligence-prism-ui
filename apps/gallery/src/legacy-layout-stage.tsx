import { useOlePortalAttributes } from "@ole/ui";
import { useRef } from "react";
import { EmbeddedSpecimenStage } from "./gallery-embedded";
import { entryForCanonicalId } from "./gallery-routes";

export function LegacyLayoutStage({ id, label }: { id: "list" | "split" | "grading"; label: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const { "data-ole-context": canvasTheme, "data-ole-density": canvasDensity } = useOlePortalAttributes();
  const entry = entryForCanonicalId(id);
  if (!entry) throw new Error(`Missing layout fixture: ${id}`);
  const { oleContext, oleDensity } = document.documentElement.dataset;
  const theme = (canvasTheme ?? oleContext) === "dark" ? "dark" : "light";
  const density = (canvasDensity ?? oleDensity) === "compact" ? "compact" : "default";

  return <section aria-label={label} data-stage-specimen="" className="mx-auto w-full min-w-0">
    <EmbeddedSpecimenStage entry={entry} theme={theme} density={density} frame={frame} />
  </section>;
}
