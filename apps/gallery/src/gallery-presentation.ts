import { galleryNumbers } from "./gallery-numbering.ts";

type Id = keyof typeof galleryNumbers;
type Nested = {
  parent: Id;
  states: Readonly<Record<string, string>>;
  aliases: readonly string[];
};

// Only secondary records have state translations. Order gives the safe legacy default.
export const nestedSpecimens = {
  "ai-branch": { parent: "ai-message", states: { versions: "versions", single: "single-version" }, aliases: ["Branch", "版本切换"] },
  "ai-task": { parent: "ai-plan", states: { running: "task-running", error: "task-error", done: "task-done" }, aliases: ["Task", "任务进度"] },
} as const satisfies Partial<Record<Id, Nested>>;

export function nestedEntry(id: string): Nested | undefined {
  return Object.hasOwn(nestedSpecimens, id) ? nestedSpecimens[id as keyof typeof nestedSpecimens] : undefined;
}

export function parentLabel(id: string) {
  const child = nestedEntry(id);
  if (child) return `#${galleryNumbers[id as Id]} · 归入 #${galleryNumbers[child.parent]} ${child.parent}`;
}

export function nestedTarget(id: string, state?: string | null) {
  const child = nestedEntry(id);
  if (!child) return;
  const key = state && Object.hasOwn(child.states, state) ? state : Object.keys(child.states)[0]!;
  return { requestedId: id, requestedState: key, id: child.parent, state: child.states[key]! };
}

export function nestedSearch(query: string) {
  const term = query.normalize("NFKC").trim().toLowerCase().replace(/^#/, "");
  for (const [id, child] of Object.entries(nestedSpecimens)) {
    const number = galleryNumbers[id as Id];
    if ([String(number), id, ...child.aliases].some(name => name.toLowerCase() === term)) {
      return { ...nestedTarget(id)!, number, title: child.aliases[1] };
    }
  }
}

export const agentSections = [
  { title: "输入与配置", ids: ["ai-teaching-input", "ai-queue", "ai-questionnaire", "ai-model-selector"] },
  { title: "对话与消息", ids: ["ai-message-scroller", "ai-message", "ai-thread-outline"] },
  { title: "执行与反馈", ids: ["agent-loading", "ai-trace", "ai-tool", "ai-confirmation", "ai-plan"] },
  { title: "证据与成果", ids: ["ai-inline-citation", "ai-artifact"] },
] as const satisfies readonly { title: string; ids: readonly Id[] }[];

const componentSections = [
  { title: "布局与容器", ids: ["card", "group", "resizable-panels", "split-review-pane"] },
  { title: "媒体与预览", ids: ["avatar", "image-preview"] },
] as const satisfies readonly { title: string; ids: readonly Id[] }[];

export function sectionFor(id: Id) {
  return [...agentSections, ...componentSections].find(group => group.ids.some(key => key === id))?.title;
}

export function validatePresentation(
  records: readonly { canonicalId: Id; galleryNumber: number; id: string }[],
  states: Readonly<Record<string, object>>,
  children: Readonly<Record<string, Nested>> = nestedSpecimens,
  sections: readonly { ids: readonly Id[] }[] = agentSections,
) {
  const byId = new Map(records.map(row => [row.canonicalId, row]));
  const numbers = new Set(records.map(row => row.galleryNumber));
  const agentIds = sections.flatMap(section => section.ids);
  if ([9, 22, 56, 57, 62].some(n => numbers.has(n))) throw new Error("Retired Gallery number");
  if (byId.size !== records.length || numbers.size !== records.length ||
      records.length !== Object.keys(galleryNumbers).length ||
      records.some(row => !Object.hasOwn(galleryNumbers, row.canonicalId) || galleryNumbers[row.canonicalId] !== row.galleryNumber)) {
    throw new Error("Duplicate, missing or reassigned Gallery identity");
  }
  for (const [key, { parent, states: map }] of Object.entries(children)) {
    const child = byId.get(key as Id);
    if (!child || child.id !== byId.get(parent)?.id || Object.hasOwn(children, parent)) throw new Error("Orphan or cycle in Gallery aliases");
    if (!states[key] || !states[parent] || !Object.keys(map).length ||
        Object.keys(states[key]).length !== Object.keys(map).length ||
        Object.entries(map).some(([from, to]) => !Object.hasOwn(states[key]!, from) || !Object.hasOwn(states[parent]!, to))) {
      throw new Error("Missing Gallery alias state");
    }
  }
  if (agentIds.some(id => Object.hasOwn(children, id))) throw new Error("Nested entry in Agent grouping");
  if (new Set(agentIds).size !== agentIds.length || records.some(row => !Object.hasOwn(children, row.canonicalId) &&
    (row.id === "agent") !== agentIds.some(key => key === row.canonicalId))) throw new Error("Inconsistent Agent grouping");
}
