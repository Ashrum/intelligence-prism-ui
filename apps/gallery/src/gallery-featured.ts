import { aiElementExamples } from "./ai-elements-catalog.ts";
import { agentSections, nestedEntry, type nestedSpecimens, sectionFor, validatePresentation } from "./gallery-presentation.ts";
import { agentEvidenceSpecimenId, stageStates, type StageId } from "./b-stage-routes.ts";
import { agentEvidenceExample } from "./gallery-catalog.ts";
import { galleryNumbers } from "./gallery-numbering.ts";

const categoryLabels = { agent: "通用 Agent", component: "基础组件", education: "教育场景", analytics: "数据分析" } as const;

export const registeredSpecimens = ([
  { id: "component", canonicalId: "ole-logo", title: "OLE 品牌标识",
    description: "查看标识的横竖版、单色、尺寸和浅暗背景，下载矢量资源。", api: "Gallery · SVG 品牌资源" },
  {
    id: "agent",
    canonicalId: "ai-teaching-input",
    title: "Agent 输入与草稿",
    description: "在会话中编辑和恢复草稿、添加附件、插入引用，并查看发送回执。",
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
    description: "按关键词查找教学命令，或点击「打开命令面板」执行最近用过的命令。",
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
    description: "切换教学任务和批阅记录，用文字标签或图标上的数量徽标查看待办。",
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
    description: "编写讲评备注或 120 字摘要，保存后可切换到只读回看。",
    api: "@ole/ui · Textarea",
  },
  {
    id: "component",
    canonicalId: "radio-group",
    title: "单选组",
    description: "选择作业提交方式，或切换讲评范围查看本次要讲的题号。",
    api: "@ole/ui · RadioGroup",
  },
  {
    id: "component",
    canonicalId: "switch",
    title: "开关",
    description: "切换图表斜纹、作业重新提交权限，或在讲评投影中用编号代替姓名。",
    api: "@ole/ui · Switch",
  },
  {
    id: "component",
    canonicalId: "select",
    title: "选择器",
    description: "按一个或多个班级筛选待批阅任务，查看每项的待批份数。",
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
    description: "按章节查找教学资源，查看异步建议，或直接提交自己的关键词。",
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
    description: "核对各题得分与待复核份数，或勾选课堂作业并查看已选数。",
    api: "@ole/ui · Table",
  },
  {
    id: "component",
    canonicalId: "status-labels",
    title: "状态标签",
    description: "辨认批阅状态，点击核验标签查看评分草稿、规则回执或人工核验记录。",
    api: "@ole/ui · Badge",
  },
  {
    id: "component",
    canonicalId: "dialog",
    title: "对话框",
    description: "查看学生作答与完整记录，编辑讲评备注，离开前确认未保存的修改。",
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
    id: "component", canonicalId: "inline-alerts", title: "页内提示",
    description: "在答卷旁查看缺页提醒，将识别失败的答卷转交人工复核。", api: "@ole/ui · Alert",
  },
  {
    id: "component", canonicalId: "chapter-tree", title: "课程／知识点树",
    description: "展开课程和章节，选中知识点查看学习内容。", api: "@ole/ui · Tree",
  },
  {
    id: "component", canonicalId: "foundations", title: "字体与数字排版",
    description: "内置 Geist Sans 与带斜杠 0 的 Geist Mono，提供防混淆编码 CodeId、等宽表格数字 NumericText 与数学排版规范。",
    api: "@ole/ui · CodeId + NumericText + Geist",
  },
  {
    id: "component", canonicalId: "tags-input", title: "标签输入",
    description: "输入关键词筛选教学资料，查看同时符合所选标签的结果。", api: "@ole/ui · TagsInput",
  },
  {
    id: "component", canonicalId: "resizable-panels", title: "可调整分栏",
    description: "在讲义目录与正文之间拖动分隔条调整阅读宽度，双击恢复初始比例。", api: "@ole/ui · ResizablePanelGroup",
  },
  {
    id: "component", canonicalId: "sliders", title: "滑块与数值",
    description: "调整演示速度和分数区间，或拖动刻度预览讲义的投影字号。", api: "@ole/ui · Slider + NumberField",
  },
  {
    id: "component", canonicalId: "tooltip", title: "工具提示",
    description: "悬停或用键盘聚焦图片、文档工具，查看每个图标的操作说明。", api: "@ole/ui · Tooltip",
  },
  {
    id: "component", canonicalId: "home-overlays", title: "对话框与菜单",
    description: "在教学资料的操作菜单中重命名，保存或取消后回到同一份资料。", api: "@ole/ui · Menu + Dialog",
  },
  {
    id: "component", canonicalId: "scoped-overlays", title: "嵌套浮层",
    description: "安排讲评时在对话框内选择班级，应用范围后确认讲评主题和班级。", api: "@ole/ui · Dialog + Popover",
  },
  {
    id: "component", canonicalId: "page-states", title: "页面反馈",
    description: "批量导出 12 份作业，查看失败明细，单独重试失败项。", api: "@ole/ui · PageStatePanel",
  },
  {
    id: "component", canonicalId: "field", title: "表单字段",
    description: "填写资料名称与发布编号，按字段提示修正后查看发布结果。", api: "@ole/ui · Field",
  },
  {
    id: "component", canonicalId: "loading-states", title: "骨架屏",
    description: "比较扫光与静态占位，检视列表从加载到完成的排版。", api: "@ole/ui · Skeleton",
  },
  {
    id: "component", canonicalId: "empty", title: "空状态",
    description: "比较首次添加资料、清除筛选和暂无通知时的说明与操作。", api: "@ole/ui · Empty",
  },
  {
    id: "education", canonicalId: "classroom-question", title: "题目卡片",
    description: "阅读题干、结构图与解析，从每组三道变式题或衍生题中选题入篮。", api: "@ole/ui · Card + Tabs",
  },
  {
    id: "education", canonicalId: "list", title: "清单",
    description: "查看批阅待办和处理进度，也可切换到试卷资源，筛选试卷并入篮。",
    api: "@ole/ui · Collapsible + FilterSummaryList",
  },
  {
    id: "agent", canonicalId: agentEvidenceSpecimenId, title: "引用与来源",
    description: agentEvidenceExample.action, api: "@ole/ui/ai · EvidencePopover",
  },
  {
    id: "agent",
    canonicalId: "agent-loading",
    title: "Agent 状态与动效",
    description: "展示思考、检索、分析、生成、待确认与完成六态点阵动效，支持多尺寸密度自适应与静态降级。",
    api: "@ole/ui/ai · AiMotionMatrix / AiTaskStateChip",
  },
  {
    id: "agent", canonicalId: "ai-message-scroller", title: "对话消息流",
    description: "在长对话中上翻历史、流式跟底、查看未读提示，或在空线程点选提问建议发起新回合。",
    api: "@ole/ui/ai · AgentThread / MessageScroller",
  },
  {
    id: "agent", canonicalId: "ai-message", title: "对话消息",
    description: "展示教师无描边气泡、Agent 回复、事实／建议／需核对标签、悬停操作反馈与后续提问建议。",
    api: "@ole/ui/ai · AgentMessage / Branch",
  },
  {
    id: "agent", canonicalId: "ai-trace", title: "执行轨迹",
    description: "核对执行摘要、工具调用和计划步骤，完成后自动收起并支持随时展开回看。",
    api: "@ole/ui/ai · ExecutionTrace / Trace",
  },
  {
    id: "agent", canonicalId: "ai-tool", title: "工具调用与重试",
    description: "紧凑展示工具调用状态、部分/完整输入输出与多步工具链，失败时就地重试。",
    api: "@ole/ui/ai · ToolCallCard / Tool",
  },
  {
    id: "agent", canonicalId: "ai-confirmation", title: "审批与确认",
    description: "三区抬升审批卡，默认折叠变更与影响范围，按需填写理由并支持二次确认与撤权只读。",
    api: "@ole/ui/ai · ApprovalGate / Confirmation",
  },
  ...aiElementExamples.map(({ id, label, action, aiExports }) => ({
    id: id === "image-preview" ? "component" as const : "agent" as const, canonicalId: id, title: label, description: action, api: id === "image-preview" ? "@ole/ui · ImagePreview" : `@ole/ui/ai · ${id === "ai-plan" ? aiExports.join(" / ") : aiExports[0]}`,
  })),
  {
    id: "component", canonicalId: "split-review-pane", title: "分栏工作面",
    description: "在仅对话、并排阅读与工作面独占间切换，实时拖拽分栏比例并支持撤权清屏保草稿。",
    api: "@ole/ui · SplitReviewPane + SourcesBar",
  },
  {
    id: "education", canonicalId: "student-scan", title: "学生答卷扫描卡",
    description: "按座号跟随进纸，在光学点阵与双面原卷间切换，补齐缺页并核对作答。", api: "@ole/ui · PaperStage + ToggleGroup",
  },
  {
    id: "education", canonicalId: "grading-monitor", title: "批阅任务监控器",
    description: "查看整批答卷在收卷、解析和批阅之间的流转，发现积压和异常。", api: "@ole/ui · Progress + Popover",
  },
  {
    id: "education", canonicalId: "teaching-image", title: "教学配图生成",
    description: "看光线在点阵中成形，比较基础图与角度标注图，再选择课堂使用的版本。", api: "@ole/ui/ai · AiStateChip / AiTaskStateChip",
  },
  {
    id: "analytics", canonicalId: "chart-kpi-strip", title: "教研指标卡带",
    description: "四卡自适应学情 KPI 指标带，内嵌交互式迷你折线与柱状 Sparkline 及环比 Delta。", api: "@ole/ui/charts · PrismSparkStat",
  },
  {
    id: "analytics", canonicalId: "chart-trend", title: "学情趋势与均分对比",
    description: "多序列平滑趋势图，支持达标参考线、垂直游标同步读数、图例隔离与无障碍数据明细。", api: "@ole/ui/charts · ChartShell + PrismAreaLineChart",
  },
  {
    id: "analytics", canonicalId: "chart-distribution", title: "成绩分布与分层对比",
    description: "一套柱状原语支持分数段连续色阶、各班分层斜纹堆叠与评价图谱正负发散对比。", api: "@ole/ui/charts · ChartShell + PrismBarChart",
  },
  {
    id: "analytics", canonicalId: "chart-mastery", title: "评价图谱诊断热力图",
    description: "班级 × 评价图谱诊断资产掌握度矩阵，十字聚焦高亮并支持点击单元格下钻错因模式。", api: "@ole/ui/charts · ChartShell + PrismMasteryHeatmap",
  },
  {
    id: "analytics", canonicalId: "chart-radar", title: "学科素养同心圆雷达",
    description: "极简同心圆环与平滑光晕曲线对比 6 维核心素养，支持图例隔离与键盘逐维读数。", api: "@ole/ui/charts · ChartShell + PrismRadarChart",
  },
  {
    id: "analytics", canonicalId: "chart-scatter", title: "知识点四象限分布",
    description: "近期得分率 × 错题补回率四象限诊断，支持显示全部标签、象限筛选与点击核查证据。", api: "@ole/ui/charts · ChartShell + PrismScatterChart",
  },
  {
    id: "analytics", canonicalId: "chart-donut", title: "分段占比与环形构成",
    description: "现代水平分段占比条与微圆角环形图一键切换，悬停联动查看错因归因与题型构成。", api: "@ole/ui/charts · ChartShell + PrismDonutChart",
  },
  {
    id: "analytics", canonicalId: "chart-ridgeline", title: "班级成绩山脊密度分布",
    description: "现代核密度山脊曲线直观对比多班成绩主峰、集中度与低分长尾，取代传统箱线图。", api: "@ole/ui/charts · ChartShell + PrismRidgelineChart",
  },
  {
    id: "analytics", canonicalId: "chart-dumbbell", title: "前后测哑铃变化图",
    description: "讲评前 vs 补练后水平哑铃对比，一目了然呈现各诊断资产的提升幅度与回落预警。", api: "@ole/ui/charts · ChartShell + PrismDumbbellChart",
  },
  {
    id: "analytics", canonicalId: "chart-funnel", title: "教学闭环贝塞尔流带漏斗",
    description: "平滑贝塞尔流带串联 5 大教学闭环节点，流带上直出转化率胶囊并高亮核心流失环节。", api: "@ole/ui/charts · ChartShell + PrismFunnelChart",
  },
  {
    id: "analytics", canonicalId: "chart-combo", title: "柱线双轴组合图",
    description: "左轴柱状批阅量与右轴折线得分率同屏叠加，支持悬停双轴同步读数。", api: "@ole/ui/charts · ChartShell + PrismComboChart",
  },
  {
    id: "analytics", canonicalId: "chart-bullet", title: "目标达成基准排行",
    description: "极简圆角进度胶囊对齐贯穿全表的目标虚线标尺，清爽呈现各班达标情况与差值。", api: "@ole/ui/charts · ChartShell + PrismBulletChart",
  },
  {
    id: "analytics", canonicalId: "chart-treemap", title: "分层占比矩形树图",
    description: "按色块面积查看学生分层占比，悬浮查看人数，点击突出对应分组或子项。", api: "@ole/ui/charts · ChartShell + PrismTreemapChart",
  },
] as const satisfies readonly {
  id: keyof typeof categoryLabels;
  canonicalId: StageId & keyof typeof galleryNumbers;
  title: string;
  description: string;
  api: string;
}[]).map(specimen => ({
  ...specimen, label: categoryLabels[specimen.id], galleryNumber: galleryNumbers[specimen.canonicalId],
  level: nestedEntry(specimen.canonicalId) ? "nested" as const : "primary" as const,
  parent: nestedEntry(specimen.canonicalId)?.parent,
  section: sectionFor(specimen.canonicalId),
}));

