import { useState } from "react";
import AnswerComparisonSpecimen from "./answer-comparison-specimen";
import { LegacyLayoutStage } from "./legacy-layout-stage";
import RubricReviewSpecimen, { createRubricReviewSession } from "./rubric-review-specimen";

export function AnswerComparisonStage({ state }: { state: string }) {
  return state === "layout" ? <LegacyLayoutStage id="split" label="分屏布局" />
    : <AnswerComparisonSpecimen state={state} />;
}

export function RubricReviewStage({ state }: { state: string }) {
  const [session] = useState(createRubricReviewSession);
  return state === "legacy" ? <LegacyLayoutStage id="grading" label="整题改判" />
    : <RubricReviewSpecimen state={state} session={session} />;
}
