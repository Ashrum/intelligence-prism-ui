import { galleryNumbers } from "./gallery-numbering.ts";

const categoryLabels = { agent: "通用 Agent", component: "基础组件", education: "教育场景" } as const;

export const featuredSpecimens = ([
  {
    id: "agent",
    canonicalId: "ai-teaching-input",
    title: "Agent 输入与草稿",
    description: "通用对话叠加教学、教研与教务上下文，支持附件重试、斜杠指令与中断流式响应。",
    api: "@ole/ui/ai · AgentComposer",
  },
  {
    id: "component",
    canonicalId: "date-picker",
    title: "日期选择器",
    description: "在浮层日历中选择单日或日期范围，支持键盘导航和快捷预设。",
    api: "@ole/ui · DatePicker",
  },
  {
    id: "education",
    canonicalId: "exam-stepper",
    title: "考试创建向导",
    description: "分三步填写考试信息、选择考试范围并确认创建，支持返回修改和保存草稿。",
    api: "@ole/ui · Stepper + FormWizard",
  },
  {
    id: "component",
    canonicalId: "command",
    title: "命令面板",
    description: "通过关键词检索教学操作，用键盘选择并执行命令。",
    api: "@ole/ui · Command",
  },
  {
    id: "component",
    canonicalId: "card",
    title: "卡片",
    description: "比较教学任务、排考表单、资源清单中的卡片结构与操作位置。",
    api: "@ole/ui · Card",
  },
  {
    id: "component",
    canonicalId: "button",
    title: "按钮",
    description: "生成并下载班级成绩文件，比较加载、失败重试和下载回执。可切换查看按钮变体。",
    api: "@ole/ui · Button",
  },
  {
    id: "component",
    canonicalId: "tabs",
    title: "标签页",
    description: "切换教学任务与试题篮，查看数量徽标、批阅记录和按时间分段的内容。",
    api: "@ole/ui · Tabs",
  },
  {
    id: "component",
    canonicalId: "menu",
    title: "操作菜单",
    description: "打开教师账户、执行试卷操作，或调整成绩表的显示列与排序。",
    api: "@ole/ui · Menu",
  },
  {
    id: "component",
    canonicalId: "navigation",
    title: "导航",
    description: "在教学档案的概览、批阅记录和教学资料之间跳转，比较三种链接尺寸。",
    api: "@ole/ui · Button",
  },
  {
    id: "component",
    canonicalId: "pagination",
    title: "分页",
    description: "用页码、上下页或记录范围浏览试卷，查看首页和末页的操作状态。",
    api: "@ole/ui · Pagination",
  },
  {
    id: "component",
    canonicalId: "alert-dialog",
    title: "确认弹窗",
    description: "删除作业草稿或离开编辑时，先核对操作后果，再决定是否继续。",
    api: "@ole/ui · AlertDialog",
  },
  {
    id: "component",
    canonicalId: "input",
    title: "输入框",
    description: "填写考试名称，检查必填提示、只读与禁用状态，比较三种字段尺寸。",
    api: "@ole/ui · Input",
  },
  {
    id: "component",
    canonicalId: "textarea",
    title: "多行文本框",
    description: "编写和保存讲评备注，查看只读内容，或修正空白备注。",
    api: "@ole/ui · Textarea",
  },
  {
    id: "component",
    canonicalId: "radio-group",
    title: "单选组",
    description: "为作业选择一种提交方式，用方向键切换文字、图片和文档选项。",
    api: "@ole/ui · RadioGroup",
  },
  {
    id: "component",
    canonicalId: "switch",
    title: "开关",
    description: "切换图表斜纹，或设置学生能否重新提交作业。",
    api: "@ole/ui · Switch",
  },
  {
    id: "component",
    canonicalId: "select",
    title: "选择器",
    description: "按班级筛选批阅任务，查看年级分组和不可选的班级。",
    api: "@ole/ui · Select",
  },
  {
    id: "component",
    canonicalId: "searchable-picker",
    title: "可搜索选择器",
    description: "为试题选择所属章节、添加多个知识点，或在学生名单中查找答卷归属。",
    api: "@ole/ui · Combobox",
  },
  {
    id: "component",
    canonicalId: "autocomplete",
    title: "自动补全",
    description: "按教材章节和教学资料查看搜索建议，或直接提交自己的关键词。",
    api: "@ole/ui · Autocomplete",
  },
  {
    id: "component",
    canonicalId: "avatar",
    title: "头像",
    description: "查看备课成员的照片和姓名回退，从头像组展开其余成员名单。",
    api: "@ole/ui · Avatar",
  },
  {
    id: "component",
    canonicalId: "accordion",
    title: "折叠面板",
    description: "逐题查看评分细则，同时核对多题的给分点，或直接定位待补充的题目。",
    api: "@ole/ui · Accordion",
  },
  {
    id: "component",
    canonicalId: "breadcrumbs",
    title: "面包屑",
    description: "沿试卷路径返回上级，展开折叠的目录，或切换到同级资源。",
    api: "@ole/ui · Breadcrumb",
  },
  {
    id: "agent",
    canonicalId: "tag-mentions",
    title: "协作教师提及",
    description: "在同一条备课留言中连续 @ 多位教师，编辑正文并核对接收人。",
    api: "@ole/ui/ai · Composer",
  },
  {
    id: "component",
    canonicalId: "progress",
    title: "进度条",
    description: "推进同一批答卷的批阅进度，切换基础条、百分比和已完成份数。",
    api: "@ole/ui · Progress",
  },
  {
    id: "component",
    canonicalId: "checkbox-group",
    title: "复选框组",
    description: "选择参考班级，查看锁定项，以及班级与年级全选之间的联动。",
    api: "@ole/ui · CheckboxGroup",
  },
  {
    id: "component",
    canonicalId: "group",
    title: "控件组",
    description: "放大教学图片、适宽阅读讲义，或用同一组控件调整卷面比例。",
    api: "@ole/ui · Group",
  },
  {
    id: "component",
    canonicalId: "context-menu",
    title: "右键菜单",
    description: "在作业上打开菜单，复制、移动或置顶当前作业。",
    api: "@ole/ui · ContextMenu",
  },
  {
    id: "component",
    canonicalId: "table",
    title: "表格",
    description: "按题核对平均分、满分和待复核份数，查看各题型的合计。",
    api: "@ole/ui · Table",
  },
  {
    id: "component",
    canonicalId: "status-labels",
    title: "状态标签",
    description: "在批阅记录中辨认待复核数量、核验依据和异常等级。",
    api: "@ole/ui · Badge",
  },
  {
    id: "component",
    canonicalId: "dialog",
    title: "对话框",
    description: "从题目菜单查看学生作答，编辑讲评备注，或滚动阅读完整记录。",
    api: "@ole/ui · Dialog",
  },
  {
    id: "component", canonicalId: "prism-colors", title: "颜色",
    description: "在讲评单上对照浅色、深色与局部纸面的文字、动作和反馈。", api: "@ole/ui · Color tokens",
  },
  {
    id: "component", canonicalId: "ruler", title: "内容区标尺",
    description: "从批阅列表进入任务详情，对照每页正文左侧和顶部的标尺。", api: "@ole/ui · PrismRulerShell",
  },
  {
    id: "component", canonicalId: "stepper", title: "步骤条",
    description: "沿四步轨道准备批阅，回访已确认的班级，定位并补齐答卷缺页。", api: "@ole/ui · Stepper",
  },
  {
    id: "education", canonicalId: "ai-question-basket", title: "加入题篮",
    description: "从题卡加入试题，在题篮中核对或移除，再把选中的题目送入编排。", api: "@ole/ui · Button + DrawerChannelHost",
  },
  {
    id: "component", canonicalId: "controls", title: "按钮与表单控件",
    description: "对照按钮、字段与校验状态，或用书签收藏和取消收藏备课资源。", api: "@ole/ui · Button + Field + Toggle",
  },
  {
    id: "component", canonicalId: "reminders", title: "提醒与通知",
    description: "在教师通知预览中查看待处理事项，打开详情或将通知标为已读。", api: "@ole/ui · Popover + Badge",
  },
  {
    id: "component", canonicalId: "toolbar", title: "资源工具栏",
    description: "在资源旁查看课堂图片的讲解、翻阅文档或核对卷面批注。", api: "@ole/ui · Toolbar + ToggleGroup",
  },
  {
    id: "agent", canonicalId: "ai-message-scroller", title: "Agent 对话线程",
    description: "翻看项目材料的对话记录。新消息到达时保留阅读位置，可主动回到最新回复。", api: "@ole/ui/ai · AgentThread",
  },
  {
    id: "agent", canonicalId: "ai-message", title: "Agent 消息",
    description: "阅读回复与原文依据，用图标复制、重新生成或编辑原消息。", api: "@ole/ui/ai · AgentMessage",
  },
  {
    id: "agent", canonicalId: "ai-prompt-suggestions", title: "提问建议",
    description: "从三条建议中选一条填入输入区，修改草稿或附件后发送。", api: "@ole/ui/ai · PromptSuggestions",
  },
  {
    id: "agent", canonicalId: "ai-composer", title: "Agent 输入器",
    description: "在同一输入区添加附件、用 @ 引用资料或用 / 选指令，运行时可追问或停止。", api: "@ole/ui/ai · PromptComposer",
  },
  {
    id: "agent", canonicalId: "ai-trace", title: "执行轨迹",
    description: "展开运行状态查看过程、来源与计划待办，完成后回到回复。", api: "@ole/ui/ai · ExecutionTrace",
  },
  {
    id: "agent", canonicalId: "ai-tool", title: "工具调用",
    description: "审阅工具调用的 JSON 参数、原文和规则对照，执行确认或重试。", api: "@ole/ui/ai · ToolCallCard",
  },
  {
    id: "agent", canonicalId: "ai-confirmation", title: "审批关卡",
    description: "核对项目清单的变更与影响范围，追加、退回或确认替换。", api: "@ole/ui/ai · ApprovalGate",
  },
  {
    id: "agent", canonicalId: "ai-confidence-badge", title: "信心标",
    description: "区分项目材料中的事实、假设和警告，并查看各自的依据。", api: "@ole/ui/ai · ConfidenceBadge",
  },
  {
    id: "agent", canonicalId: "ai-inline-citation", title: "证据浮层",
    description: "从回复正文打开项目材料的原文摘录，关闭后回到该条引用。", api: "@ole/ui/ai · EvidencePopover",
  },
  {
    id: "agent", canonicalId: "ai-sources-bar", title: "来源栏",
    description: "按范围与风险分组查阅项目材料，在原回复内核对对应摘录。", api: "@ole/ui/ai · SourcesBar",
  },
  {
    id: "agent", canonicalId: "split-review-pane", title: "Agent 工作面",
    description: "从原文或清单打开右侧工作面，调整分栏，并继续编辑和发送草稿。", api: "@ole/ui/ai · AgentStageLayout",
  },
  {
    id: "agent", canonicalId: "ai-stage-artifact-shell", title: "制品工作面",
    description: "对照项目核对清单的草稿与已确认版本，导出当前版本的文本。", api: "@ole/ui/ai · StageArtifactShell",
  },
] as const satisfies readonly {
  id: keyof typeof categoryLabels;
  canonicalId: keyof typeof galleryNumbers;
  title: string;
  description: string;
  api: string;
}[]).map(specimen => ({
  ...specimen, label: categoryLabels[specimen.id], galleryNumber: galleryNumbers[specimen.canonicalId],
}));

export type FeaturedSpecimen = (typeof featuredSpecimens)[number];
export const shortcutSpecimens = featuredSpecimens
  .filter(({ galleryNumber }) => galleryNumber <= 9)
  .sort((left, right) => left.galleryNumber - right.galleryNumber);

export const featuredGalleryGroups = (Object.keys(categoryLabels) as (keyof typeof categoryLabels)[]).map(id => ({
  id, label: categoryLabels[id], count: featuredSpecimens.filter(specimen => specimen.id === id).length,
}));

export function featuredSpecimen(id: string): FeaturedSpecimen | undefined {
  return featuredSpecimens.find(({ canonicalId }) => canonicalId === id);
}

export function featuredGroupForUrl(url: URL) {
  const groupId = url.searchParams.get("group");
  return featuredGalleryGroups.find((group) => group.id === groupId);
}
