import type { StageId } from "./b-stage-routes";

export const featuredGalleryGroups = [
  { id: "agent", label: "通用 Agent", canonicalId: "ai-teaching-input" },
  { id: "component", label: "基础组件", canonicalId: "date-picker" },
  { id: "education", label: "教育场景", canonicalId: "exam-stepper" },
] as const satisfies readonly { id: string; label: string; canonicalId: StageId }[];

export function featuredGroupForUrl(url: URL) {
  const groupId = url.searchParams.get("group");
  return featuredGalleryGroups.find((group) => group.id === groupId);
}
