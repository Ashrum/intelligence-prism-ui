import { teachingInputSpecimenId } from "./b-stage-routes.ts";

export const retiredAgentAliases: ReadonlyMap<string, string> = new Map([
  ["ai-input-recovery", teachingInputSpecimenId],
  ["ai-tool-approval", "ai-confirmation"],
  ["ai-document-basket", "ai-question-basket"],
  ["ai-composer", teachingInputSpecimenId],
  ["ai-generation-approval", "ai-confirmation"],
]);
