import type { GalleryExample } from "./gallery-catalog.ts";

// New patterns are states of stable specimens. #1 keeps its seven states and shows Context in draft.
export const alignmentStates = {
  "ai-message-scroller": { anchor: "新提问锚定" },
  "ai-message": { checkpoint: "恢复检查点" },
  "ai-trace": { steps: "混合步骤", reasoning: "推理收起", subagent: "子任务委派" },
  "ai-tool": { payload: "输入与输出", stack: "错误栈", terminal: "终端输出", results: "测试结果" },
  "ai-inline-citation": { preview: "行内预览", links: "来源链接" },
  "chapter-tree": { files: "文件变更" },
  "ai-plan": { todos: "待办与已完成" },
} as const;

export function isAlignmentState(id: string, state: string) {
  return Object.hasOwn(alignmentStates, id) && Object.hasOwn(alignmentStates[id as keyof typeof alignmentStates], state);
}

export const aiElementStates = {
  "ai-queue": { mixed: "待发与暂停", unavailable: "范围不可用", empty: "空队列" },
  "ai-questionnaire": { single: "单选与补充", steps: "逐题确认", multiple: "多选与跳过", text: "自由文本" },
  "ai-artifact": { document: "成果文档", saved: "已保存" },
  "ai-branch": { versions: "三个版本", single: "单一版本" },
  "ai-plan": { running: "计划进行中", done: "计划完成", "task-running": "任务进行中", "task-error": "任务失败", "task-done": "任务完成", ...alignmentStates["ai-plan"] },
  "ai-task": { running: "执行中", error: "步骤失败", done: "已完成" },
  "ai-model-selector": { grouped: "紧凑与分项", disabled: "只读" },
  "image-preview": { gallery: "多图浏览", single: "单张原图" },
  "ai-thread-outline": { conversation: "多轮定位", restricted: "受限轮次", short: "两轮隐藏", dense: "45 轮密集对话" },
} as const;

export type AiElementId = keyof typeof aiElementStates;
const upstream = "https://ui.shadcn.com/docs/ai-elements/base/";
const elements = "https://github.com/vercel/ai-elements/blob/3f8282d135ca36a51120a3400c9ff5e12bc1dc51/packages/elements/src/";
const primitive = (name: string) => `packages/ui/src/ai/primitives/${name}.tsx`;
const trace = primitive("trace-section");

export const aiElementExamples = ([
  { id: "ai-queue", api: "Queue", label: "待发消息队列", exports: ["Button", "Input"],
    action: "按发送状态展开消息，立即发送、编辑、继续发送或撤回单条消息。",
    implementation: [primitive("queue"), trace, "packages/ui/src/ai/composer-interactions.ts"], source: upstream + "queue.md" },
  { id: "ai-questionnaire", api: "Questionnaire", label: "澄清问卷", exports: ["Button"],
    action: "逐题选择或输入需求，确认前可以返回修改、跳过选答题或取消。",
    implementation: [primitive("questionnaire")], source: "https://ui.shadcn.com/docs/components/base/questionnaire.md" },
  { id: "ai-artifact", api: "Artifact", label: "成果文档", exports: ["Button", "Textarea"],
    action: "在右侧阅读讲评稿，保存到当前示例、导出文本、复制或关闭文档。",
    implementation: [primitive("artifact")], source: elements + "artifact.tsx" },
  { id: "ai-branch", api: "Branch", label: "版本切换", exports: [],
    action: "前后切换同一道追问的三个版本，对照正文、修改时间与设计意图。",
    implementation: [primitive("branch")], source: elements + "message.tsx#L116-L318" },
  { id: "ai-plan", api: "Plan", label: "计划与任务", exports: [],
    action: "对照事先列出的讲评计划与执行中逐步产生的任务记录，定位失败步骤。",
    implementation: [primitive("plan"), primitive("step-row"), primitive("todo-queue"), "apps/gallery/src/alignment-specimen.tsx", trace], source: upstream + "plan.md" },
  { id: "ai-task", api: "Task", label: "任务进度", exports: [],
    action: "查看执行记录，定位失败步骤并折叠详情。只展示示例数据。",
    implementation: [primitive("plan"), primitive("step-row"), trace], source: upstream + "task.md" },
  { id: "ai-model-selector", api: "ModelSelector", label: "模型与档位", exports: [],
    action: "对照输入框的单模型两档入口与多模型、思考、规则分项设置。",
    implementation: [primitive("model-selector"), primitive("toolbar-panel")], source: upstream + "model-selector.md" },
  { id: "image-preview", api: "ImagePreview", label: "图片预览", exports: ["ImagePreview", "Button"],
    action: "放大、旋转并拖动教学配图，切换版本或下载原图。",
    implementation: ["packages/ui/src/layout/image-preview.tsx"], source: "https://coss.com/ui/docs/components/dialog" },
  { id: "ai-thread-outline", api: "ThreadOutline", label: "对话定位", exports: ["TooltipProvider"],
    action: "沿刻度预览提问和回复，收藏要回看的轮次，按 Enter 跳到原文。",
    implementation: [primitive("thread-outline"), primitive("outline-preview"), "packages/ui/src/ai/primitives/outline-text.ts", "packages/ui/src/ai/message-scroller.tsx"], source: elements + "conversation.tsx" },
] satisfies { id: AiElementId; api: string; label: string; action: string; exports: string[]; implementation: string[]; source: string }[])
  .map(({ api, source, ...entry }) => ({
    ...entry, aiExports: entry.id === "image-preview" ? [] : entry.id === "ai-plan" ? [api, "Task", "TodoQueue"] : entry.id === "ai-thread-outline" ? [api, "AgentThread", "AgentMessage", "MessageMetadata"] : [api], sample: `apps/gallery/src/${entry.id}-specimen.tsx`,
    states: Object.values(aiElementStates[entry.id]).join("、"),
    recipes: [{ label: `上游 · ${api}`, href: source }],
  } satisfies GalleryExample));
