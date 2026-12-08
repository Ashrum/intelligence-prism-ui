import type { AgentMessageIdentity } from "./agent-contract.js";
import { agentSlotFenceLimits, validateAgentSlot, withinByteLimit, type AgentValidatedSlot } from "./base-slot-catalog.js";

export type AgentSlotFencePhase = "streaming" | "complete" | "interrupted";

export interface AgentMarkdownDisplayContext {
  readonly message: AgentMessageIdentity;
  readonly authzEpoch: string;
  /** Opaque server-issued identity for the active principal and display scope. */
  readonly displayScope: string;
  /** Fixed source version or immutable display projection identity. */
  readonly sourceVersion: string;
}

export type AgentMarkdownProjection =
  | (AgentMarkdownDisplayContext & Readonly<{
      visibility: "readable";
      /** Accumulated Markdown from the current server-authorized display projection. */
      markdown: string;
      /** Server-authorized plain text indexed by the opening line's UTF-16 offset in markdown. */
      safeSummaries?: readonly Readonly<{ offset: number; text: string }>[];
    }>)
  | Readonly<{ visibility: "unavailable" }>;

export type AgentSlotFallback =
  | Readonly<{ kind: "summary"; text: string }>
  | Readonly<{ kind: "placeholder" }>;

type ReadySlotPart = Readonly<{
  type: "slot";
  offset: number;
  state: "ready";
  slot: AgentValidatedSlot;
  fallback: AgentSlotFallback;
}>;

type FallbackSlotPart = Readonly<{
  type: "slot";
  offset: number;
  state: "fallback";
  fallback: AgentSlotFallback;
}>;

export type AgentMarkdownSlotPart =
  | Readonly<{ type: "markdown"; offset: number; text: string }>
  | Readonly<{ type: "slot"; offset: number; state: "pending" }>
  | ReadySlotPart
  | FallbackSlotPart;

const placeholder = Object.freeze({ kind: "placeholder" } as const);

function fallbackPart(offset: number, fallback: AgentSlotFallback = placeholder): FallbackSlotPart {
  return { type: "slot", offset, state: "fallback", fallback };
}

/** Use the same authorized, inert fallback when the explicitly assembled renderer fails. */
export function agentSlotRenderFallback(part: ReadySlotPart): FallbackSlotPart {
  return fallbackPart(part.offset, part.fallback);
}

type ReadableProjection = Extract<AgentMarkdownProjection, { visibility: "readable" }>;

function authorizedFallback(projection: ReadableProjection, offset: number): AgentSlotFallback {
  const summaries = projection.safeSummaries;
  if (!Array.isArray(summaries) || summaries.length > agentSlotFenceLimits.slotsPerMessage) return placeholder;
  const matches = summaries.filter((entry) => entry?.offset === offset);
  const summary = matches[0]?.text;
  if (matches.length !== 1 || typeof summary !== "string" ||
      !withinByteLimit(summary, agentSlotFenceLimits.safeSummaryBytes) || summary.trim().length === 0) return placeholder;
  return { kind: "summary", text: summary };
}

function matchesIdentity(current: string | undefined, projected: string | undefined): boolean {
  return typeof current === "string" && current.length > 0 && current === projected;
}

function matchesDisplayContext(projection: ReadableProjection, current?: AgentMarkdownDisplayContext): boolean {
  return matchesIdentity(current?.displayScope, projection.displayScope) &&
    matchesIdentity(current?.authzEpoch, projection.authzEpoch) &&
    matchesIdentity(current?.sourceVersion, projection.sourceVersion) &&
    matchesIdentity(current?.message?.conversationId, projection.message?.conversationId) &&
    matchesIdentity(current?.message?.branchId, projection.message?.branchId) &&
    matchesIdentity(current?.message?.messageId, projection.message?.messageId);
}

interface Delimiter {
  marker: string;
  width: number;
}

type OpenSlot = Delimiter & {
  kind: "slot";
  offset: number;
  bodyStart: number;
  validHeader: boolean;
};

type OpenFence = OpenSlot | (Delimiter & { kind: "code" });

