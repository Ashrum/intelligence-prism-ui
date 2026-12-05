import type { StageId } from "./b-stage-routes";

export const featuredGalleryGroups = [
  {
    id: "agent",
    label: "通用 Agent",
    canonicalId: "ai-teaching-input",
    title: "Agent 输入与草稿",
    description: "通用对话叠加教学、教研与教务上下文，支持附件重试、斜杠指令与中断流式响应。",
    api: "@ole/ui/ai · AgentComposer",
  },
  {
    id: "component",
    label: "基础组件",
    canonicalId: "date-picker",
    title: "日期选择器",
    description: "在浮层日历中选择单日或日期范围，支持键盘导航和快捷预设。",
    api: "@ole/ui · DatePicker",
  },
  {
    id: "education",
    label: "教育场景",
    canonicalId: "exam-stepper",
    title: "考试创建向导",
    description: "分三步填写考试信息、选择考试范围并确认创建，支持返回修改和保存草稿。",
    api: "@ole/ui · Stepper + FormWizard",
  },
] as const satisfies readonly {
  id: string;
  label: string;
  canonicalId: StageId;
  title: string;
  description: string;
  api: string;
}[];

export type FeaturedSpecimen = (typeof featuredGalleryGroups)[number];

export function featuredSpecimen(id: string): FeaturedSpecimen | undefined {
  return featuredGalleryGroups.find(({ canonicalId }) => canonicalId === id);
}

export function featuredGroupForUrl(url: URL) {
  const groupId = url.searchParams.get("group");
  return featuredGalleryGroups.find((group) => group.id === groupId);
}
