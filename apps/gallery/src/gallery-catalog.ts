import { agentEvidenceSpecimenId, bookmarkSearchAliases, isBookmarkSearch, stageStates, teachingInputSpecimenId } from "./b-stage-routes.ts";
import { packEComponentExamples, teacherActionGroups } from "./gallery-pack-e-catalog.ts";
import { controlOptions, type GalleryControlOptions } from "./gallery-control-options.ts";
import { directoryShortLabels } from "./gallery-directory-labels.ts";
import { specimenProfiles } from "./specimen-profiles.ts";
import { galleryNumbers } from "./gallery-numbering.ts";

type Reference = { label: string; href: string };

export type GalleryExample = {
  id: string;
  label: string;
  sample: string;
  exports: string[];
  exportModule?: "@ole/ui/charts";
  aiExports?: string[];
  subjectExports?: string[];
  action: string;
  practice?: Reference;
  states: string;
  options?: GalleryControlOptions[];
  optionLinks?: Record<string, string>;
  implementation?: string[];
  recipes?: Reference[];
  drivers?: Reference[];
  history?: Reference[];
  extension?: string;
  fidelity?: string;
  hosts?: Reference[];
  related?: Reference[];
  standalone?: boolean;
  href?: string;
};
type GalleryGroup = { label: string; examples: GalleryExample[]; fixture?: boolean; collection?: string };

const demo = (file: string) => `apps/gallery/src/${file}.tsx`;
const shared = (file: string) => `packages/ui/src/${file}.tsx`;
const coss = (...names: string[]): Reference[] => names.map((name) => ({ label: `COSS ${name}`, href: `https://coss.com/ui/docs/components/${name}` }));
const reactTable = { label: "TanStack Table", href: "https://tanstack.com/table/latest" };
const dayPicker = { label: "React DayPicker", href: "https://daypicker.dev/v9" };
const panels = { label: "react-resizable-panels", href: "https://github.com/bvaughn/react-resizable-panels" };
const shadcn = (name: string, label: string): Reference[] => [
  { label: `shadcn/ui Base ${label}`, href: `https://ui.shadcn.com/docs/components/base/${name}` },
  { label: `Base ${label} 源码`, href: `https://github.com/shadcn-ui/ui/blob/0e5b2e621a9ee4cf6a604bbe6c5c0d5b70561eb4/apps/v4/registry/bases/base/ui/${name}.tsx` },
];
const workbenchRevision = "fce37fae19b90f567e509f237fd381a3253e4227";
const workbenchReference = (label: string, path: string): Reference => ({
  label: `${label} · 工作台历史快照 ${workbenchRevision.slice(0, 8)}`,
  href: `https://gitlab.wj985.cc/ole/ole-workbench/-/blob/${workbenchRevision}/${path}`,
});
const reuiBase = (name: string) => `https://github.com/keenthemes/reui/blob/067aa0dc7f8bbfec1cd76fc5ad31f842be5f569a/registry-reui/bases/base/reui/${name}.tsx`;
const dice = (name: string): Reference[] => [{ label: `Dice UI ${name}`, href: `https://github.com/sadmann7/diceui/blob/618791b98e571772db9fd643c244b62df71bb726/docs/registry/bases/base/ui/${name}.tsx` }];

export const agentEvidenceExample: GalleryExample = {
  id: agentEvidenceSpecimenId,
  label: "证据引用与回看",
  sample: demo("agent-evidence-specimen"),
  exports: ["Button", "Field", "FieldDescription", "FieldLabel", "PopoverClose", "SplitReviewPane", "Tabs", "TabsList", "TabsTab", "TabsPanel", "Textarea"],
  aiExports: ["AgentMessage", "ConfidenceBadge", "EvidencePopover", "SourcesBar"],
  action: "沿着回复中的引用查看材料原文，也可以打开文件回看关联清单。",
  states: "可读、并排对照、访问已撤回。并排预设直达引用所指的固定版本和页码。窄画布改用工作面独占。",
  extension: "桌面悬停页码可速览摘录，键盘和触屏可直接打开。使用受控 EvidencePopover 管理引用和焦点。Gallery 使用合成材料和本地访问预设。撤权隐藏预览、原文与清单，保留后续跟进草稿。清单复用第 62 号样例的制品工作面。",
  implementation: [shared("ai/primitives/evidence-popover"), shared("ai/primitives/sources-bar"), shared("coss/popover"), shared("ai/presentation"),
    shared("layout/split-review-pane"), "apps/gallery/src/agent-evidence-specimen.css", demo("agent-artifact-specimen"),
    shared("ai/primitives/stage-artifact-shell")],
  recipes: coss("popover", "tabs"),
  related: [
    { label: "制品工作面 · 第 62 号样例", href: "?view=specimen#ai-stage-artifact-shell" },
    { label: "Pack E · InlineCitation 兼容夹具", href: "./?component=ai-inline-citation" },
  ],
};

export function catalogSpecimenExample(example: GalleryExample) {
  if (example.id === agentEvidenceSpecimenId) return agentEvidenceExample;
  if (example.id === "agent-loading") return {
    ...example,
    label: "六态点阵动效", sample: demo("agent-motion-specimen"), exports: ["Button", "ToggleGroup", "ToggleGroupItem"],
    aiExports: ["AiMotionMatrix", "AiTaskStateChip", "AgentMessage", "ExecutionTrace", "ToolCallCard", "ApprovalGate"],
    action: "点击卡片查看状态过渡，切换点阵形状、尺寸与动效模式。也可演练完整流程或在教学对话中确认草案。",
    states: "思考中、检索中、分析中、生成中、待你确认、已完成。提供六态总览、平滑过渡、对话嵌入三种预设。",
    extension: "点阵继承宿主主题和减弱动态偏好。对话演示使用合成随堂记录，确认仅更新本地样例。",
    implementation: [shared("ai/primitives/ai-motion-matrix"), "packages/ui/src/ai/primitives/ai-motion-matrix-frame.ts", shared("ai/task-state-chip")],
    related: [{ label: "对话消息", href: "?view=specimen&group=agent#ai-message" },
      { label: "审批与撤权确认", href: "?view=specimen&group=agent#ai-confirmation" }],
  };
  if (example.id === "ai-question-basket") return {
    ...example,
    sample: demo("agent-question-basket-specimen"),
    exports: [
      "Badge", "Button", "Checkbox", "DrawerChannelHost", "DrawerChannelProvider", "Empty", "SplitReviewPane",
      "TooltipProvider", "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue", "useBasketDrawer",
      "useDrawerChannel",
    ],
    aiExports: ["AgentMessage", "ConfidenceBadge"],
    action: "查看题目解析并加入题篮，勾选课堂练习题，核对分值和难度分布，选择班级后进入编排草稿。",
    states: "空篮、已加入、打开题篮。题篮内可全选或部分选择，返回时恢复原解析入口和勾选状态。",
    extension: "同一题只能加入一次，移出后可再次加入。编排回执显示目标班级和本次所选题目的题数及分值。",
    implementation: [demo("gallery-select"), "apps/gallery/src/pack-e-paper-statistics.ts", shared("layout/drawer-channel"),
      shared("layout/pilot-assets"), shared("layout/split-review-pane"), shared("ai/primitives/agent-message"),
      shared("ai/primitives/confidence-badge")],
    recipes: coss("checkbox", "select"),
    related: [...(example.related ?? []),
      { label: "Pack E · 题篮兼容夹具", href: "./?component=ai-question-basket" }],
  };
  if (example.id === "split-review-pane") return {
    ...example,
    sample: demo("agent-split-review-specimen"),
    aiExports: agentEvidenceExample.aiExports,
    action: "并排核对对话和固定版本原文，拖动或用方向键调整比例，也可独占工作面或回到原引用。",
    states: "并排阅读、仅对话、工作面独占、撤权清屏。撤权后保留跟进草稿。",
    implementation: [...new Set([...(example.implementation ?? []), demo("agent-evidence-specimen"),
      ...(agentEvidenceExample.implementation ?? [])])],
    related: [...(example.related ?? []),
      { label: "Pack E · SplitReviewPane 兼容夹具", href: "./?component=split-review-pane" }],
  };
  if (example.id !== teachingInputSpecimenId) return example;
  return {
    ...example,
    exports: [...example.exports, "Menu", "MenuCheckboxItem", "MenuItem", "MenuPopup", "MenuTrigger", "Popover", "PopoverPopup", "PopoverTitle", "PopoverTrigger"],
    action: "在会话中编辑草稿、添加文件或插入引用，选择模型与工具后发送。切换会话后可回到原来的草稿。",
    states: "草稿、附件失败、生成中、已发送。可以重试附件、停止回复、管理待发消息、编辑原消息并返回下一稿。",
    extension: "同一标签页刷新可恢复各会话的草稿。恢复附件需要重新核对。Pack E 兼容夹具仍可演练继续原问题、另起话题与只补登记。",
    implementation: [...(example.implementation ?? []), shared("ai/agent-composer-controls")],
    related: [...(example.related ?? []), { label: "Pack E · 教学草稿兼容夹具", href: "./?fixture=ai-teaching-input" }],
  };
}

