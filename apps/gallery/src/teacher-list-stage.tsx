import { useOlePortalAttributes } from "@ole/ui";
import { lazy, useRef } from "react";
import { EmbeddedSpecimenStage } from "./gallery-embedded";
import { entryForCanonicalId } from "./gallery-routes";

const GradingQueueSpecimen = lazy(() => import("./grading-queue-specimen"));

function PaperResourcesStage() {
  const frame = useRef<HTMLIFrameElement>(null);
  const { "data-ole-context": canvasTheme, "data-ole-density": canvasDensity } = useOlePortalAttributes();
  const entry = entryForCanonicalId("list");
  if (!entry) throw new Error("Missing list fixture");
  const { oleContext, oleDensity } = document.documentElement.dataset;
  const theme = (canvasTheme ?? oleContext) === "dark" ? "dark" : "light";
  const density = (canvasDensity ?? oleDensity) === "compact" ? "compact" : "default";

  return <section aria-label="试卷资源" data-stage-specimen="" className="mx-auto w-full min-w-0">
    <EmbeddedSpecimenStage entry={entry} theme={theme} density={density} frame={frame} />
  </section>;
}

export default function TeacherListStage({ state }: { state: string }) {
  return state === "resources" ? <PaperResourcesStage /> : <GradingQueueSpecimen />;
}
