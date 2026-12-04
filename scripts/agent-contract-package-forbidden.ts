import { resolveFixedReference } from "@ole/ui/ai"; // TS2305
import { hasAvailableComposerReferences } from "@ole/ui/ai"; // TS2305
import { prepareComposerClipboard } from "@ole/ui/ai"; // TS2305
import { projectAgentRun } from "@ole/ui/ai"; // TS2305
import type { CandidateAgentProjectionInput } from "@ole/ui/ai"; // TS2305
import { CossComposer } from "@ole/ui/ai"; // TS2724 OR TS2305
import { TaskStateRenderer } from "@ole/ui/ai"; // TS2305
import { taskStateClock } from "@ole/ui/ai"; // TS2305
import { AgentRunProjection } from "@ole/ui"; // TS2305
import { resolveFixedReference as distExport } from "@ole/ui/dist/ai/draft.js"; // TS2307
import { resolveFixedReference as srcExport } from "@ole/ui/src/ai/draft.ts"; // TS2307
import theme from "@ole/ui/styles/private.css"; // TS2307

void [resolveFixedReference, hasAvailableComposerReferences, prepareComposerClipboard, projectAgentRun,
  CossComposer, TaskStateRenderer, taskStateClock, AgentRunProjection, distExport, srcExport, theme];
export type { CandidateAgentProjectionInput };