export const componentGroups: GalleryGroup[] = [
  { label: "视觉基础", examples: [
    { id: "prism-colors", label: "颜色", sample: demo("prism-colors-specimen"), exports: ["Button", "Badge"],
      action: "在讲评单上对照品牌强调、表面与文字、操作和反馈。", states: "浅色、深色、暗色工作区内的浅色纸面。",
      recipes: [{ label: "COSS Styling", href: "https://coss.com/ui/docs/styling" }],
      related: [{ label: "色彩、材质与纸面", href: "?view=audit#foundations" }],
      implementation: ["packages/ui/styles/tokens.css", "packages/ui/styles/theme-workbench.css", demo("pack-a-demos")] },
    { id: "avatar", label: "头像", sample: demo("avatar-specimen"),
      exports: ["Avatar", "AvatarImage", "AvatarFallback", "Tooltip", "TooltipProvider", "TooltipTrigger", "TooltipPopup", "Popover", "PopoverTrigger", "PopoverPopup", "PopoverTitle", "Button"],
      action: "查看备课组成员与分工，聚焦头像查看姓名，点击 +2 查看其他成员。",
      states: "有照片、姓名回退、头像组与溢出名单；悬停或键盘聚焦显示成员姓名。",
      recipes: [...coss("avatar"), { label: "COSS Avatar Particles", href: "https://coss.com/ui/particles?tags=avatar" }],
      implementation: [shared("coss/avatar"), shared("coss/tooltip"), shared("coss/popover")],
      related: [{ label: "工具提示", href: "?view=specimen#tooltip" }] },
    { id: "input", label: "输入框", sample: demo("input-specimen"),
      exports: ["Input", "Field", "FieldLabel", "FieldDescription", "FieldError", "Button"],
      action: "编辑并保存考试名称，或复制只读字段中的参考值。",
      states: "名称为空时提交会回到字段。画布可切换只读、禁用和三种输入尺寸。",
      options: [controlOptions("Input", { size: ["sm", "default", "lg"] })],
      recipes: coss("input", "input#with-label", "field"), implementation: [shared("coss/input"), shared("coss/field")] },
    { id: "button", label: "按钮", sample: demo("button-specimen"), exports: ["Button", "Spinner", "Card", "Field", "Input", "Progress", "Group", "Table"],
      action: "比较按钮变体和尺寸，下载示例成绩，复制作业链接，或导出班级复核结果。",
      states: "下载样例区分生成中、文件已生成、已开始下载和生成失败，可重试或再次下载。也可比较九种按钮的默认、加载中和禁用状态，体验分享、保存和模拟导出。",
      options: [
        controlOptions("Button", { variant: ["outline", "secondary", "ghost", "link", "ai", "magenta", "destructive", "destructive-outline"], size: ["default"] }),
        controlOptions("Button", { variant: ["default"], size: ["xs", "sm", "default", "lg", "xl", "icon-xs", "icon-sm", "icon", "icon-lg", "icon-xl"] }),
      ],
      related: [{ label: "下载成绩文件", href: "?view=specimen&state=download#button" }, { label: "按钮状态对照", href: "?view=specimen&state=states#button" }, { label: "保存作业草稿", href: "?view=specimen&state=draft#button" }],
      history: [{ label: "下载反馈交互参考 · Opensource UI", href: "https://opensourceui.in/components/download-button" }],
      recipes: [...coss("button"),
        { label: "COSS · 带图标", href: "https://coss.com/ui/docs/components/button#with-icon" },
        { label: "COSS · 自定义加载", href: "https://coss.com/ui/docs/components/button#loading-custom-composition" },
        { label: "COSS Button Particles", href: "https://coss.com/ui/particles?tags=button" }],
      implementation: [shared("coss/button"), shared("coss/spinner"), demo("button-states"), demo("inline-submission-demo")] },
    { id: "card", label: "卡片", sample: demo("card-specimen"),
      exports: ["Card", "CardHeader", "CardTitle", "CardDescription", "CardPanel", "CardFooter", "CardFrame", "Frame", "Table"],
      action: "查看任务、填写排考表单、整理教学资源和班级清单。",
      states: "从顶部切换教学、教学资料、学务排考、Agent 或作业清单。组内可比较 14 种卡片结构及其操作。",
      recipes: [...coss("card"), { label: "COSS Card Particles", href: "https://coss.com/ui/particles?tags=card" }],
      implementation: [shared("coss/card"), demo("classwork-records-table")] },
    { id: "foundations", label: "字体与数字排版", sample: demo("typography-specimen"), exports: ["CodeId", "NumericText", "Input", "ToggleGroup", "ToggleGroupItem", "PrismRulerShell", "PaperStage", "Meter", "MeterTrack", "Switch", "Button"],
      action: "对照 Geist Mono 带斜杠 0 防混淆编码、等宽数字对齐、中英混排字阶与数学公式排版。", states: "防混淆与数字、中英混排与公式、纸面与层级",
      recipes: [...coss("toggle-group", "input", "meter", "switch"), { label: "Geist 字体", href: "https://github.com/vercel/geist-font" }],
      options: [
        controlOptions("PrismRulerShell", { appearance: ["paper"] }),
        controlOptions("MeterTrack", { pattern: ["solid", "hatch"] }, "Meter"),
        controlOptions("Button", { variant: ["ghost"], size: ["default"], focusMode: ["inset"] }),
        controlOptions("Button", { variant: ["outline"], size: ["default"] }),
        controlOptions("Button", { variant: ["outline", "ghost"], size: ["sm"] }),
      ],
      implementation: ["packages/ui/styles/tokens.css", "apps/gallery/src/typography-specimen.css", demo("pack-a-demos"), shared("ruler-shell")], extension: "OLE 语义排版令牌规定字号、行高与字重；资料编号使用等宽字体栈。" },
    { id: "status-labels", label: "状态标签", sample: demo("badge-specimen"), exports: ["Badge", "Button"],
      action: "在批阅记录中识别待复核数量和异常等级，或通过状态标签查看评分草稿、规则回执和原卷核验记录。", states: "队列计数、AI 建议、规则核验、人工已核验、必须处理与阻断错误。",
      options: [
        controlOptions("Badge", { variant: ["outline", "info", "success", "secondary", "warning", "error", "ai-suggested", "rule-verified", "human-verified", "review-recommended", "action-required", "blocking-error"], size: ["default"] }),
        controlOptions("Badge", { variant: ["default"], size: ["lg"] }),
        controlOptions("Badge", { variant: ["destructive", "secondary"], size: ["sm"] }),
      ],
      recipes: [...coss("badge#with-icon", "badge#with-count", "badge#with-link"), { label: "COSS Badge Particles", href: "https://coss.com/ui/particles?tags=badge" }], implementation: [shared("coss/badge"), demo("feedback-demos")],
      related: [{ label: "状态标签完整变体与尺寸", href: "?view=audit#status-labels" }], extension: "OLE 定义批阅事实和异常等级。" },
  ] },
  { label: "基础控件", examples: [
    { id: "field", label: "表单字段", sample: demo("field-specimen"),
      exports: ["Field", "FieldLabel", "FieldDescription", "FieldError", "Input", "Textarea", "Button", "Card"],
      action: "填写教学资料，或校验资料发布编号并查看模拟发布回执。",
      states: "可编辑、必填错误、编号格式错误、错误已修正、已发布只读。",
      recipes: [...coss("field#required-field", "field#with-error"), { label: "COSS 字段校验反馈", href: "https://coss.com/ui/r/p-field-5.json" }], implementation: [shared("coss/field"), shared("coss/input"), shared("coss/textarea")],
      related: [{ label: "输入框", href: "?view=specimen#input" }, { label: "多行文本框", href: "?view=specimen#textarea" }] },
    { id: "textarea", label: "多行文本框", sample: demo("textarea-specimen"),
      exports: ["Textarea", "Field", "FieldLabel", "FieldDescription", "FieldError", "Button"],
      action: "编辑讲评备注或 120 字讲评摘要，保存草稿后用「只读回看」核对。",
      states: "编辑、已修改、保存成功、只读、必填错误和超限。摘要允许粘贴全文，超限保存时回焦，删减后可保存。",
      recipes: [...coss("textarea#form-integration", "field"), { label: "GOV.UK Design System · 字数统计", href: "https://design-system.service.gov.uk/components/character-count/" }],
      implementation: [shared("coss/textarea"), shared("coss/field")],
      related: [{ label: "按钮与表单控件", href: "./#controls" }, { label: "讲评备注对话框", href: "?view=specimen&state=notes#dialog" }] },
    { id: "radio-group", label: "单选组", sample: demo("radio-group-specimen"),
      exports: ["RadioGroup", "Radio", "Fieldset", "FieldsetLegend", "Label"],
      action: "为作业选择提交方式，或选定全卷讲评、只讲错题并查看对应题号。",
      states: "基础单选、带说明的选项、部分禁用及讲评范围。点击选项卡片或使用方向键切换，组内始终选中一项。",
      recipes: [...coss("radio-group#with-description", "radio-group#disabled"), { label: "COSS 卡片式单选", href: "https://coss.com/ui/r/p-radio-group-4.json" }],
      implementation: [shared("coss/radio-group")],
      related: [{ label: "按钮与表单控件", href: "./#controls" }, { label: "复选框组", href: "./#checkbox-group" }] },
    { id: "switch", label: "开关", sample: demo("switch-specimen"),
      exports: ["Switch", "Field", "FieldLabel", "FieldDescription", "Meter", "MeterLabel", "MeterValue", "MeterTrack", "MeterIndicator",
        "Table", "TableHeader", "TableBody", "TableRow", "TableHead", "TableCell"],
      action: "切换批阅进度斜纹、设置作业重新提交权限，或在讲评投影中隐藏学生姓名。",
      states: "开启、关闭、截止后锁定。投影名单可在示例姓名和学生编号之间切换。",
      recipes: [...coss("switch#with-description", "switch#disabled"), { label: "COSS 带说明的开关", href: "https://coss.com/ui/r/p-switch-3.json" }],
      implementation: [shared("coss/switch"), shared("coss/meter"), shared("coss/table")],
      related: [{ label: "按钮与表单控件", href: "./#controls" }, { label: "分布与柱状图", href: "./#chart-distribution" }] },
    { id: "group", label: "控件组", sample: demo("group-specimen"),
      exports: ["Group", "GroupSeparator", "GroupText", "Button", "Toggle", "Input", "ScrollArea"],
      action: "用资源缩放条查看教学图片、课堂讲义或试卷，按内容选择完整显示或适应宽度。",
      states: "手动缩放、还原 100%、适宽或完整显示、上下限禁用。卷面也可纵向操作或输入百分比。",
      recipes: coss("group"), implementation: [shared("coss/group"), demo("preview-zoom"), demo("exam-preview")],
      history: [{ label: "卷面缩放条交互参考 · DesignMe", href: "https://designme.dev/components/zoom-bar" }],
      related: [{ label: "课堂图片工具", href: "?view=specimen&state=image#toolbar" }, { label: "卷面批阅工具", href: "?view=specimen&state=review#toolbar" }] },
    { id: "controls", label: "按钮与表单控件", sample: demo("controls-stage"), exports: ["Button", "Field", "Toggle", "FieldLabel", "FieldDescription", "FieldError", "Input", "Select", "SelectTrigger", "Combobox", "ComboboxInput", "Textarea", "Checkbox", "RadioGroup", "Switch", "Accordion", "Tabs", "TabsList", "Empty"],
      action: "在「按钮与字段」中对照表单控件和按钮变体；在「收藏切换」中收藏备课资源，再从「我的收藏」核对或取消。",
      states: "按钮与字段支持加载、禁用、只读和字段校验；收藏切换支持空心与实心书签、收藏列表同步、空态和键盘回焦。",
      history: [{ label: "收藏切换交互参考 · Opensource UI", href: "https://opensourceui.in/components/bookmark-save-button" }],
      related: Object.entries(stageStates.controls).map(([state, label]) => ({ label, href: `?view=specimen&state=${state}#controls` })),
      optionLinks: { Button: "?controls=buttons#controls" },
      options: [
        controlOptions("Button", { variant: ["default", "ai", "magenta", "secondary", "ghost", "link", "destructive", "destructive-outline"], size: ["default"], focusMode: ["outer"] }),
        controlOptions("Button", { variant: ["ai"], size: ["default"], focusMode: ["inset"] }),
        controlOptions("Button", { variant: ["outline"], size: ["xs", "sm", "default", "lg", "xl", "icon-xs", "icon-sm", "icon", "icon-lg", "icon-xl"], focusMode: ["outer"] }),
        controlOptions("Input", { variant: ["default"], size: ["default"] }),
        controlOptions("SelectTrigger", { size: ["default"] }, "Select"),
        controlOptions("ComboboxInput", { variant: ["default"], size: ["default"] }, "Combobox"),
        controlOptions("Textarea", { size: ["default"] }),
        controlOptions("Toggle", { variant: ["outline"], size: ["default", "sm"] }),
        controlOptions("TabsList", { variant: ["default"], size: ["default", "sm"] }, "Tabs"),
      ],
      implementation: [demo("pack-a-demos"), demo("bookmark-state-specimen"), shared("coss/button"), shared("coss/field"), shared("coss/toggle"), demo("draft-confirmation")],
      recipes: coss("button", "field", "toggle", "input", "select", "combobox", "alert-dialog"),
      extension: "OLE 提供 AI 动作、人工接管、内向焦点和忙碌保护。收藏由示例统一管理，两个资源列表即时同步。" },
  ] },
  { label: "导航与选择", examples: [
    { id: "stepper", label: "步骤条", sample: demo("stepper-specimen"), exports: ["Stepper", "Button"],
      action: "沿批阅准备流程核对班级和答卷，定位缺页并重新校验。", states: "横向与纵向、回访、校验中、校验失败。",
      related: [{ label: "考试创建向导", href: "?view=specimen&group=education#exam-stepper" }],
      recipes: [{ label: "COSS Origin · Stepper", href: "https://coss.com/origin/stepper" }, { label: "IBM Carbon · Progress indicator", href: "https://www.carbondesignsystem.com/building-blocks/core/components/progress-indicator/guidelines" }, { label: "ReUI Base Stepper", href: reuiBase("stepper") }],
      implementation: [shared("particles/stepper"), "packages/ui/styles/stepper.css", "packages/ui/src/particles/SOURCE.md"] },
    { id: "checkbox-group", label: "复选框组", sample: demo("checkbox-group-specimen"),
      exports: ["CheckboxGroup", "Checkbox", "Label"],
      action: "勾选参考班级，核对班级数和人数，按年级全选或取消。",
      states: "单项选择、锁定项、年级全选与部分选中。",
      recipes: [...coss("checkbox-group"), { label: "COSS Checkbox Group Particles", href: "https://coss.com/ui/particles?tags=checkbox%20group" }],
      implementation: [shared("coss/checkbox-group"), shared("coss/checkbox")] },
    { id: "autocomplete", label: "自动补全", sample: demo("autocomplete-specimen"),
      exports: ["Autocomplete", "AutocompleteInput", "AutocompletePopup", "AutocompleteList", "AutocompleteGroup", "AutocompleteGroupLabel", "AutocompleteCollection", "AutocompleteItem", "AutocompleteEmpty", "AutocompleteStatus", "Spinner", "Field", "FieldLabel", "FieldDescription", "Button"],
      action: "按章节和资料名称查找资源，选择分组建议或提交自己的关键词。异步模式检索课件、图片和文档。",
      states: "分组建议、自由输入、无匹配、禁用与异步资源建议。异步建议跟随最新关键词，清空后收起。",
      recipes: [...coss("autocomplete"), { label: "COSS Autocomplete Particles", href: "https://coss.com/ui/particles?tags=autocomplete" },
        { label: "COSS 异步建议配方", href: "https://coss.com/ui/r/p-autocomplete-12.json" }],
      implementation: [shared("coss/autocomplete"), shared("coss/field"), shared("coss/spinner")] },
    { id: "select", label: "选择器", sample: demo("select-specimen"),
      exports: ["Select", "SelectTrigger", "SelectValue", "SelectPopup", "SelectItem", "SelectGroup", "SelectGroupLabel", "SelectSeparator", "Field", "FieldLabel", "FieldDescription", "Button"],
      action: "选择一个或多个班级，合并查看待批任务及每项剩余份数。清空筛选可查看全部班级。",
      states: "单班筛选、年级分组、归档班级、整字段禁用和多班筛选。多选时可逐项取消，按 Esc 收起选单。",
      recipes: [...coss("select", "select#with-groups", "select#disabled"), { label: "COSS 多选下拉", href: "https://coss.com/ui/r/p-select-7.json" }],
      implementation: [shared("coss/select"), shared("coss/button")] },
    { id: "command", label: "命令面板", sample: demo("command-specimen"),
      exports: ["Command", "CommandInput", "CommandList", "CommandGroup", "CommandGroupLabel", "CommandCollection", "CommandItem", "CommandDialog", "CommandDialogPopup"],
      action: "在行内检索并执行教学命令。点击「打开命令面板」可以搜索或再次执行最近使用的命令。",
      states: "从顶部切换行内和无结果。弹窗空查询最多置顶 3 条最近使用的命令，输入时按原有分组搜索全部命令。方向键切换命令，回车执行。执行命令或按 Esc 关闭弹窗后，焦点回到打开按钮。",
      recipes: [...coss("command"), { label: "VS Code 命令面板最近使用记录", href: "https://code.visualstudio.com/updates/v1_14#_command-palette-improvements" }],
      implementation: [shared("coss/command")] },
    { id: "teacher-topbar", label: "教师工作台顶栏", sample: demo("teacher-topbar-demo"),
      exports: ["TopBar", "WorkbenchNavTabs", "WorkbenchNavRail", "WorkbenchNavRailItem", "WorkbenchSearchTrigger", "WorkbenchSearchDialog",
        "WorkbenchNotificationMenu", "WorkbenchUserMenu", "StatusDotBadge", "Sheet", "Command", "MenuCheckboxItem", "Button"],
      action: "进入功能模块、筛选批阅状态、读取通知或设置在线状态",
      states: "当前入口、互斥选择、批阅提醒、通知未读、在线状态、窄屏导航",
      options: [
        controlOptions("WorkbenchNavTabs", { variant: ["underline"] }),
        controlOptions("WorkbenchNavRailItem", { tone: ["neutral", "reminder"] }),
        controlOptions("WorkbenchNotificationMenu", { state: ["idle", "unread", "active"] }),
      ],
      recipes: coss("tabs", "sidebar", "sheet", "popover", "command", "menu", "avatar"),
      implementation: [shared("layout/app-shell"), shared("layout/workbench-topbar-controls"), shared("layout/workbench-sidebar-nav"), shared("layout/workbench-data-primitives")],
      extension: "模块路由、批阅试卷、计数、提醒和教师账户为 Gallery 合成数据。" },

    { id: "workbench-search", label: "工作台搜索", sample: demo("teacher-topbar-demo"), exports: ["WorkbenchSearchTrigger", "WorkbenchSearchDialog", "Command"],
      action: "用 Ctrl+K 或 ⌘K 搜索功能并跳转", states: "键盘打开、过滤、空结果、选择、关闭回焦",
      implementation: [shared("layout/workbench-topbar-controls")],
      recipes: coss("command", "kbd"), extension: "路由、数据和快捷键由示例绑定。" },
    { id: "chapter-tree", label: "课程／知识点树", sample: demo("course-tree-specimen"), exports: ["Tree"],
      action: "用方向键浏览课程、展开章节，选中知识点查看学习内容，或切换教材版本并重试读取。",
      states: "课程、章节与知识点，焦点与当前选择，教材按需加载、空分支、失败重试和旧版本回执。",
      implementation: [shared("particles/tree"), "apps/gallery/src/course-tree-specimen.css", demo("chapter-tree-demo"), "packages/ui/src/particles/SOURCE.md", "packages/ui/src/particles/LICENSE"],
      recipes: [{ label: "Tenor Layer Tree · 节点样式", href: "https://tenor.design/components/layer-tree" }, { label: "COSS Origin Tree", href: "https://github.com/cosscom/ui/blob/e937becd2d5ffb5c621eed6f8b1f223cbb6051e7/apps/origin/registry/default/ui/tree.tsx" }, { label: "ReUI Base Tree · 交互参考", href: reuiBase("tree") }],
      hosts: [workbenchReference("教材目录", "src/components/prism-next/textbook-directory-outline.tsx")],
      drivers: [{ label: "Headless Tree 1.8.1", href: "https://github.com/lukasbach/headless-tree/tree/800f3a95b816af41dfa906d06e40e477da8e0345" }],
      extension: "宿主持有教材版本、当前章节和展开状态，并按章节提供子目录。" },
    { id: "exam-stepper", label: "考试创建向导", sample: demo("b-stage-exam"), subjectExports: ["ExamWizardPreset"], exports: ["FormWizard", "Stepper", "Button", "Field", "FieldLabel", "Fieldset", "Checkbox", "Input", "Select"],
      action: "填写考试信息、选择考试范围（参加班级）、返回修改、保存草稿并确认创建", states: "草稿、确认、已创建；当前步骤、不可跳步、字段错误回焦、草稿保留、保存失败和重试；上游修改后重验、按原单号查回执",
      implementation: ["packages/subject-tools/src/exam-wizard-preset.tsx", shared("particles/form-wizard"), shared("particles/stepper"), "packages/ui/src/particles/SOURCE.md"],
      recipes: [{ label: "ReUI Base Stepper · 交互参考", href: reuiBase("stepper") }, ...coss("button", "field")],
      hosts: [workbenchReference("步骤导航", "src/features/teacher/grading/GradingWorkflowChrome.tsx"),
        workbenchReference("批阅任务设置与校验", "src/features/teacher/grading/GradingSetupWorkbench.tsx")],
      related: [{ label: "基础步骤条", href: "?view=specimen&group=component#stepper" }],
      extension: "宿主校验每步并保留草稿，确认后生成本地考试回执。" },
    { id: "breadcrumbs", label: "面包屑", sample: demo("breadcrumb-specimen"),
      exports: ["Breadcrumb", "BreadcrumbList", "BreadcrumbItem", "BreadcrumbLink", "BreadcrumbPage", "BreadcrumbSeparator", "BreadcrumbEllipsis",
        "Button", "Menu", "MenuTrigger", "MenuPopup", "MenuLinkItem", "Select", "SelectTrigger", "SelectValue", "SelectPopup", "SelectItem"],
      action: "返回试卷资源的上级目录，从折叠菜单或同级选择器切换路径。",
      states: "当前页、可访问的祖先链接、折叠层级、同级目录切换。",
      recipes: [...coss("breadcrumb"), { label: "COSS Breadcrumb Particles", href: "https://coss.com/ui/particles?tags=breadcrumb" }],
      implementation: [shared("coss/breadcrumb"), shared("coss/menu"), shared("coss/select"), demo("navigation-demos")] },
    { id: "tabs", label: "标签页", sample: demo("tabs-specimen"), exports: ["Tabs", "TabsList", "TabsTab", "TabsPanel", "Badge"],
      action: "切换教师任务和试题篮，按处理状态查看任务清单，或从图标标签查看教师收件箱。",
      states: "教师工作台、批阅记录、检查时间、文字计数和图标计数。两种计数标签均可用方向键切换，按 Tab 进入选中的面板。",
      recipes: [...coss("tabs"), { label: "COSS Tabs Particles", href: "https://coss.com/ui/particles?tags=tabs" },
        { label: "COSS 文字标签计数配方", href: "https://coss.com/ui/r/p-tabs-10.json" },
        { label: "COSS 图标标签计数配方", href: "https://coss.com/ui/r/p-tabs-12.json" }],
      implementation: [shared("coss/tabs"), shared("coss/badge")],
      options: [
        controlOptions("TabsList", { variant: ["underline"], size: ["default"] }, "Tabs"),
        controlOptions("TabsList", { variant: ["default"], size: ["sm"] }, "Tabs"),
      ] },
    { id: "navigation", label: "导航", sample: demo("navigation-specimen"), exports: ["Button", "ScrollArea"],
      action: "打开教学档案不同分区，或从工作台导航进入教学资源与批阅页面。", states: "当前分区、普通链接、键盘焦点、标准／紧凑／大号尺寸。",
      recipes: [...coss("button"), { label: "COSS Navigation Particles · 上游参照", href: "https://coss.com/ui/particles?tags=navigation" }],
      implementation: [shared("coss/button"), shared("coss/scroll-area"), demo("navigation-demos"), "apps/gallery/src/navigation-specimen.css"],
      related: [{ label: "导航组件", href: "?view=specimen#navigation" }] },
    { id: "pagination", label: "分页", sample: demo("pagination-specimen"), exports: ["Pagination", "PaginationLink", "PaginationPrevious", "PaginationNext", "Select", "Button", "Alert", "Table"],
      action: "按页码翻看试卷，用上下页连续浏览，或直接跳到一段记录。", states: "当前页、首尾边界、省略页码、范围跳转。在「翻页与重试」中可调整每页条数，模拟失败并重试。",
      recipes: [...coss("pagination"), { label: "COSS Pagination Particles", href: "https://coss.com/ui/particles?tags=pagination" }],
      implementation: [shared("coss/pagination"), demo("navigation-demos")], extension: "翻页、选择范围和重试均使用本地试卷样例。" },
    { id: "toolbar", label: "资源工具栏", sample: demo("toolbar-specimen"), exports: ["Toolbar", "ToolbarButton", "Button", "ToggleGroup", "ToggleGroupItem", "Tooltip", "Menu"],
      action: "在课堂图片旁查看讲解，用文档工具栏翻页，或在试卷上切换原稿与批注、定位作答区。",
      states: "图片讲解、原稿与标注、作答区定位、无标注时的禁用原因，文档预览的翻页与菜单回焦。",
      recipes: coss("toolbar", "toggle-group", "tooltip", "menu"), implementation: [shared("coss/toolbar"), demo("preview-toolbar"), demo("preview-zoom"), demo("exam-preview")],
      history: [{ label: "卷面工具栏交互参考 · DesignMe", href: "https://designme.dev/components/tool-rail" }],
      related: [{ label: "教学图片缩放", href: "?view=specimen&state=image#group" }, { label: "讲义适宽阅读", href: "?view=specimen&state=handout#group" }, { label: "成组工具提示", href: "?view=specimen&state=grouped#tooltip" }] },
    { id: "searchable-picker", label: "可搜索选择器", sample: demo("combobox-specimen"), exports: ["Combobox", "ComboboxInput", "ComboboxItem", "ComboboxChips", "ComboboxChip", "ComboboxChipsInput", "ComboboxEmpty", "ComboboxPopup", "ComboboxList", "ComboboxClear", "Field", "FieldLabel", "FieldDescription", "Button", "Badge"],
      action: "搜索章节并选定试题归属、增删知识点标签，或按姓名、学号或座号查找学生。",
      states: "章节单选、知识点多选、无匹配与清除。学生名单预设可使用原有的查找与学科多选。",
      options: [
        controlOptions("ComboboxInput", { variant: ["subtle"], size: ["default"] }, "Combobox"),
        controlOptions("Badge", { variant: ["outline"], size: ["default"] }),
      ],
      recipes: coss("combobox", "combobox#with-clear-button", "combobox#with-multiple-selection", "field"),
      implementation: [shared("coss/combobox"), demo("control-demos")] },
    { id: "sliders", label: "滑块与数值", sample: demo("slider-specimen"),
      exports: ["Slider", "SliderValue", "NumberField", "NumberFieldGroup", "NumberFieldInput", "NumberFieldDecrement", "NumberFieldIncrement", "Field", "FieldLabel"],
      action: "拖动滑块或用方向键调整投影字号，也可设置演示速度和分数区间。", states: "投影文字按 100%、125%、150% 三档缩放。速度步进 0.5 m/s，分数端点至少相隔 5 分，评分参数可锁定。",
      recipes: [...coss("slider#with-label-and-value", "slider#range-slider", "number-field#with-step", "field"), { label: "COSS 带刻度滑块", href: "https://coss.com/ui/r/p-slider-5.json" }],
      implementation: [shared("coss/slider"), shared("coss/number-field"), demo("control-demos")] },
    { id: "date-picker", label: "日期选择器", sample: demo("b-stage-date"), exports: ["DatePicker", "DateRangePicker", "Calendar", "Field", "Popover", "Button", "Input", "RulerSheet"],
      action: "翻月、使用快捷日期，或选择连续的日期范围。",
      states: "默认显示单日。「日期范围」会展开一段预选日期，可用「清除」重新选择。按 Esc 关闭日历后，已选的起点保留。",
      implementation: [shared("date-picker"), shared("coss/calendar")],
      recipes: [
        ...coss("date-picker", "calendar"),
        { label: "COSS Calendar Particles", href: "https://coss.com/ui/particles?tags=calendar" },
        { label: "COSS Calendar 单日快捷选择", href: "https://github.com/cosscom/ui/blob/30e2d2bc4fdfa71087dd9d14cb309323023e7fd2/apps/ui/registry/default/particles/p-calendar-20.tsx" },
        { label: "COSS Calendar 范围快捷选择", href: "https://github.com/cosscom/ui/blob/30e2d2bc4fdfa71087dd9d14cb309323023e7fd2/apps/ui/registry/default/particles/p-calendar-21.tsx" },
        { label: "COSS Date Picker 选中后收起", href: "https://github.com/cosscom/ui/blob/30e2d2bc4fdfa71087dd9d14cb309323023e7fd2/apps/ui/registry/default/particles/p-date-picker-6.tsx" },
      ],
      drivers: [dayPicker], extension: "日历以周一开周。选定单日或完整范围后收起并回焦。" },
    { id: "tags-input", label: "标签输入", sample: demo("resource-tags-specimen"), exports: ["TagsInput", "InputGroup", "InputGroupInput", "Badge", "Button", "Card", "Empty", "Label"],
      action: "按回车或逗号添加关键词，同时按多个标签筛选教学资料，移除关键词恢复结果。", states: "全部资料、交集筛选、无结果、清空恢复、中文 IME、去重、粘贴、上限、退格、删除后回焦",
      implementation: [shared("particles/tags-input"), demo("wave-two-demos")], recipes: coss("combobox#multiple-selection", "input-group", "badge"), history: dice("tags-input"),
      extension: "COSS 多选标签承担有候选名单的选择。OLE 以 InputGroup 和 Badge 组合自由录入与分隔逻辑。" },


  ] },
  { label: "提示与浮层", examples: [
    { id: "dialog", label: "对话框", sample: demo("dialog-specimen"),
      exports: ["Dialog", "DialogTrigger", "DialogPopup", "DialogHeader", "DialogTitle", "DialogDescription", "DialogPanel", "DialogFooter", "DialogClose",
        "AlertDialog", "AlertDialogPopup", "AlertDialogHeader", "AlertDialogTitle", "AlertDialogDescription", "AlertDialogFooter", "AlertDialogClose",
        "Menu", "MenuTrigger", "MenuPopup", "MenuItem", "Field", "FieldLabel", "FieldDescription", "Textarea", "Button", "Card", "CardHeader", "CardTitle", "CardDescription", "CardPanel", "CardFooter"],
      action: "从题目行查看学生作答，填写讲评备注，保存、继续编辑或放弃修改。",
      states: "菜单触发、备注编辑与回显、关闭前确认、继续编辑回焦、长内容滚动。",
      recipes: [...coss("dialog", "dialog#open-from-a-menu"), { label: "COSS Dialog · 关闭确认", href: "https://coss.com/ui/r/p-dialog-4.json" }],
      implementation: [shared("coss/dialog"), shared("coss/alert-dialog"), demo("draft-confirmation")] },
    { id: "context-menu", label: "右键菜单", sample: demo("context-menu-specimen"),
      exports: ["ContextMenu", "ContextMenuTrigger", "ContextMenuPopup", "ContextMenuGroup", "ContextMenuGroupLabel", "ContextMenuItem",
        "ContextMenuSub", "ContextMenuSubTrigger", "ContextMenuSubPopup", "ContextMenuSeparator", "Badge", "Button", "Kbd"],
      action: "在作业上右键或按 Shift+F10，复制、移动到草稿或切换置顶。",
      states: "当前作业、移动子菜单、已置顶、取消后焦点返回。",
      recipes: coss("context-menu"), implementation: [shared("coss/context-menu")] },
    { id: "progress", label: "进度条", sample: demo("progress-specimen"),
      exports: ["Progress", "ProgressTrack", "ProgressIndicator", "ProgressDotTrack", "ProgressLabel", "ProgressValue", "Button", "Card", "ToggleGroup", "ToggleGroupItem"],
      action: "逐份推进 24 份答卷，或查看点阵同步进度、切换色调和重测节点延迟。",
      states: "基础条、百分比、完成份数、全部完成与重置、点阵进度、点阵扫描与延迟结果。",
      recipes: [...coss("progress"), { label: "COSS Progress Particles", href: "https://coss.com/ui/particles?tags=progress" }],
      implementation: [shared("coss/progress")] },
    { id: "alert-dialog", label: "确认弹窗", sample: demo("alert-dialog-specimen"),
      exports: ["AlertDialog", "AlertDialogTrigger", "AlertDialogPopup", "AlertDialogHeader", "AlertDialogTitle", "AlertDialogDescription", "AlertDialogFooter", "AlertDialogClose", "Button", "Dialog", "Textarea"],
      action: "确认删除草稿，或在离开编辑前选择保留或放弃修改。", states: "标准与简洁页脚、取消删除、确认删除、编辑后离开、返回继续编辑。",
      recipes: coss("alert-dialog", "alert-dialog#alert-dialog-with-bare-footer", "alert-dialog#close-confirmation"),
      implementation: [shared("coss/alert-dialog"), demo("draft-confirmation")] },
    { id: "menu", label: "操作菜单", sample: demo("menu-specimen"),
      exports: ["Menu", "MenuTrigger", "MenuPopup", "MenuItem", "MenuGroup", "MenuCheckboxItem", "MenuRadioGroup", "MenuRadioItem", "Avatar", "Button", "Dialog", "AlertDialog", "Table"],
      action: "从教师头像打开账户菜单，在试卷菜单中选择操作，或在成绩表中设置显示列与排序。",
      states: "列显隐支持连续勾选。选择排序后菜单收起，表格随之更新。试卷操作提供确认与取消。",
      recipes: [...coss("menu"), { label: "COSS Menu Particles", href: "https://coss.com/ui/particles?tags=menu" }],
      history: [{ label: "账户菜单交互参考 · DesignMe", href: "https://designme.dev/components/profile-menu" }],
      implementation: [shared("coss/menu"), shared("coss/avatar")] },
    { id: "reminders", label: "提醒与通知", sample: demo("reminders-specimen"), exports: ["Popover", "Badge", "Button", "Card", "Empty", "Tooltip", "ToastProvider", "Toggle"],
      action: "打开教师通知预览，查看待处理事项和详情，逐条或全部标为已读，也可保存个人提醒。",
      states: "有未读、全部已读、暂无通知、详情返回与铃铛回焦。",
      recipes: coss("popover", "badge", "tooltip", "toast", "toggle"), implementation: [shared("coss/popover"), demo("feedback-demos")],
      history: [{ label: "教师通知预览交互参考 · Opensource UI", href: "https://opensourceui.in/components/notification" }],
      options: [
        controlOptions("Button", { variant: ["ghost"], size: ["icon-sm"] }),
        controlOptions("Button", { variant: ["outline"], size: ["sm"] }),
        controlOptions("Toggle", { variant: ["default"], size: ["default"] }),
      ] },
    { id: "inline-alerts", label: "页内提示", sample: demo("alert-specimen"), exports: ["Alert", "AlertTitle", "AlertDescription", "AlertAction", "Button"],
      action: "查看缺页或识别失败的原因，把答卷转交人工复核。", states: "说明、警告、错误、成功与带动作提示。转交后在原位置显示回执。",
      recipes: coss("alert", "alert#with-icon-and-action-buttons"), implementation: [shared("coss/alert"), demo("feedback-demos")],
      options: [
        controlOptions("Alert", { variant: ["default", "info", "success", "error", "warning"] }),
        controlOptions("Button", { variant: ["outline"], size: ["sm"] }),
      ] },
    { id: "empty", label: "空状态", sample: demo("empty-specimen"),
      exports: ["Empty", "EmptyHeader", "EmptyMedia", "EmptyTitle", "EmptyDescription", "EmptyContent", "Card", "Button", "Field", "FieldLabel", "Select", "SelectTrigger", "SelectValue", "SelectPopup", "SelectItem"],
      action: "给空资料库加入示例、清除无匹配的筛选条件，或查看暂无通知的说明。",
      states: "尚无资料、筛选无结果、暂无通知。",
      recipes: coss("empty"), implementation: [shared("coss/empty"), shared("coss/select")],
      related: [{ label: "教学资料卡片", href: "?view=specimen#card" }, { label: "页面反馈", href: "?view=specimen#page-states" }] },
    { id: "tooltip", label: "工具提示", sample: demo("tooltip-specimen"), exports: ["Tooltip", "TooltipProvider", "TooltipTrigger", "TooltipPopup", "Toolbar", "ToolbarButton", "ToolbarSeparator", "Button", "Kbd"],
      action: "悬停工具或用键盘聚焦可查看提示。点击「演示提示」可短暂展示。",
      states: "图片工具、相邻文档工具、键盘焦点。Esc 关闭提示并保留当前焦点。",
      recipes: coss("tooltip#grouped-tooltips"), implementation: [shared("coss/tooltip")],
      related: [{ label: "资源工具栏", href: "?view=specimen&state=image#toolbar" }, { label: "备课成员头像", href: "?view=specimen&state=group#avatar" }] },
    { id: "overlays", label: "对话框与菜单", sample: demo("material-rename-specimen"), exports: ["Menu", "Dialog", "Input", "Field", "AlertDialog", "AlertDialogFooter", "Sheet", "Popover", "PreviewCard", "ContextMenu", "Button"],
      action: "从教学资料的菜单重命名，或在浮层示例中编辑资料、确认放弃和打开二级菜单。", states: "原名全选、保存或取消、原行回焦、确认框底栏、右侧 Sheet 与子菜单",
      options: [
        controlOptions("AlertDialogFooter", { variant: ["default", "bare"] }, "AlertDialog"),
        controlOptions("Button", { variant: ["default", "outline", "ghost", "destructive", "destructive-outline"], size: ["default"] }),
      ],
      implementation: [shared("coss/menu"), shared("coss/dialog"), demo("app"), demo("draft-confirmation"), shared("coss/alert-dialog")], recipes: coss("menu", "dialog", "alert-dialog", "sheet", "popover", "preview-card", "context-menu") },
    { id: "scoped-overlays", label: "嵌套浮层", sample: demo("review-scope-specimen"), exports: ["Dialog", "Popover", "CheckboxGroup", "Checkbox", "Menu", "Sheet", "Drawer", "ToastProvider", "PortalScope", "DatePicker"],
      action: "在安排讲评的对话框内勾选班级、应用范围和确认安排，或逐层关闭原有浮层示例。", states: "主题草稿、待应用班级、已确认安排、逐层取消与回焦、局部主题和密度",
      implementation: [demo("pack-b-demos"), shared("coss/popover"), shared("coss/checkbox-group")],
      recipes: coss("dialog", "popover", "checkbox-group", "menu", "sheet", "drawer", "toast"), extension: "PortalScope 提供 OLE 主题、密度和挂载宿主。" },
    { id: "inline-submission", label: "保存与提交 · 按钮忙碌", sample: demo("inline-submission-demo"), exports: ["Button", "Field", "FieldLabel", "Input"],
      action: "编辑作业标题、原位保存草稿", states: "待保存、按钮忙碌、保存回执、保存期间继续编辑",
      options: [controlOptions("Button", { variant: ["default"], size: ["default"] })],
      implementation: [shared("coss/button"), shared("coss/spinner")], recipes: coss("button", "field", "input"),
      related: [{ label: "长任务取消与恢复", href: "?view=specimen&state=queue#loading-states" }] },
    { id: "loading-states", label: "骨架屏", sample: demo("skeleton-specimen"), exports: ["Skeleton", "Badge", "Button", "Card", "CardHeader", "CardPanel", "ToggleGroup", "ToggleGroupItem", "Popover", "PopoverTrigger", "PopoverPopup", "PopoverTitle", "Progress", "ProgressLabel", "ProgressDotTrack"],
      aiExports: ["AgentMessage", "AiMotionMatrix"],
      action: "对照资源列表、Agent 对话、制品卡片和课堂题卡加载前后的布局，或读取批阅清单、查看逐份进度、取消后继续、只重试失败项。",
      states: "加载占位与加载完成，批阅队列总量未知、实收计数、取消回执、恢复未完成项、部分失败与重试完成。",
      options: [
        controlOptions("Button", { variant: ["default", "outline"], size: ["default"] }),
        controlOptions("Badge", { variant: ["success", "error", "info", "outline"], size: ["default"] }),
      ],
      implementation: [shared("coss/skeleton"), demo("loading-states-demo"), shared("coss/progress"), shared("ai/primitives/ai-motion-matrix")],
      recipes: coss("skeleton", "button", "progress"),
      related: [{ label: "制品工作面", href: "?view=specimen#ai-stage-artifact-shell" },
        { label: "原位保存", href: "?view=specimen&state=draft#button" }, { label: "Agent 等待与审批", href: "./#agent-loading" },
        { label: "分数段分布图", href: "./#chart-distribution" }] },
    { id: "agent-loading", label: "Agent 等待、输出与审批", sample: demo("agent-loading-demo"), exports: ["Button"], aiExports: ["AiStateChip", "AiTaskStateChip", "Message", "Confirmation"],
      action: "等待 Agent 响应、阅读流式草案、批准或拒绝", states: "等待首字、逐段输出、静态审批、批准与拒绝回执",
      implementation: [shared("ai/presentation"), shared("ai/task-state-chip")], related: [{ label: "批阅队列进度", href: "?view=specimen&state=queue#loading-states" }] },
    { id: "page-states", label: "页面反馈", sample: demo("export-retry-specimen"), exports: ["PageStatePanel", "Alert", "Button", "Spinner"],
      action: "导出 12 份作业，从部分成功回执中核对失败明细，仅重试失败项。", states: "导出中、8 份成功与 4 份失败、重试中、全部完成，以及原有六种页面反馈",
      implementation: [shared("layout/page-states"), demo("pack-b-demos")], recipes: coss("button", "spinner"), extension: "PageStatePanel 的 onRetryFailed 接收恢复动作，画廊用本地作业记录演示逐项导出。" },
  ] },
  { label: "数据与布局", examples: [
    { id: "ruler", label: "内容区标尺", sample: demo("ruler-specimen"), exports: ["PrismRulerShell", "TopBar", "Breadcrumb", "BreadcrumbList", "BreadcrumbItem", "BreadcrumbLink", "BreadcrumbPage", "BreadcrumbSeparator", "Button", "Badge"],
      action: "从批阅任务列表进入详情，观察标尺如何贴合各页正文的顶边和左边。", states: "工作台、任务列表、任务详情；展开或收起二级导航。",
      related: [{ label: "批阅与卷面", href: "?view=specimen#grading" }],
      implementation: [shared("ruler-shell"), "packages/ui/styles/ruler.css"],
      extension: "沿用智能批阅列表 GR-01 的正文纸面。顶尺沿纸框上方，左尺沿纸框左方，页头和导航在纸外。进入任务详情后，批阅摘要使用同一装配。" },
    { id: "table", label: "表格", sample: demo("table-specimen"),
      exports: ["Table", "TableCaption", "TableHeader", "TableHead", "TableBody", "TableRow", "TableCell", "TableFooter", "CardFrame", "Checkbox", "Badge", "useDataTable"],
      action: "逐题核对评分与待复核份数，或勾选课堂作业并查看已选项数。", states: "按题统计、待复核题目及小计、按题型汇总、可选清单。",
      recipes: [...coss("table"), { label: "COSS Table Particles", href: "https://coss.com/ui/particles?tags=table" }],
      implementation: [shared("coss/table"), demo("classwork-records-table")] },
    { id: "chart-kpi-strip", label: "教研指标卡带", sample: demo("chart-kpi-strip-specimen"),
      exports: ["PrismSparkStat", "PrismSparkStatGrid"],
      exportModule: "@ole/ui/charts",
      action: "悬停或键盘遍历迷你折线与柱状 Sparkline，实时读取历次测评数值与环比 Delta。",
      states: "四卡总览、双列紧凑、骨架加载。",
      implementation: [shared("charts/prism-spark-stat"), "packages/ui/src/charts/chart-tokens.ts"],
      extension: "零外部图表依赖，原生消费 Smart Prism --ole-chart-* 语义色板，自动响应浅/深色画布。" },
    { id: "chart-trend", label: "学情趋势与均分对比", sample: demo("chart-trend-specimen"),
      exports: ["ChartShell", "PrismAreaLineChart"],
      exportModule: "@ole/ui/charts",
      action: "切换均分、优秀率与得分率，拖动鼠标或按方向键移动垂直游标，点击图例隔离单条曲线，或展开查看数据明细表。",
      states: "趋势对比、加载态、空数据、失败重试。",
      implementation: [shared("charts/chart-shell"), shared("charts/prism-area-line-chart"), "packages/ui/src/charts/chart-tokens.ts"],
      extension: "采用 Fritsch-Carlson 单调三次样条确保趋势曲线无过冲，内置无障碍数据表格与完整状态壳。" },
    { id: "chart-distribution", label: "成绩分布与分层对比", sample: demo("chart-distribution-specimen"),
      exports: ["ChartShell", "PrismBarChart"],
      exportModule: "@ole/ui/charts",
      action: "在分数段直方分布、各班分层占比堆叠与评价图谱诊断资产正负差值三种模式间切换，悬停查看精确读数。",
      states: "分数段分布、分层占比、正负差值、加载态。",
      implementation: [shared("charts/chart-shell"), shared("charts/prism-bar-chart"), "packages/ui/src/charts/chart-tokens.ts"],
      extension: "支持 Sequential 连续色阶、斜纹无障碍堆叠编码与 Diverging 正负发散柱。" },
    { id: "chart-mastery", label: "评价图谱诊断热力图", sample: demo("chart-mastery-specimen"),
      exports: ["ChartShell", "PrismMasteryHeatmap"],
      exportModule: "@ole/ui/charts",
      action: "切换班级掌握度与较年级差值口径，悬停十字高亮定位薄弱资产，点击任意单元格下钻错因模式与诊断标签。",
      states: "班级掌握度、较年级差值、加载态。",
      implementation: [shared("charts/chart-shell"), shared("charts/prism-mastery-heatmap"), "packages/ui/src/charts/chart-tokens.ts"],
      extension: "原生消费 --ole-chart-heatmap-* 与 --ole-feedback-* 语义色阶，零黑框、支持键盘聚焦与无障碍数据明细。" },
    { id: "chart-radar", label: "学科素养多维雷达", sample: demo("chart-radar-specimen"),
      exports: ["ChartShell", "PrismRadarChart"],
      exportModule: "@ole/ui/charts",
      action: "在三层对比与本班画像间切换，点击图例隔离单层多边形，悬停顶点或按方向键逐维对比得分。",
      states: "三层对比、本班画像、加载态。",
      implementation: [shared("charts/chart-shell"), shared("charts/prism-radar-chart"), "packages/ui/src/charts/chart-tokens.ts"],
      extension: "纯 SVG 极坐标精密多边形渲染，自动适配浅/深色画布并内置无障碍数据明细表。" },
    { id: "chart-scatter", label: "知识点四象限分布", sample: demo("chart-scatter-specimen"),
      exports: ["ChartShell", "PrismScatterChart"],
      exportModule: "@ole/ui/charts",
      action: "在知识点四象限与学生四象限间切换，勾选显示全部标签，点击图例筛选象限或点击气泡核查关联证据。",
      states: "知识点象限、学生象限、加载态。",
      implementation: [shared("charts/chart-shell"), shared("charts/prism-scatter-chart"), "packages/ui/src/charts/chart-tokens.ts"],
      extension: "采用左下曜紫红与右上青柠绿柔底分区、虚线均线参考值与选中态加粗描边圆环。" },
    { id: "chart-donut", label: "环形构成与错因归因", sample: demo("chart-donut-specimen"),
      exports: ["ChartShell", "PrismDonutChart"],
      exportModule: "@ole/ui/charts",
      action: "在错因模式归因与试卷题型分值间切换，悬停扇区或明细行联动更新中心百分比与计数读数。",
      states: "错因归因、题型占比、加载态。",
      implementation: [shared("charts/chart-shell"), shared("charts/prism-donut-chart"), "packages/ui/src/charts/chart-tokens.ts"],
      extension: "采用微间隙圆环与右侧进度细轨联动，支持浅/深色画布与无障碍明细表。" },
    { id: "chart-ridgeline", label: "班级成绩山脊密度分布", sample: demo("chart-ridgeline-specimen"),
      exports: ["ChartShell", "PrismRidgelineChart"],
      exportModule: "@ole/ui/charts",
      action: "悬停各班山脊曲线聚焦查看中位数、主峰偏移与低分预警人数。",
      states: "四班山脊分布、加载态。",
      implementation: [shared("charts/chart-shell"), shared("charts/prism-ridgeline-chart"), "packages/ui/src/charts/chart-tokens.ts"],
      extension: "采用高斯核密度山脊曲线替代传统箱线图，曜蓝主峰 + 青柠绿达标线 + 曜紫红低分预警区。" },
    { id: "chart-dumbbell", label: "前后测哑铃变化图", sample: demo("chart-dumbbell-specimen"),
      exports: ["ChartShell", "PrismDumbbellChart"],
      exportModule: "@ole/ui/charts",
      action: "横向对比各诊断资产讲评前与补练后的得分率变化，识别显著补回项与回落预警项。",
      states: "讲评前后对比、加载态。",
      implementation: [shared("charts/chart-shell"), shared("charts/prism-dumbbell-chart"), "packages/ui/src/charts/chart-tokens.ts"],
      extension: "空心基线点连接实心目标点，右侧直出带语义底色的增减幅度徽章。" },
    { id: "chart-funnel", label: "教学闭环转化漏斗", sample: demo("chart-funnel-specimen"),
      exports: ["ChartShell", "PrismFunnelChart"],
      exportModule: "@ole/ui/charts",
      action: "逐层查看应交、解析、批阅、订正到再考补回的总转化率与相邻环节转化率。",
      states: "错题闭环漏斗、加载态。",
      implementation: [shared("charts/chart-shell"), shared("charts/prism-funnel-chart"), "packages/ui/src/charts/chart-tokens.ts"],
      extension: "曜蓝至青柠绿渐变漏斗条，直观定位教学闭环中的核心流失环节。" },
    { id: "chart-combo", label: "柱线双轴组合图", sample: demo("chart-combo-specimen"),
      exports: ["ChartShell", "PrismComboChart"],
      exportModule: "@ole/ui/charts",
      action: "悬停任意教学周同步读取左轴批阅份数与右轴平均得分率。",
      states: "练习量与得分率、加载态。",
      implementation: [shared("charts/chart-shell"), shared("charts/prism-combo-chart"), "packages/ui/src/charts/chart-tokens.ts"],
      extension: "左右双刻度轴独立标尺，曜蓝柱体叠加青柠绿单调平滑曲线。" },
    { id: "chart-bullet", label: "目标达成子弹排行图", sample: demo("chart-bullet-specimen"),
      exports: ["ChartShell", "PrismBulletChart"],
      exportModule: "@ole/ui/charts",
      action: "对照年级 82% 目标刻度线快速扫视各班达成度与较目标差值。",
      states: "班级达标排行、加载态。",
      implementation: [shared("charts/chart-shell"), shared("charts/prism-bullet-chart"), "packages/ui/src/charts/chart-tokens.ts"],
      extension: "高密度子弹条叠加三段灰带与垂直目标刻度，适配教研与校级驾驶舱。" },
    { id: "accordion", label: "折叠面板", sample: demo("accordion-specimen"),
      exports: ["Accordion", "AccordionItem", "AccordionTrigger", "AccordionPanel", "Badge", "Button"],
      action: "展开试题评分细则，对照各题给分点，或从待补充提示定位未完成的题目。",
      states: "单项展开、多项展开、受控定位；跳转后焦点落在目标题目上。",
      recipes: [...coss("accordion"), { label: "COSS Accordion Particles", href: "https://coss.com/ui/particles?tags=accordion" }],
      implementation: [shared("coss/accordion")] },
    { id: "data-textures", label: "图表加载与刷新 · 再考结果", sample: demo("chart-loading-demo"), exports: ["Button", "Skeleton", "Meter", "Switch"],
      action: "读取再考结果、刷新已显示的柱图、重试或查看空结果", states: "首次加载、刷新时保留旧数据、失败恢复、零值与空结果、斜纹",
      options: [controlOptions("Button", { variant: ["outline", "ghost"], size: ["sm"] })],
      implementation: [demo("data-texture-demo"), demo("pack-a-demos"), shared("coss/skeleton"), shared("coss/button")],
      recipes: coss("skeleton", "button", "meter"), related: [{ label: "批阅队列进度", href: "?view=specimen&state=queue#loading-states" }],
      extension: "沿用 OLE 再考结果柱图的类别、纹理和直接计数。读数单位为项次。" },
    { id: "indicators", label: "进度与仪表", sample: demo("pack-b-demos"), exports: ["Badge", "Progress", "Meter", "MeterTrack", "Toggle", "Button"],
      action: "查看任务进度和额度", states: "确定／不定进度、容量读数、选中状态", recipes: coss("progress", "meter"), extension: "读数含义来自 OLE。",
      options: [
        controlOptions("Badge", { variant: ["secondary", "info", "success", "outline"], size: ["default"] }),
        controlOptions("MeterTrack", { pattern: ["solid"] }, "Meter"),
        controlOptions("Toggle", { variant: ["default"], size: ["default"] }),
        controlOptions("Button", { variant: ["outline"], size: ["default"] }),
      ] },
    { id: "data", label: "表格与筛选", sample: demo("app"), exports: ["DataTable", "useDataTable", "FilterBar", "FilterChipShell", "FilterChipOptions", "ToggleGroup", "Pagination"],
      action: "筛选、改值、清除条件和翻页", states: "零计数、无结果、横向滚动、当前页",
      implementation: [shared("data-table"), shared("particles/filter-bar"), "packages/ui/src/particles/SOURCE.md"],
      recipes: [...coss("table#data-table-with-tanstack", "pagination"), { label: "COSS Cal.com 筛选示例", href: "https://github.com/cosscom/ui/tree/11f4620946e5fb0e2c12a815388ccdf5b3120dd0/apps/examples/calcom/components/app" }],
      drivers: [reactTable], extension: "DataTable 组合 COSS Table 和 TanStack 行模型。FilterBar 来自 COSS 应用示例，含 OLE 受控筛选和计数。" },
    { id: "reui-data-table", label: "虚拟表格、固定列与编辑", sample: demo("reui-data-table-demo"), exports: ["DataTable", "useDataTable", "Input", "Button", "Separator"],
      action: "滚动千行记录、固定列、调整列宽或编写备注", states: "固定列、虚拟行、键盘调宽、编辑与取消",
      implementation: [shared("data-table")], recipes: [{ label: "ReUI Base Data Grid · 交互参考", href: "https://reui.io/docs/components/base/data-grid" }], drivers: [reactTable] },
    { id: "filter-list-bulk", label: "筛选作业与批量复核", sample: demo("query-filters-demo"), exports: ["QueryFilters", "FilterBar", "BulkActionBar", "DataTable", "Checkbox", "Button"],
      action: "组合条件、保存筛选、本页全选、批量复核、仅重试失败项", states: "全部满足／任一满足、无匹配、处理中、逐项回执与查询待确认项",
      implementation: [shared("particles/query-filters"), shared("particles/bulk-action-bar"), demo("batch-assignment-list")],
      recipes: [{ label: "ReUI Base Filters · 交互参考", href: "https://reui.io/docs/components/base/filters" }] },
    { id: "paper-sortable", label: "试卷调序", sample: demo("paper-sortable-demo"), exports: ["Sortable"],
      action: "在列表或网格中拖动题目，用键盘拿起和放下，或按按钮逐题调整", states: "视图切换保留题序、首尾边界、锁题、只读、Esc 取消、草稿换版",
      implementation: [shared("particles/sortable"), "packages/ui/src/particles/SOURCE.md", "packages/ui/src/particles/LICENSE"],
      recipes: [{ label: "ReUI Base Sortable · 交互参考", href: reuiBase("sortable") }],
      hosts: [workbenchReference("试卷编排", "src/features/teacher/papers/ComposePaperFace.tsx"),
        workbenchReference("题组位置换算", "src/features/teacher/papers/compose-reorder.ts")],
      drivers: [{ label: "dnd-kit Sortable", href: "https://docs.dndkit.com/presets/sortable" }],
      extension: "宿主按稳定题目 ID 接收新顺序并保存试卷版本。" },
    { id: "grading-timeline", label: "AI 批阅流转与教师复核记录", sample: demo("grading-timeline-demo"), exports: ["Timeline", "Badge", "Button", "Collapsible", "Field", "Input", "Select"],
      action: "生成模型建议、运行规则校验、由教师采纳或改判，再查看撤销记录", states: "待核验、正式评分、分值前后对照、依据、版本、来源过滤、横向与纵向",
      implementation: [shared("particles/timeline"), "packages/ui/src/particles/SOURCE.md"],
      recipes: [{ label: "ReUI Base Timeline · 布局参考", href: reuiBase("timeline") }],
      hosts: [workbenchReference("教师复核记录", "src/features/teacher/grading/workflow/ReviewDecision.tsx"),
        workbenchReference("复核事件与历史快照", "src/features/teacher/grading/workflow/domain-reducer.ts")],
      extension: "同一份合成答卷的模型建议、规则检查和人工操作按事件保存。筛选和切换方向保留记录顺序。" },
    { id: "virtual-list", label: "虚拟列表", sample: demo("wave-two-demos"), exports: ["VirtualList", "Input", "Button", "Toggle"],
      action: "搜索长列表、追加记录、到底部并恢复滚动", states: "可变行高、底部锚定、重新挂载、空结果",
      implementation: [shared("virtual-list")], drivers: [{ label: "TanStack Virtual", href: "https://tanstack.com/virtual/latest" }],
      extension: "OLE 包装行高测量、底部跟随和滚动快照。操作栏由基础控件组合。" },
    { id: "resizable-panels", label: "可调整分栏", sample: demo("handout-split-specimen"), exports: ["ResizablePanelGroup", "ResizablePanel", "ResizableHandle", "NumberField", "ToggleGroup", "ToggleGroupItem", "Button"],
      action: "选取讲义，在目录与正文之间拖动或用方向键调宽，双击还原比例。原有示例支持折叠和比例预设。", states: "讲义选择、35%／65% 初始比例、拖动、精细步进、输入、复位、单选、自由比例无选中",
      options: [
        controlOptions("ToggleGroup", { variant: ["outline"], size: ["default"] }),
        controlOptions("Button", { variant: ["secondary"], size: ["default"] }),
      ],
      implementation: [shared("resizable-panels"), demo("wave-two-demos"), "apps/gallery/src/resizable-specimen.css", "packages/ui/SOURCE.md"], recipes: [...coss("number-field", "toggle-group"), ...shadcn("resizable", "Resizable")], drivers: [panels],
      extension: "可见把手采用 Base Resizable 的 withHandle 配方。OLE 保留触控热区、键盘步进、复位和自定义内容；预设用 COSS 单选组。" },
  ] },
];

