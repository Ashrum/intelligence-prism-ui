import { lazy, type ComponentType } from "react";
import type { AiElementId } from "./ai-elements-catalog";

export const aiElementScenes = {
  "ai-queue": lazy(() => import("./ai-queue-specimen")),
  "ai-questionnaire": lazy(() => import("./ai-questionnaire-specimen")),
  "ai-artifact": lazy(() => import("./ai-artifact-specimen")),
  "ai-branch": lazy(() => import("./agent-message-specimen")),
  "ai-plan": lazy(() => import("./ai-plan-specimen")),
  "ai-task": lazy(() => import("./ai-plan-specimen")),
  "ai-model-selector": lazy(() => import("./ai-model-selector-specimen")),
  "ai-thread-outline": lazy(() => import("./ai-thread-outline-specimen")),
  "image-preview": lazy(() => import("./image-preview-specimen")),
} satisfies Record<AiElementId, ComponentType<{ state: string }>>;
