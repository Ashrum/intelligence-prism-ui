export type ReasoningPhase = "streaming" | "complete" | "interrupted";

export function reasoningOpen(previous: ReasoningPhase, phase: ReasoningPhase, local: boolean, controlled?: boolean) {
  if (controlled !== undefined) return controlled;
  if (phase === previous || phase === "interrupted") return local;
  return phase === "streaming";
}
