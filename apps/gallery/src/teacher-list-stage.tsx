import { lazy } from "react";
import { LegacyLayoutStage } from "./legacy-layout-stage";

const GradingQueueSpecimen = lazy(() => import("./grading-queue-specimen"));

export default function TeacherListStage({ state }: { state: string }) {
  return state === "resources" ? <LegacyLayoutStage id="list" label="试卷资源" /> : <GradingQueueSpecimen />;
}