validatePresentation(registeredSpecimens, stageStates);
type Registered = (typeof registeredSpecimens)[number];
type Primary = Registered & { canonicalId: Exclude<Registered["canonicalId"], keyof typeof nestedSpecimens> };
const primary = registeredSpecimens.filter((item): item is Primary => item.level === "primary");
export const featuredSpecimens = [
  ...agentSections.flatMap(section => section.ids.map(id => primary.find(item => item.canonicalId === id)!)),
  ...primary.filter(item => item.id !== "agent"),
];

export type FeaturedSpecimen = (typeof featuredSpecimens)[number];
export const shortcutSpecimens = featuredSpecimens
  .filter(({ galleryNumber }) => galleryNumber <= 9)
  .sort((left, right) => left.galleryNumber - right.galleryNumber);

export const featuredGalleryGroups = (Object.keys(categoryLabels) as (keyof typeof categoryLabels)[]).map(id => ({
  id, label: categoryLabels[id], count: featuredSpecimens.filter(specimen => specimen.id === id).length,
}));

export function featuredSpecimen(id: string): FeaturedSpecimen | undefined {
  return featuredSpecimens.find(({ canonicalId }) => canonicalId === (nestedEntry(id)?.parent ?? id));
}

export function featuredGroupForUrl(url: URL) {
  const groupId = url.searchParams.get("group");
  return featuredGalleryGroups.find((group) => group.id === groupId);
}