function readFence(line: string): (Delimiter & { info: string }) | undefined {
  const match = /^ {0,3}(\x60{3,}|~{3,})[ \t]*/u.exec(line);
  if (!match) return;
  const markerRun = match[1]!;
  const start = match[0].length;
  let end = line.length;
  while (end > start && (line[end - 1] === " " || line[end - 1] === "\t")) end -= 1;
  return { marker: markerRun[0]!, width: markerRun.length, info: line.slice(start, end) };
}

function isClosingFence(open: OpenFence, fence: ReturnType<typeof readFence>): boolean {
  return fence !== undefined && fence.marker === open.marker && fence.width >= open.width && fence.info === "";
}

function projectSlot(
  projection: ReadableProjection,
  open: OpenSlot,
  phase: AgentSlotFencePhase,
  closingOffset?: number,
): AgentMarkdownSlotPart {
  if (closingOffset === undefined && phase === "streaming") return { type: "slot", offset: open.offset, state: "pending" };
  const fallback = authorizedFallback(projection, open.offset);
  if (closingOffset !== undefined && open.validHeader &&
      closingOffset - open.bodyStart <= agentSlotFenceLimits.payloadBytes) {
    const slot = validateAgentSlot(projection.markdown.slice(open.bodyStart, closingOffset));
    if (slot) return { type: "slot", offset: open.offset, state: "ready", slot, fallback };
  }
  return fallbackPart(open.offset, fallback);
}

/**
 * Projects standalone Markdown code fences whose info string is ole-slot.
 * The JSON body includes its line endings in the UTF-8 byte limit. A live or
 * interrupted tail requires a newline after the closing delimiter to commit it.
 * The first fence beyond the per-message limit gets a single overflow placeholder.
 */
export function parseAgentMarkdownSlots(
  projection: AgentMarkdownProjection,
  currentContext: AgentMarkdownDisplayContext | undefined,
  phase: AgentSlotFencePhase,
): readonly AgentMarkdownSlotPart[] {
  if (projection?.visibility !== "readable" || typeof projection.markdown !== "string" ||
      !matchesDisplayContext(projection, currentContext)) {
    return [fallbackPart(0)];
  }
  const readableProjection = projection;
  const { markdown } = readableProjection;
  const parts: AgentMarkdownSlotPart[] = [];
  let proseStart = 0;
  let slotCount = 0;
  let open: OpenFence | undefined;
  const lineEnding = /\r\n?|\n/gu;

  function appendProse(end: number) {
    if (end > proseStart) parts.push({ type: "markdown", offset: proseStart, text: markdown.slice(proseStart, end) });
  }

  function appendSlot(slot: OpenSlot, closingOffset?: number) {
    const limit = agentSlotFenceLimits.slotsPerMessage;
    if (slotCount <= limit) parts.push(projectSlot(readableProjection, slot, phase, closingOffset));
    else if (slotCount === limit + 1) parts.push(fallbackPart(slot.offset));
  }

  for (let offset = 0; offset < markdown.length;) {
    const newline = lineEnding.exec(markdown);
    const nextOffset = newline ? lineEnding.lastIndex : markdown.length;
    const fence = readFence(markdown.slice(offset, newline?.index ?? markdown.length));
    if (open) {
      if (isClosingFence(open, fence) && (newline || phase === "complete")) {
        if (open.kind === "slot") {
          appendSlot(open, offset);
          proseStart = nextOffset;
        }
        open = undefined;
      }
    } else if (fence) {
      const reservedInfo = /^ole-slot(?:[ \t]|$)/u.test(fence.info);
      const streamingPrefix = !newline && phase !== "complete" && fence.info.length > 0 &&
        "ole-slot".startsWith(fence.info);
      if (reservedInfo || streamingPrefix) {
        appendProse(offset);
        slotCount += 1;
        open = { ...fence, kind: "slot", offset, bodyStart: nextOffset, validHeader: fence.info === "ole-slot" };
      } else if (fence.marker !== "\x60" || !fence.info.includes("\x60")) {
        open = { ...fence, kind: "code" };
      }
    }
    offset = nextOffset;
  }

  if (open?.kind === "slot") appendSlot(open);
  else appendProse(markdown.length);
  return parts;
}