export const fixtureExamples: GalleryExample[] = [
  { id: "list", label: "清单", sample: demo("grading-queue-specimen"), exports: specimenProfiles.list!.components,
    action: "按班级查找批阅待办，展开剩余任务，查看处理详情。也可切换到试卷资源，筛选、翻页或将试卷入篮。",
    states: "待办分组、待办项展开、筛选无结果与详情回焦；试卷资源支持入篮、分页与清空筛选。",
    implementation: [shared("layout/grading-queue-list"), "apps/gallery/src/grading-queue-data.ts", demo("teacher-list-stage"), demo("layout-fixtures"),
      shared("coss/collapsible"), shared("coss/drawer"), shared("layout/pilot-assets"), shared("layout/templates")],
    options: [controlOptions("TabsList", { variant: ["underline"], size: ["sm"] }, "Tabs")],
    recipes: coss("badge", "button", "collapsible", "drawer", "select", "tabs"),
    hosts: [
      { label: "工作台批阅待办 · 1cd84686", href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/1cd846865d4fccc25fb86921dc6cd082aaaaaad0/src/features/teacher/grading/next/GradingQueueList.tsx" },
      { label: "工作台队列排序与显示 · 1cd84686", href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/1cd846865d4fccc25fb86921dc6cd082aaaaaad0/src/features/teacher/grading/next/grading-home-model.ts" },
    ],
    extension: "教师批阅待办使用语义列表，任务和筛选由样例宿主持有。试卷资源共用 OLE 清单宿主和 DrawerChannel 试卷篮。" },
  { id: "split", label: "分屏审阅", sample: demo("answer-comparison-specimen"), exports: specimenProfiles.split!.components,
    action: "对照同题的典型错答和满分作答，切换识别文字或放大局部笔迹。",
    states: "数学与化学匿名作答、局部放大与焦点恢复、卷面与识别文字。分屏布局保留对象选择和窄屏返回。",
    implementation: [demo("answer-review-stages"), "apps/gallery/src/answer-review-samples.ts", "apps/gallery/src/answer-comparison-specimen.css",
      demo("layout-fixtures"), shared("layout/templates")], recipes: coss("toggle-group", "dialog"),
    hosts: [{ label: "工作台讲评 · 作答对照", href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/1cd846865d4fccc25fb86921dc6cd082aaaaaad0/src/features/teacher/post-exam/ReviewEvidence.tsx" }],
    options: [
      controlOptions("Input", { variant: ["default"], size: ["sm"] }),
      controlOptions("ToggleGroup", { variant: ["outline"], size: ["sm"] }),
    ],
    extension: "匿名卷面和识别文字来自同一份画廊合成作答，局部放大使用原图的对应区域。" },
  { id: "form", label: "表单", sample: demo("layout-fixtures"), exports: ["ProcessHost", "LayoutForm", "Field", "FieldDescription", "FieldError", "LeaveGuardProvider", "useLeaveGuard", "LeaveConfirmDialog"],
    action: "保存评分规则、提交、继续编辑、放弃修改或保存后离开", states: "必填失败和回焦、未保存切换保护、确认、取消及继续编辑",
    implementation: [shared("layout/process-host"), shared("layout/leave-guard-context"), shared("layout/overlays")], recipes: coss("field", "alert-dialog"), extension: "ProcessHost 收拢动作，LeaveGuard 管理编辑和切换意图。Gallery 保存为本地示例状态。" },
  { id: "focus", label: "纸面标尺", sample: demo("layout-fixtures"), exports: ["AppShell", "PaperStage", "PrismRulerShell", "InspectorSlot", "ToggleGroup", "Field", "FieldError", "Input", "Button"],
    action: "读原卷标尺、打开检查器，在检查器和 Agent 间切换", states: "浅色纸面与细刻线、横纵同距 160px（顶部 00–20、左侧 A–Z）、随可用宽高显示、窄屏预览返回", implementation: ["packages/ui/styles/ruler.css", shared("ruler-shell"), shared("layout/app-shell")],
    options: [
      controlOptions("PrismRulerShell", { appearance: ["paper"] }),
      controlOptions("ToggleGroup", { variant: ["outline"], size: ["sm"] }),
      controlOptions("Input", { variant: ["default"], size: ["default"] }),
    ],
    recipes: coss("toggle-group", "button"), extension: "OLE 纸面、标尺和复核辅助通道。" },
  { id: "grading", label: "AI 批阅", sample: demo("rubric-review-specimen"), exports: specimenProfiles.grading!.components,
    action: "对照匿名作答按评分点给分，查看总分变化、写下改判理由、保存或撤回。",
    states: "数学与化学评分点、分题草稿、改判回执和撤回；整题改判保留失败重试、离开守卫和人工核验。",
    implementation: [shared("layout/grading-review-primitives"), demo("grading-review-shared"), demo("answer-review-stages"), "apps/gallery/src/answer-review-samples.ts",
      "apps/gallery/src/rubric-review-specimen.css", demo("layout-fixtures")],
    hosts: [{ label: "工作台批阅 · 按评分点核分", href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/1cd846865d4fccc25fb86921dc6cd082aaaaaad0/src/features/teacher/grading/AiGradingReviewEditor.tsx" }],
    recipes: coss("accordion", "badge", "field"), extension: "草稿与回执按题保存在当前画布内，原卷和评分均为画廊示例。" },
  { id: "overlays", label: "浮层组合", sample: demo("layout-fixtures"), exports: ["WorkbenchDialog", "DrawerChannelHost", "LeaveConfirmDialog", "Popover", "Select", "ToastProvider", "Button"],
    action: "打开复核设置、在抽屉中切换、处理未保存的编辑", states: "SM／MD／LG、全屏、嵌套浮层、继续／放弃／保存、失败重试和回焦",
    options: [controlOptions("WorkbenchDialog", { size: ["sm", "md", "lg"] })],
    implementation: [shared("layout/overlays"), shared("layout/drawer-channel"), shared("coss/dialog"), shared("coss/alert-dialog")], recipes: coss("dialog", "alert-dialog", "drawer"),
    extension: "公开弹层槽位提供材质和焦点。OLE 管理安全区、全屏、抽屉层级和离开意图。" },
  { id: "states", label: "页面状态", sample: demo("layout-fixtures"), exports: ["LayoutList", "PageStatePanel", "Button", "Spinner"],
    action: "重试、重置筛选、重试失败项", states: "加载、失败、无权限、空、无结果、部分成功",
    implementation: [shared("layout/page-states")], recipes: coss("button", "spinner"), extension: "页面反馈与组件页使用同一 OLE 面板。" },
];

const classroomQuestionExample: GalleryExample = {
  id: "classroom-question", label: "题目卡片", sample: demo("question-bank-specimen"), href: "./#classroom-question",
  exports: specimenProfiles["classroom-question"]!.components,
  aiExports: ["AiTaskStateChip"],
  action: "按学科选题，阅读化学式和结构图。模拟生成变式题、衍生题，每组三道可逐题入篮、换组或重试。支持收藏、反馈和题目档案。",
  states: "题库覆盖单选、填空、解答、化学结构读图和实验论证。新建题目预览覆盖多选、判断、材料复合，以及作者页的连线、作图和写作题。课堂讲评可分步揭示答案与解析。",
  implementation: [
    "apps/gallery/src/question-bank-examples.ts", "apps/gallery/src/question-bank-specimen.css", demo("question-bank-text"),
    demo("question-bank-basket"), demo("question-answer-figure"), demo("question-feedback"), demo("question-related-practice"),
    "apps/gallery/src/question-related-examples.ts", "apps/gallery/src/question-typography.css", "apps/gallery/src/question-answer-figure.css",
    demo("question-parts"), "apps/gallery/src/question-probability-practice.ts",
    "apps/gallery/src/question-chemistry-examples.ts", demo("question-chemistry-text"), demo("question-structure-figure"),
    "apps/gallery/src/question-structure-figure.css", "apps/gallery/src/question-practice-client.ts", "apps/gallery/question-practice-preview.mjs",
    "apps/gallery/src/question-stem-practice-sets.ts", "apps/gallery/src/question-humanities-practice-sets.ts", demo("question-draft-response-examples"),
    demo("question-create-preview-specimen"), demo("classroom-question-specimen"), demo("gallery-select"),
    shared("coss/card"), shared("coss/tabs"), shared("coss/collapsible"), shared("coss/table"), shared("coss/button"),
  ],
  recipes: coss("card", "tabs", "collapsible", "button"),
  hosts: [
    { label: "工作台题库卡", href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/1cd846865d4fccc25fb86921dc6cd082aaaaaad0/src/features/teacher/papers/PaperQuestionCard.tsx" },
    { label: "工作台变式题对照", href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/1cd846865d4fccc25fb86921dc6cd082aaaaaad0/src/features/teacher/papers/RelatedQuestionsDialog.tsx" },
    { label: "工作台参考图与师生预览", href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/1cd846865d4fccc25fb86921dc6cd082aaaaaad0/src/features/teacher/questions/QuestionDraftPreview.tsx" },
    { label: "题库详情与标签", href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/1cd846865d4fccc25fb86921dc6cd082aaaaaad0/src/components/prism-next/question-details.tsx" },
    { label: "新建题目的师生预览", href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/1cd846865d4fccc25fb86921dc6cd082aaaaaad0/src/features/teacher/papers/question-create/CreateQuestionPreview.tsx" },
    { label: "作者页连线、作图与写作题型", href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/1cd846865d4fccc25fb86921dc6cd082aaaaaad0/src/features/teacher/shared/question-draft-types.ts" },
    { label: "工作台课堂讲评 · 1cd84686", href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/1cd846865d4fccc25fb86921dc6cd082aaaaaad0/src/features/teacher/post-exam/ClassroomDisplay.tsx#L91" },
    { label: "工作台讲评状态 · 1cd84686", href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/1cd846865d4fccc25fb86921dc6cd082aaaaaad0/src/features/teacher/post-exam/classroom-presentation.ts#L54" },
    { label: "工作台九年级样题 · 1cd84686", href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/1cd846865d4fccc25fb86921dc6cd082aaaaaad0/src/mocks/workspace/math-nine-questions.ts#L5" },
    { label: "高中跨学科样题", href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/1cd846865d4fccc25fb86921dc6cd082aaaaaad0/src/mocks/workspace/high-school-subjects.ts" },
    { label: "英语样题与题库生成入口", href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/1cd846865d4fccc25fb86921dc6cd082aaaaaad0/src/mocks/workspace/high-school-questions.ts" },
    { label: "材料题原卷 · Word 导入样例", href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/1cd846865d4fccc25fb86921dc6cd082aaaaaad0/public/samples/word-intake-sample.docx" },
  ],
  extension: "题库使用工作台自带的跨学科样题。新建预览另外展示草稿和材料小问。收藏、入篮和讲评操作仅在当前样例内生效。",
};

const gradingWorkbench = "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/1cd846865d4fccc25fb86921dc6cd082aaaaaad0/src/features/teacher/grading";
const scanSources = [demo("scan-batch-monitor"), demo("teacher-other-scan-tasks"), demo("batch-grading-progress"),
  "packages/ui/src/layout/scan-task-deck.tsx", "packages/ui/src/layout/scan-batch-optical-track.tsx",
  "packages/ui/src/layout/observe-ole-context.ts", "packages/ui/styles/scan-task-deck.css",
  "apps/gallery/src/scan-batch-monitor-model.ts", "apps/gallery/src/scan-specimen-navigation.ts", "apps/gallery/src/teacher-scan-specimen.css"];
const teacherMediaExamples: GalleryExample[] = [
  { id: "student-scan", label: "学生答卷扫描卡", sample: demo("teacher-scan-specimen"), href: "./#student-scan",
    exports: specimenProfiles["student-scan"]!.components, implementation: [demo("scan-optical-workspace"), "apps/gallery/src/scan-optical-workspace.css",
      "apps/gallery/src/teacher-scan-model.ts", "apps/gallery/src/scan-card-monitor-adapter.ts", demo("scan-optical-matrix"), "apps/gallery/src/scan-optical-matrix.css", demo("student-paper-review"), "apps/gallery/src/teacher-scan-media.ts", ...scanSources],
    action: "从名单选择学生，切换光学点阵、双面原卷和第 8 题定位，补扫并核对。", states: "待收、已收、缺背面、补扫和解析核对。",
    hosts: [{ label: "智能批阅 · 学生试卷", href: `${gradingWorkbench}/SmartGradingReceive.tsx` }],
    history: [{ label: "Dots Engine · Scan Bar", href: "https://dotsengine.dev/r/scan-bar.json" }],
    related: [{ label: "查看顶部批阅任务监控器", href: "?view=specimen&group=education#grading-monitor" }],
    recipes: coss("toggle-group", "progress", "button"), extension: "OLE Optical Matrix 双栏卷面使用本地扫描样张，顶部复用 96 号任务监控。" },
  { id: "grading-monitor", label: "批阅任务监控器", sample: demo("teacher-monitor-specimen"), href: "./#grading-monitor",
    exports: specimenProfiles["grading-monitor"]!.components,
    implementation: [...scanSources, demo("scan-task-deck")],
    action: "查看整批答卷的收卷、解析和批阅进度，定位积压或异常，按需打开原卷。",
    states: "高速流转、异常核对、连续收卷、批阅完成。",
    hosts: [{ label: "工作台首页 · 任务监控", href: `${gradingWorkbench}/next/GradingHomeNext.tsx#L189` },
      { label: "扫描状态", href: `${gradingWorkbench}/next/GradingScanStatus.tsx` },
      { label: "批阅进度", href: `${gradingWorkbench}/next/GradingWorkOverview.tsx` }],
    history: [{ label: "Dots Engine · Radar Circle", href: "https://dotsengine.dev/r/radar-circle.json" }],
    related: [{ label: "查看学生答卷扫描卡", href: "?view=specimen&group=education#student-scan" }],
    recipes: coss("progress", "badge", "popover", "drawer"), extension: "光学点阵对照 ole_task_monitor.html，分别呈现收卷扫光、解析闪点和批阅色波。轨道显示批次占比，读数给出准确份数。95 号复用同一监控器并提供双面原卷核对。" },
  { id: "teaching-image", label: "教学配图生成", sample: demo("teacher-image-specimen"), href: "./#teaching-image",
    exports: specimenProfiles["teaching-image"]!.components, aiExports: ["AiTaskStateChip", "AiStateChip"],
    action: "观察折射光路逐步成形，后台精绘时查看原图，放大比较并采用课堂配图。", states: "待生成、光学合成、基础版、后台精绘、双版本、物理校验异常和失败重试。",
    implementation: [demo("teaching-image-workspace"), "apps/gallery/src/teaching-image-workspace.css", "apps/gallery/src/teacher-image-model.ts",
      demo("teaching-optical-matrix"), "apps/gallery/src/teaching-optical-matrix.css",
      "apps/gallery/src/teacher-image-refraction-basic.svg", "apps/gallery/src/teacher-image-refraction-angles.svg",
      shared("ai/task-state-chip"), "packages/ui/styles/ai-task-state-chip.css"],
    recipes: coss("card", "dialog", "toggle-group"), related: [{ label: "题库题卡与变式生成", href: "?view=specimen&group=education#classroom-question" }],
    extension: "参照 OLE Diagram Synthesizer。光学点阵演示合成过程，基础版和角度标注版均为本地 SVG；教师确认后才更新本次样例的用图。" },
];

export const galleryGroups: GalleryGroup[] = [
  ...teacherActionGroups.map((group) => ({
    ...group,
    examples: group.label === "题目与工作面" ? [...group.examples, classroomQuestionExample, ...teacherMediaExamples] : group.examples,
    fixture: true,
    collection: "教师动作",
  })),
  ...componentGroups,
  { label: "Agent 组件", examples: [...packEComponentExamples, {
    id: "tag-mentions", label: "协作教师提及", sample: demo("tag-mentions-specimen"),
    exports: ["Avatar", "AvatarImage", "AvatarFallback", "Badge", "Button", "Kbd"], aiExports: ["Composer"],
    action: "在备课便笺里连续提及协作教师，也可移除一位教师，继续编辑后提交本地演示回执。",
    states: "连续提及、多人草稿与无匹配；Shift 加回车或点击可连续选择，普通确认返回正文。",
    recipes: [{ label: "COSS Tag Particles", href: "https://coss.com/ui/particles?tags=tag" },
      { label: "COSS · 连续提及", href: "https://coss.com/ui/r/p-composer-13.json" }],
    implementation: [shared("ai/composer"), shared("ai/coss/composer")],
  }, {
    id: "ai-stage-artifact-shell", label: "制品工作面", sample: demo("agent-artifact-specimen"),
    exports: ["Button", "Badge", "Tabs", "TabsList", "TabsTab", "TabsPanel"],
    aiExports: ["StageArtifactShell", "AiStateChip"],
    action: "切换项目核对清单的版本，核对同步状态并导出当前版本文本。",
    states: "V1 草稿待同步、V2 已确认且同步、当前版本的 .txt 下载。",
    implementation: [shared("ai/primitives/stage-artifact-shell"), "apps/gallery/src/agent-artifact-data.ts"],
    recipes: coss("tabs", "button", "badge"),
  }] },
  { label: "工作台场景", examples: fixtureExamples, fixture: true },
];

export function exampleHref(example: Pick<GalleryExample, "id" | "standalone" | "optionLinks" | "href">, fixture?: boolean, query?: string) {
  if (example.id === "controls" && query && isBookmarkSearch(query)) return "?view=specimen&state=bookmark-state#controls";
  if (query && example.optionLinks) {
    const options = requestedControlOptions(searchTerms(query));
    for (const [component, href] of Object.entries(example.optionLinks)) {
      if (options.has(searchText(component))) return href;
    }
  }
  return example.href ?? (fixture ? `?fixture=${example.id}` : example.standalone ? `?component=${example.id}` : `./#${example.id}`);
}
export const catalogSourcePaths = [...new Set([
  // Publish source only for numbered specimens and the two supported workbench composition demos.
  ...galleryGroups.flatMap(({ examples }) => examples.filter(({ id }) => Object.hasOwn(galleryNumbers, id) || id === "top-bar" || id === "workbench-search")
    .flatMap((example) => [example, catalogSpecimenExample(example)])),
].flatMap(({ sample, implementation = [] }) => [sample, ...implementation]))].sort();

const searchText = (value: string) => value.normalize("NFKC").toLowerCase();
const searchTerms = (query: string) => searchText(query).trim().split(/\s+/).filter(Boolean);

function indexExample(group: Pick<GalleryGroup, "collection" | "label">, example: GalleryExample) {
  const { id, label, exports, action, states, extension, aiExports = [], options = [], recipes = [], drivers = [], history = [], hosts = [] } = example;
  const apiNames = [...exports, ...aiExports, ...(example.subjectExports ?? [])].map(searchText);
  const controls = options.map(({ component, family, values }) => ({
    names: (family ? [component, family] : [component]).map(searchText),
    values: values.map(searchText),
  }));
  const presetAliases = id === "controls" ? bookmarkSearchAliases : [];
  const text = searchText([group.collection, group.label, id, label, directoryShortLabels[id], ...apiNames, ...presetAliases, example.practice?.label, action, states, extension,
    ...controls.flatMap(({ values }) => values),
    ...[...recipes, ...drivers, ...history, ...hosts].map(({ label }) => label)].join(" "));
  return { example, apiNames, text, controls };
}
const searchIndex = galleryGroups.map((group) => ({
  group,
  entries: group.examples.map((example) => indexExample(group, example)),
}));
const agentEvidenceSearchEntry = indexExample({ label: "通用 Agent" }, agentEvidenceExample);
const searchEntries = searchIndex.flatMap(({ entries }) => entries);
const knownApis = new Set(searchEntries.flatMap(({ apiNames }) => apiNames));
const knownOptions = new Set(searchEntries.flatMap(({ controls }) => controls.flatMap(({ values }) => values)));

function requestedControlOptions(terms: string[]) {
  const matches = new Map<string, string[]>();
  let component = terms.find((term) => knownApis.has(term));
  if (!component) return matches;
  for (const term of terms) {
    if (knownApis.has(term)) component = term;
    else if (knownOptions.has(term)) matches.set(component, [...(matches.get(component) ?? []), term]);
  }
  return matches;
}

export function findGalleryExamples(query: string, includeAgentEvidence = false) {
  const terms = searchTerms(query);
  const options = [...requestedControlOptions(terms)];
  const requiredApis = options.length ? terms.filter((term) => knownApis.has(term)) : [];
  const matches = ({ apiNames, text, controls }: ReturnType<typeof indexExample>) =>
    terms.every((term) => text.includes(term)) &&
    requiredApis.every((api) => apiNames.includes(api)) &&
    options.every(([api, values]) => controls.some((control) => control.names.includes(api) &&
      values.every((value) => control.values.includes(value))));
  const matchesAgentEvidence = includeAgentEvidence && matches(agentEvidenceSearchEntry);
  return searchIndex.map(({ group, entries }) => ({
    ...group,
    examples: entries.filter((entry) => matches(entry) || matchesAgentEvidence && entry.example.id === agentEvidenceSpecimenId)
      .map(({ example }) => example),
  })).filter(({ examples }) => examples.length > 0);
}
