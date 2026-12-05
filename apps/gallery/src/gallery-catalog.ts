import { bookmarkSearchAliases, isBookmarkSearch, stageStates } from "./b-stage-routes.ts";
import { legacyPackEExamples, packEComponentExamples, teacherActionGroups } from "./gallery-pack-e-catalog.ts";
import { featuredSpecimen } from "./gallery-featured.ts";
import { controlOptions, type GalleryControlOptions } from "./gallery-control-options.ts";
import { directoryShortLabels } from "./gallery-directory-labels.ts";

type Reference = { label: string; href: string };

export type GalleryExample = {
  id: string;
  label: string;
  sample: string;
  exports: string[];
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
const shadcnAiRevision = "28ec0d7ad085fac9a03605318684cc8faa29917b";
const shadcnAi = (name: string): Reference[] => [
  { label: `shadcn/ui Base · ${name}`, href: `https://ui.shadcn.com/docs/ai-elements/base/${name}` },
  { label: `Base ${name} · 示例源码`, href: `https://github.com/shadcn-ui/ui/blob/${shadcnAiRevision}/apps/v4/content/docs/ai-elements/base/${name}.mdx` },
];
const workbenchRevision = "fce37fae19b90f567e509f237fd381a3253e4227";
const workbenchReference = (label: string, path: string): Reference => ({
  label: `${label} · 工作台历史快照 ${workbenchRevision.slice(0, 8)}`,
  href: `https://gitlab.wj985.cc/ole/ole-workbench/-/blob/${workbenchRevision}/${path}`,
});
const reuiBase = (name: string) => `https://github.com/keenthemes/reui/blob/067aa0dc7f8bbfec1cd76fc5ad31f842be5f569a/registry-reui/bases/base/reui/${name}.tsx`;
const dice = (name: string): Reference[] => [{ label: `Dice UI ${name}`, href: `https://github.com/sadmann7/diceui/blob/618791b98e571772db9fd643c244b62df71bb726/docs/registry/bases/base/ui/${name}.tsx` }];

export const componentGroups: GalleryGroup[] = [
  { label: "视觉基础", examples: [
    { id: "prism-colors", label: "颜色", sample: demo("prism-colors-specimen"), exports: ["Button", "Badge"],
      action: "在讲评单上对照品牌强调、表面与文字、操作和反馈。", states: "浅色、深色、暗色工作区内的浅色纸面。",
      recipes: [{ label: "COSS Styling", href: "https://coss.com/ui/docs/styling" }],
      related: [{ label: "色彩、材质与纸面", href: "?view=components#foundations" }],
      implementation: ["packages/ui/styles/tokens.css", "packages/ui/styles/theme-workbench.css", demo("pack-a-demos")] },
    { id: "avatar", label: "头像", sample: demo("avatar-specimen"),
      exports: ["Avatar", "AvatarImage", "AvatarFallback", "Tooltip", "TooltipProvider", "TooltipTrigger", "TooltipPopup", "Popover", "PopoverTrigger", "PopoverPopup", "PopoverTitle", "Button"],
      action: "查看备课组成员与分工，聚焦头像查看姓名，点击 +2 查看其他成员。",
      states: "有照片、姓名回退、头像组与溢出名单；悬停或键盘聚焦显示成员姓名。",
      recipes: [...coss("avatar"), { label: "COSS Avatar Particles", href: "https://coss.com/ui/particles?tags=avatar" }],
      implementation: [shared("coss/avatar"), shared("coss/tooltip"), shared("coss/popover")] },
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
      implementation: [shared("coss/card")] },
    { id: "foundations", label: "色彩、材质与纸面", sample: demo("pack-a-demos"), exports: ["PrismRulerShell", "PaperStage", "Meter", "MeterTrack", "Switch", "Button"],
      action: "读纸面坐标、切换密度和斜纹", states: "明暗表面、嵌套浅色纸面、常规／紧凑、近完成／细轨", recipes: coss("meter", "switch"),
      options: [
        controlOptions("PrismRulerShell", { appearance: ["paper"] }),
        controlOptions("MeterTrack", { pattern: ["solid", "hatch"] }, "Meter"),
        controlOptions("Button", { variant: ["ghost"], size: ["default"], focusMode: ["inset"] }),
        controlOptions("Button", { variant: ["outline"], size: ["default"] }),
        controlOptions("Button", { variant: ["outline", "ghost"], size: ["sm"] }),
      ],
      implementation: ["packages/ui/styles/tokens.css", shared("ruler-shell")], extension: "OLE 主题、结构标尺、纸面和批阅斜纹。视觉基准来自 Geist。" },
    { id: "status-labels", label: "状态标签", sample: demo("badge-specimen"), exports: ["Badge"],
      action: "在批阅记录中识别待复核数量、核验依据和异常等级。", states: "队列计数、AI 建议、规则核验、人工已核验、必须处理与阻断错误。",
      options: [
        controlOptions("Badge", { variant: ["outline", "info", "success", "secondary", "warning", "error", "ai-suggested", "rule-verified", "human-verified", "review-recommended", "action-required", "blocking-error"], size: ["default"] }),
        controlOptions("Badge", { variant: ["default"], size: ["lg"] }),
        controlOptions("Badge", { variant: ["destructive", "secondary"], size: ["sm"] }),
      ],
      recipes: coss("badge#with-icon", "badge#with-count"), implementation: [shared("coss/badge"), demo("feedback-demos")],
      related: [{ label: "状态标签完整变体与尺寸", href: "?view=components#status-labels" }], extension: "OLE 定义批阅事实和异常等级。" },
  ] },
  { label: "基础控件", examples: [
    { id: "textarea", label: "多行文本框", sample: demo("textarea-specimen"),
      exports: ["Textarea", "Field", "FieldLabel", "FieldDescription", "FieldError", "Button"],
      action: "编辑多行讲评备注并保存草稿，或回看已归档的内容。",
      states: "编辑、已修改、保存成功、只读和必填错误。提交空白备注时回到文本框，输入正文后解除错误。",
      recipes: coss("textarea#form-integration", "field"), implementation: [shared("coss/textarea"), shared("coss/field")],
      related: [{ label: "按钮与表单控件", href: "./#controls" }, { label: "讲评备注对话框", href: "?view=specimen&state=notes#dialog" }] },
    { id: "radio-group", label: "单选组", sample: demo("radio-group-specimen"),
      exports: ["RadioGroup", "Radio", "Fieldset", "FieldsetLegend", "Label"],
      action: "为一次作业选择文字、图片或文档提交，可以点击选项说明或使用方向键。",
      states: "基础单选、带说明的选项和部分禁用。组内保留一个选中值，键盘切换时跳过禁用项。",
      recipes: coss("radio-group#with-description", "radio-group#disabled"), implementation: [shared("coss/radio-group")],
      related: [{ label: "按钮与表单控件", href: "./#controls" }, { label: "复选框组", href: "./#checkbox-group" }] },
    { id: "switch", label: "开关", sample: demo("switch-specimen"),
      exports: ["Switch", "Field", "FieldLabel", "FieldDescription", "Meter", "MeterLabel", "MeterValue", "MeterTrack", "MeterIndicator"],
      action: "切换待批阅部分的斜纹，或调整作业重新提交权限并查看学生端反馈。",
      states: "开启、关闭、截止后锁定。切换斜纹时批阅份数保持一致。",
      recipes: coss("switch#with-description", "switch#disabled"), implementation: [shared("coss/switch"), shared("coss/meter")],
      related: [{ label: "按钮与表单控件", href: "./#controls" }, { label: "进度与柱状图", href: "./#data-textures" }] },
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
      exports: ["Autocomplete", "AutocompleteInput", "AutocompletePopup", "AutocompleteList", "AutocompleteGroup", "AutocompleteGroupLabel", "AutocompleteCollection", "AutocompleteItem", "AutocompleteEmpty", "Field", "FieldLabel", "FieldDescription", "Button"],
      action: "按章节和资料名称查找资源，选择分组建议或提交自己的关键词。",
      states: "分组建议、自由输入、无匹配与禁用；清空后可重新搜索。",
      recipes: [...coss("autocomplete"), { label: "COSS Autocomplete Particles", href: "https://coss.com/ui/particles?tags=autocomplete" }],
      implementation: [shared("coss/autocomplete"), shared("coss/field")] },
    { id: "select", label: "选择器", sample: demo("select-specimen"),
      exports: ["Select", "SelectTrigger", "SelectValue", "SelectPopup", "SelectItem", "SelectGroup", "SelectGroupLabel", "SelectSeparator", "Field", "FieldLabel", "FieldDescription"],
      action: "筛选班级，查看待批任务及每项剩余份数。",
      states: "初始占位、选中班级、年级分组、不可选项及整字段禁用。可使用方向键选择，按 Esc 收起。",
      recipes: coss("select", "select#with-groups", "select#disabled"), implementation: [shared("coss/select")] },
    { id: "command", label: "命令面板", sample: demo("command-specimen"),
      exports: ["Command", "CommandInput", "CommandList", "CommandGroup", "CommandItem", "CommandDialog", "CommandDialogPopup"],
      action: "在行内或弹窗中检索并执行教学命令。",
      states: "从顶部切换行内、无结果或弹窗。方向键切换命令，回车执行，Esc 关闭弹窗并回到触发位置。",
      recipes: coss("command"), implementation: [shared("coss/command")] },
    { id: "teacher-topbar", label: "教师工作台顶栏", sample: demo("teacher-topbar-demo"), exports: ["TopBar", "Button", "Badge", "ToggleGroup", "ToggleGroupItem", "Sheet", "Popover", "Command", "CommandDialog", "CommandDialogTrigger", "CommandDialogPopup", "Kbd"],
      action: "进入功能模块、筛选批阅状态、读取通知", states: "当前入口、互斥选择、批阅提醒、通知未读、窄屏导航",
      options: [
        controlOptions("Button", { variant: ["secondary", "ghost", "outline"], size: ["sm"] }),
        controlOptions("Button", { variant: ["ghost"], size: ["icon-sm", "xs"] }),
        controlOptions("Badge", { variant: ["secondary"], size: ["sm"] }),
        controlOptions("ToggleGroup", { variant: ["default"], size: ["sm"] }),
      ],
      recipes: coss("button", "toggle-group", "sheet", "popover", "command", "kbd"), implementation: [shared("layout/app-shell"), shared("coss/command")], extension: "模块路由、批阅试卷、计数和提醒为 Gallery 合成数据。" },
    { id: "navigation-buttons", label: "导航按钮", sample: demo("navigation-demos"), exports: ["Button"],
      action: "前往页面、返回组件目录搜索", states: "真实链接、当前页、选中与常规、提醒图标", recipes: coss("button"),
      options: [
        controlOptions("Button", { variant: ["secondary", "ghost", "outline"], size: ["sm"] }),
        controlOptions("Button", { variant: ["outline"], size: ["icon-sm"] }),
      ] },
    { id: "workbench-search", label: "工作台搜索", sample: demo("teacher-topbar-demo"), exports: ["Command", "CommandDialog", "CommandDialogTrigger", "CommandDialogPopup", "Kbd", "Button"],
      action: "用 Ctrl+K 或 ⌘K 搜索功能并跳转", states: "键盘打开、过滤、空结果、选择、关闭回焦",
      options: [controlOptions("Button", { variant: ["outline"], size: ["sm"] })],
      recipes: coss("command", "kbd"), extension: "路由、数据和快捷键由示例绑定。" },
    { id: "chapter-tree", label: "章节树导航", sample: demo("chapter-tree-demo"), exports: ["Tree"],
      action: "用方向键浏览教材、展开章节、选择小节、重试加载或切换教材版本", states: "焦点与当前章节、按需加载、空分支、失败重试、旧版本回执",
      implementation: [shared("particles/tree"), "packages/ui/src/particles/SOURCE.md", "packages/ui/src/particles/LICENSE"],
      recipes: [{ label: "COSS Origin Tree", href: "https://github.com/cosscom/ui/blob/e937becd2d5ffb5c621eed6f8b1f223cbb6051e7/apps/origin/registry/default/ui/tree.tsx" }, { label: "ReUI Base Tree · 交互参考", href: reuiBase("tree") }],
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
      action: "切换教师任务和试题篮，再比较批阅记录的下划线标签与检查时间的分段标签。",
      states: "前置图标与数量徽标、选中和禁用状态、方向键导航。",
      recipes: [...coss("tabs"), { label: "COSS Tabs Particles", href: "https://coss.com/ui/particles?tags=tabs" }],
      implementation: [shared("coss/tabs")],
      options: [
        controlOptions("TabsList", { variant: ["underline"], size: ["default"] }, "Tabs"),
        controlOptions("TabsList", { variant: ["default"], size: ["sm"] }, "Tabs"),
      ] },
    { id: "navigation", label: "导航", sample: demo("navigation-specimen"), exports: ["Button"],
      action: "打开教学档案不同分区，或从工作台导航进入教学资源与批阅页面。", states: "当前分区、普通链接、键盘焦点、标准／紧凑／大号尺寸。",
      recipes: [...coss("button"), { label: "COSS Navigation Particles · 上游参照", href: "https://coss.com/ui/particles?tags=navigation" }],
      implementation: [shared("coss/button"), demo("navigation-demos")],
      related: [{ label: "工作台导航按钮", href: "?view=specimen#navigation-buttons" }] },
    { id: "pagination", label: "分页", sample: demo("pagination-specimen"), exports: ["Pagination", "PaginationLink", "PaginationPrevious", "PaginationNext", "Select", "Button", "Alert", "Table"],
      action: "按页码翻看试卷，用上下页连续浏览，或直接跳到一段记录。", states: "当前页、首尾边界、省略页码、范围跳转。在「翻页与重试」中可调整每页条数，模拟失败并重试。",
      recipes: [...coss("pagination"), { label: "COSS Pagination Particles", href: "https://coss.com/ui/particles?tags=pagination" }],
      implementation: [shared("coss/pagination"), demo("navigation-demos")], extension: "翻页、选择范围和重试均使用本地试卷样例。" },
    { id: "toolbar", label: "资源工具栏", sample: demo("toolbar-specimen"), exports: ["Toolbar", "ToolbarButton", "Button", "ToggleGroup", "ToggleGroupItem", "Tooltip", "Menu"],
      action: "在课堂图片旁查看讲解，用文档工具栏翻页，或在试卷上切换原稿与批注、定位作答区。",
      states: "图片讲解、原稿与标注、作答区定位、无标注时的禁用原因，文档预览的翻页与菜单回焦。",
      recipes: coss("toolbar", "toggle-group", "tooltip", "menu"), implementation: [shared("coss/toolbar"), demo("preview-toolbar"), demo("preview-zoom"), demo("exam-preview")],
      history: [{ label: "卷面工具栏交互参考 · DesignMe", href: "https://designme.dev/components/tool-rail" }],
      related: [{ label: "教学图片缩放", href: "?view=specimen&state=image#group" }, { label: "讲义适宽阅读", href: "?view=specimen&state=handout#group" }] },
    { id: "searchable-picker", label: "可搜索选择器", sample: demo("combobox-specimen"), exports: ["Combobox", "ComboboxInput", "ComboboxItem", "ComboboxChips", "ComboboxChip", "ComboboxChipsInput", "ComboboxEmpty", "ComboboxPopup", "ComboboxList", "ComboboxClear", "Field", "FieldLabel", "FieldDescription", "Button", "Badge"],
      action: "搜索章节并选定试题归属、增删知识点标签，或按姓名、学号或座号查找学生。",
      states: "章节单选、知识点多选、无匹配与清除。学生名单预设可使用原有的查找与学科多选。",
      options: [
        controlOptions("ComboboxInput", { variant: ["subtle"], size: ["default"] }, "Combobox"),
        controlOptions("Badge", { variant: ["outline"], size: ["default"] }),
      ],
      recipes: coss("combobox", "combobox#with-clear-button", "combobox#with-multiple-selection", "field"),
      implementation: [shared("coss/combobox"), demo("control-demos")] },
    { id: "sliders", label: "滑块与数值", sample: demo("control-demos"), exports: ["Slider", "SliderValue", "NumberField", "NumberFieldInput", "Field"],
      action: "拖动或键入速度、分数上下限", states: "单值、区间、禁用、步进边界及同步输入", recipes: coss("slider", "number-field", "field") },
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
    { id: "tags-input", label: "标签输入", sample: demo("wave-two-demos"), exports: ["TagsInput", "InputGroup", "InputGroupInput", "Badge", "Button"],
      action: "输入可自由命名的标签，按回车或逗号添加", states: "中文 IME、去重、粘贴、上限、退格、删除后回焦",
      implementation: [shared("particles/tags-input")], recipes: coss("combobox#multiple-selection", "input-group", "badge"), history: dice("tags-input"),
      extension: "COSS 多选标签承担有候选名单的选择。OLE 以 InputGroup 和 Badge 组合自由录入与分隔逻辑。" },
    { id: "editable", label: "行内编辑", sample: demo("wave-two-demos"), exports: ["Editable", "Input", "Button", "Field", "FieldLabel"],
      action: "就地改名、保存或按 Escape 取消", states: "进入编辑、中文输入、确认、取消和回焦",
      implementation: [shared("particles/editable")], recipes: coss("input", "button", "field"), history: dice("editable"),
      extension: "OLE 维护单行草稿及确认、取消和回焦。" },
    { id: "file-upload", label: "文件选择、拖入与预览", sample: demo("file-upload-demo"), exports: ["FileUpload", "Input", "Button", "Field", "FieldDescription", "FieldError", "Alert", "Dialog"],
      action: "选择或拖入多个文件、预览、移除和重试", states: "格式与大小校验、部分拒收、重选同文件、预览关闭回焦、失败保留和重试",
      implementation: [shared("particles/file-upload"), "packages/ui/src/particles/SOURCE.md"],
      recipes: [...coss("input#file", "field"), ...shadcn("attachment", "Attachment"), { label: "ReUI Base File Upload · 交互参考", href: "https://reui.io/docs/components/base/file-upload" }], history: dice("file-upload"),
      extension: "COSS Input 与 Button 调用系统选择器。队列行采用 Base Attachment 的媒体、名称、元数据和操作结构。OLE 保留累计选择、校验和回焦，宿主提供处理与重试。" },
  ] },
  { label: "提示与浮层", examples: [
    { id: "dialog", label: "对话框", sample: demo("dialog-specimen"),
      exports: ["Dialog", "DialogTrigger", "DialogPopup", "DialogHeader", "DialogTitle", "DialogDescription", "DialogPanel", "DialogFooter", "DialogClose",
        "Menu", "MenuTrigger", "MenuPopup", "MenuItem", "Field", "FieldLabel", "FieldDescription", "Textarea", "Button", "Card", "CardHeader", "CardTitle", "CardDescription", "CardPanel", "CardFooter"],
      action: "从题目行查看学生作答，填写讲评备注，保存或取消编辑。", states: "菜单触发、备注编辑与回显、长内容滚动、关闭回焦。",
      recipes: coss("dialog", "dialog#open-from-a-menu"), implementation: [shared("coss/dialog")] },
    { id: "context-menu", label: "右键菜单", sample: demo("context-menu-specimen"),
      exports: ["ContextMenu", "ContextMenuTrigger", "ContextMenuPopup", "ContextMenuGroup", "ContextMenuGroupLabel", "ContextMenuItem",
        "ContextMenuSub", "ContextMenuSubTrigger", "ContextMenuSubPopup", "ContextMenuSeparator", "Badge", "Button", "Kbd"],
      action: "在作业上右键或按 Shift+F10，复制、移动到草稿或切换置顶。",
      states: "当前作业、移动子菜单、已置顶、取消后焦点返回。",
      recipes: coss("context-menu"), implementation: [shared("coss/context-menu")] },
    { id: "progress", label: "进度条", sample: demo("progress-specimen"),
      exports: ["Progress", "ProgressTrack", "ProgressIndicator", "ProgressLabel", "ProgressValue", "Button", "Card"],
      action: "逐份推进 24 份答卷的批阅进度，切换三种读数或完成剩余答卷。",
      states: "基础条、百分比、完成份数、全部完成与重置。",
      recipes: [...coss("progress"), { label: "COSS Progress Particles", href: "https://coss.com/ui/particles?tags=progress" }],
      implementation: [shared("coss/progress")] },
    { id: "alert-dialog", label: "确认弹窗", sample: demo("alert-dialog-specimen"),
      exports: ["AlertDialog", "AlertDialogTrigger", "AlertDialogPopup", "AlertDialogHeader", "AlertDialogTitle", "AlertDialogDescription", "AlertDialogFooter", "AlertDialogClose", "Button", "Dialog", "Textarea"],
      action: "确认删除草稿，或在离开编辑前选择保留或放弃修改。", states: "标准与简洁页脚、取消删除、确认删除、编辑后离开、返回继续编辑。",
      recipes: coss("alert-dialog", "alert-dialog#alert-dialog-with-bare-footer", "alert-dialog#close-confirmation"),
      implementation: [shared("coss/alert-dialog")] },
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
    { id: "inline-alerts", label: "页内提示", sample: demo("feedback-demos"), exports: ["Alert", "AlertTitle", "AlertDescription", "AlertAction", "Button"],
      action: "阅读提示和处理失败", states: "说明、警告、错误、成功与带动作提示", recipes: coss("alert"),
      options: [
        controlOptions("Alert", { variant: ["default", "info", "success", "error", "warning"] }),
        controlOptions("Button", { variant: ["outline"], size: ["sm"] }),
      ] },
    { id: "overlays", label: "对话框与菜单", sample: demo("app"), exports: ["Dialog", "AlertDialog", "AlertDialogFooter", "Sheet", "Popover", "PreviewCard", "ContextMenu", "Button"],
      action: "编辑资料、确认放弃、打开二级菜单", states: "分隔／同色底栏、安全按钮首焦点、右侧 Sheet、菜单禁用、子菜单、关闭回焦",
      options: [
        controlOptions("AlertDialogFooter", { variant: ["default", "bare"] }, "AlertDialog"),
        controlOptions("Button", { variant: ["default", "outline", "ghost", "destructive", "destructive-outline"], size: ["default"] }),
      ],
      implementation: [demo("draft-confirmation"), shared("coss/alert-dialog")], recipes: coss("dialog", "alert-dialog", "sheet", "popover", "preview-card", "context-menu") },
    { id: "scoped-overlays", label: "嵌套浮层", sample: demo("pack-b-demos"), exports: ["Dialog", "Popover", "Menu", "Sheet", "Drawer", "ToastProvider", "PortalScope", "DatePicker"],
      action: "在对话框内选日期、切换主题密度、逐层关闭", states: "主题和密度继承、菜单禁用、抽屉、关闭顺序及回焦",
      recipes: coss("dialog", "popover", "menu", "sheet", "drawer", "toast"), extension: "PortalScope 提供 OLE 主题、密度和挂载宿主。" },
    { id: "inline-submission", label: "保存与提交 · 按钮忙碌", sample: demo("inline-submission-demo"), exports: ["Button", "Field", "FieldLabel", "Input"],
      action: "编辑作业标题、原位保存草稿", states: "待保存、按钮忙碌、保存回执、保存期间继续编辑",
      options: [controlOptions("Button", { variant: ["default"], size: ["default"] })],
      implementation: [shared("coss/button"), shared("coss/spinner")], recipes: coss("button", "field", "input"),
      related: [{ label: "长任务取消与恢复", href: "./#loading-states" }] },
    { id: "loading-states", label: "加载与进行中 · 批阅队列", sample: demo("loading-states-demo"), exports: ["Badge", "Button", "Skeleton", "Progress", "ProgressLabel", "ProgressTrack", "ProgressIndicator"],
      action: "读取批阅清单、查看逐份进度、取消后继续、只重试失败项",
      states: "首次读取骨架、总量未知、实收计数、取消回执、恢复未完成项、部分失败与重试完成",
      options: [
        controlOptions("Button", { variant: ["default", "outline"], size: ["default"] }),
        controlOptions("Badge", { variant: ["success", "error", "info", "outline"], size: ["default"] }),
      ],
      implementation: [shared("coss/button"), shared("coss/spinner"), shared("coss/skeleton"), shared("coss/progress")],
      recipes: coss("button", "skeleton", "progress"),
      related: [{ label: "原位保存", href: "?view=specimen&state=draft#button" }, { label: "Agent 等待与审批", href: "./#agent-loading" },
        { label: "图表加载与刷新", href: "./#data-textures" }] },
    { id: "agent-loading", label: "Agent 等待、输出与审批", sample: demo("agent-loading-demo"), exports: ["Button"], aiExports: ["AiStateChip", "AiTaskStateChip", "Message", "Confirmation"],
      action: "等待 Agent 响应、阅读流式草案、批准或拒绝", states: "等待首字、逐段输出、静态审批、批准与拒绝回执",
      implementation: [shared("ai/presentation"), shared("ai/task-state-chip")], related: [
        { label: "批阅队列进度", href: "./#loading-states" },
        { label: "Agent 执行轨迹", href: "?view=specimen&demo=agent#ai-trace" },
      ] },
    { id: "page-states", label: "页面反馈", sample: demo("pack-b-demos"), exports: ["PageStatePanel", "Button", "Spinner"],
      action: "恢复失败、清空筛选、重试失败项", states: "加载、空、错误、部分成功、无结果、无权限",
      implementation: [shared("layout/page-states")], recipes: coss("button", "spinner"), extension: "OLE 面板规定状态、图标和恢复回调。Button 和 Spinner 是内部使用的基础件。" },
  ] },
  { label: "数据与布局", examples: [
    { id: "ruler", label: "内容区标尺", sample: demo("ruler-specimen"), exports: ["PrismRulerShell", "TopBar", "Breadcrumb", "BreadcrumbList", "BreadcrumbItem", "BreadcrumbLink", "BreadcrumbPage", "BreadcrumbSeparator", "Button", "Badge"],
      action: "从批阅任务列表进入详情，观察标尺如何贴合各页正文的顶边和左边。", states: "工作台、任务列表、任务详情；展开或收起二级导航。",
      related: [{ label: "原卷纸面与检查器", href: "?fixture=focus" }],
      implementation: [shared("ruler-shell"), "packages/ui/styles/ruler.css"],
      extension: "沿用智能批阅列表 GR-01 的正文纸面。顶尺沿纸框上方，左尺沿纸框左方，页头和导航在纸外。进入任务详情后，批阅摘要使用同一装配。" },
    { id: "table", label: "表格", sample: demo("table-specimen"),
      exports: ["Table", "TableCaption", "TableHeader", "TableHead", "TableBody", "TableRow", "TableCell", "TableFooter"],
      action: "逐题核对平均分、满分和待复核份数，或按题型汇总。", states: "按题统计、待复核题目及小计、按题型汇总。",
      recipes: coss("table"), implementation: [shared("coss/table")] },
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
      recipes: coss("skeleton", "button", "meter"), related: [{ label: "批阅队列进度", href: "./#loading-states" }],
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
    { id: "resizable-panels", label: "可调整分栏", sample: demo("wave-two-demos"), exports: ["ResizablePanelGroup", "ResizablePanel", "ResizableHandle", "NumberField", "ToggleGroup", "ToggleGroupItem", "Button"],
      action: "拖动或键盘调整分栏比例，折叠或选择预设", states: "精细步进、输入、复位、单选、自由比例无选中",
      options: [
        controlOptions("ToggleGroup", { variant: ["outline"], size: ["default"] }),
        controlOptions("Button", { variant: ["secondary"], size: ["default"] }),
      ],
      implementation: [shared("resizable-panels"), "packages/ui/SOURCE.md"], recipes: [...coss("number-field", "toggle-group"), ...shadcn("resizable", "Resizable")], drivers: [panels],
      extension: "可见把手采用 Base Resizable 的 withHandle 配方。OLE 保留触控热区、键盘步进、复位和自定义内容；预设用 COSS 单选组。" },
  ] },
];

export const fixtureExamples: GalleryExample[] = [
  { id: "list", label: "清单", sample: demo("layout-fixtures"), exports: ["FilterSummaryList", "FilterChipShell", "BasketTrigger", "Tabs", "TabsList", "Select", "Field", "Button"],
    action: "搜索试卷、加入试卷篮、清空筛选、翻页", states: "摘要、批量选择、空结果、重置回焦、窄屏菜单", implementation: [shared("layout/pilot-assets"), shared("layout/templates")],
    options: [controlOptions("TabsList", { variant: ["underline"], size: ["sm"] }, "Tabs")],
    recipes: coss("button", "menu", "tabs"), extension: "OLE 清单宿主和 DrawerChannel 试卷篮。" },
  { id: "split", label: "分屏审阅", sample: demo("layout-fixtures"), exports: ["LayoutSplit", "Field", "Input", "ToggleGroup", "ToggleGroupItem", "Button"],
    action: "选择核对对象、切换宽度预设、返回同一清单", states: "760／761／762 边界、并排／单栏、选中、单栏焦点", implementation: [shared("layout/templates")], recipes: coss("toggle-group", "field"),
    options: [
      controlOptions("Input", { variant: ["default"], size: ["sm"] }),
      controlOptions("ToggleGroup", { variant: ["outline"], size: ["sm"] }),
    ],
    extension: "LayoutSplit 根据正文宽度分配视图，样例保存对象选择。" },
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
  { id: "grading", label: "AI 批阅", sample: demo("layout-fixtures"), exports: ["LayoutSplit", "Badge", "Button", "Field", "FieldDescription", "FieldError", "Input", "Checkbox", "LeaveGuardProvider", "useLeaveGuard", "LeaveConfirmDialog"],
    action: "教师接管、改判，继续失败草稿、核对回执和撤回改判", states: "模型建议／规则校验／人工核验、离开守卫、校验、失败、回执焦点",
    recipes: coss("badge", "button", "field"), extension: "Gallery 以表单维护改判稿，模拟保存和回执。" },
  { id: "overlays", label: "浮层组合", sample: demo("layout-fixtures"), exports: ["WorkbenchDialog", "DrawerChannelHost", "LeaveConfirmDialog", "Popover", "Select", "ToastProvider", "Button"],
    action: "打开复核设置、在抽屉中切换、处理未保存的编辑", states: "SM／MD／LG、全屏、嵌套浮层、继续／放弃／保存、失败重试和回焦",
    options: [controlOptions("WorkbenchDialog", { size: ["sm", "md", "lg"] })],
    implementation: [shared("layout/overlays"), shared("layout/drawer-channel"), shared("coss/dialog"), shared("coss/alert-dialog")], recipes: coss("dialog", "alert-dialog", "drawer"),
    extension: "公开弹层槽位提供材质和焦点。OLE 管理安全区、全屏、抽屉层级和离开意图。" },
  { id: "states", label: "页面状态", sample: demo("layout-fixtures"), exports: ["LayoutList", "PageStatePanel", "Button", "Spinner"],
    action: "重试、重置筛选、重试失败项", states: "加载、失败、无权限、空、无结果、部分成功",
    implementation: [shared("layout/page-states")], recipes: coss("button", "spinner"), extension: "页面反馈与组件页使用同一 OLE 面板。" },
  ...legacyPackEExamples,
];

const agentExperienceVariants: readonly GalleryExample[] = [
  {
    id: "ai-message-scroller", label: "Agent 对话线程", sample: demo("agent-experience-demos"), standalone: true,
    exports: ["Button"], aiExports: ["AgentThread", "AgentMessage"],
    action: "翻看项目材料的对话记录。在场景预置载入后续消息，阅读位置保留，可主动回到最新消息。",
    states: "空会话、历史记录、接收后续消息、回到最新位置",
    recipes: [...shadcnAi("chat"), { label: "shadcn/ui Base · Message Scroller", href: "https://ui.shadcn.com/docs/components/base/message-scroller" }],
    implementation: [shared("ai/primitives/agent-thread"), shared("ai/message-scroller")],
  },
  {
    id: "ai-message", label: "Agent 消息", sample: demo("agent-experience-demos"), standalone: true,
    exports: ["Button"], aiExports: ["AgentMessage", "Trace", "EvidencePopover", "PromptComposer"],
    action: "展开规则校验轨迹和正文引用。用回复下方的图标复制、重新生成或编辑原消息。",
    states: "正文、证据、复制权限、重新生成、停止、保留下一稿",
    recipes: [...shadcnAi("message"), ...shadcnAi("inline-citation")],
    implementation: [shared("ai/primitives/agent-message"), shared("ai/agent-actions")],
  },
  {
    id: "ai-composer", label: "Agent 输入器", sample: demo("agent-execution-demos"), standalone: true,
    exports: ["Button"], aiExports: ["PromptComposer", "AgentMessage"],
    action: "在同一输入区中选择或移除附件、通过 @ 引用资料或通过 / 选择指令。发送后可追问或停止。",
    states: "可编辑草稿、本机附件、键盘建议、运行、追问、停止和回执",
    recipes: shadcnAi("prompt-input"),
    implementation: [shared("ai/primitives/prompt-composer"), demo("agent-gallery-composer")],
  },
  {
    id: "ai-trace", label: "执行轨迹", sample: demo("agent-execution-demos"), standalone: true,
    exports: ["Button", "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue"],
    aiExports: ["ExecutionTrace", "Trace", "SourcesBar", "EvidencePopover", "AgentMessage"],
    action: "展开运行状态行，在过程里查阅材料，在计划中查看完成计数，分别展开待办与已完成任务。",
    states: "思考、检索、分析、生成、待人工处理、完成、阶段未确认、历史完成、停止",
    recipes: [
      { label: "shadcn/ui Base · Trace", href: "https://ui.shadcn.com/docs/components/base/trace" },
      ...shadcnAi("plan"), ...shadcnAi("queue"), ...shadcnAi("sources"),
      ...["plan", "queue"].map((name) => ({
        label: `Base ${name} · 案例实现`,
        href: `https://github.com/shadcn-ui/ui/blob/${shadcnAiRevision}/apps/v4/examples/base/${name}-demo.tsx`,
      })),
    ],
    implementation: [shared("ai/primitives/execution-trace"), shared("ai/presentation")],
    related: [
      { label: "Agent 等待、输出与审批", href: "?view=specimen#agent-loading" },
      { label: "来源栏", href: "?view=specimen#ai-sources-bar" },
    ],
  },
  {
    id: "ai-tool", label: "工具调用", sample: demo("agent-execution-demos"), standalone: true,
    exports: ["Button", "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue"],
    aiExports: ["ToolCallCard", "CodeBlock", "Trace", "SourcesBar", "EvidencePopover"],
    action: "展开一次调用查看 JSON 参数、原文摘录及附件恢复规则对照。用预置进入待确认或错误状态即可继续操作。",
    states: "接收参数、运行、待确认、结果可用、错误",
    recipes: [
      ...shadcnAi("tool"), { label: "shadcn/ui Base · Code Block", href: "https://ui.shadcn.com/docs/components/base/code-block" },
      { label: "ChatCN · 界面结构参考", href: "https://chatcn.dev/docs/guides/coding-agent#5-render-tool-parts-yourself" },
    ],
    implementation: [shared("ai/primitives/tool-call-card"), shared("ai/presentation")],
  },
  {
    id: "ai-confirmation", label: "审批关卡", sample: demo("agent-approval-demos"), standalone: true,
    exports: ["Button", "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue"],
    aiExports: ["AgentMessage", "ApprovalGate"], action: "核对项目清单变更，追加、附理由退回或确认替换",
    states: "待决、提交中、已批准、已退回、提交失败、回执待核、权限撤回",
    implementation: [shared("ai/primitives/approval-gate")],
  },
  {
    id: "ai-inline-citation", label: "证据浮层", sample: demo("agent-evidence-demo"), standalone: true,
    exports: ["Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue"],
    aiExports: ["AgentMessage", "EvidencePopover"], action: "从回复正文打开项目材料原文摘录，关闭后返回引用",
    states: "悬停预览、显式打开、Esc 回焦、读取权限撤回",
    implementation: [shared("ai/primitives/evidence-popover")],
  },
  {
    id: "split-review-pane", label: "Agent 工作面", sample: demo("agent-stage-demos"), standalone: true,
    exports: ["Button", "Tabs", "TabsList", "TabsTab", "TabsPanel"],
    aiExports: ["AgentMessage", "AgentStageLayout", "SourcesBar", "EvidencePopover", "StageArtifactShell", "PromptComposer"],
    action: "从正文页码、分组来源或清单打开右侧工作面，调整分栏后仍可继续编辑并发送草稿。关闭时回到打开动作。",
    states: "单列和分栏、页级原文、分栏宽度、实际发送、关闭回焦、版本切换与导出",
    implementation: [shared("ai/primitives/agent-stage-layout"), shared("layout/split-review-pane")],
    related: [{ label: "制品工作面", href: "?view=specimen#ai-stage-artifact-shell" }],
  },
];

export function agentExperienceVariantFor(id: string) {
  return agentExperienceVariants.find((example) => example.id === id);
}

export const agentExperienceExamples: readonly GalleryExample[] = [{
  id: "ai-prompt-suggestions", label: "提问建议", sample: demo("agent-experience-demos"),
  standalone: true, exports: ["Button"], aiExports: ["PromptSuggestions", "PromptComposer"],
  action: "用键盘或鼠标把建议填入输入区，修改草稿或附件后手动发送。",
  states: "三条建议、可编辑草稿、附件可添可删、已发送消息",
  recipes: shadcnAi("prompt-input"), implementation: [shared("ai/primitives/prompt-suggestions"), demo("agent-gallery-composer")],
  related: [{ label: "Agent 对话线程", href: "?view=specimen&demo=agent#ai-message-scroller" }],
}, {
  id: "ai-confidence-badge", label: "信心标", sample: demo("agent-approval-demos"), standalone: true,
  exports: [], aiExports: ["AgentMessage", "ConfidenceBadge"],
  action: "阅读项目材料核对要点，用鼠标或键盘查看信心标的解释",
  states: "事实、假设、警告",
  recipes: coss("badge", "tooltip"), implementation: [shared("ai/primitives/confidence-badge")],
  related: [{ label: "证据浮层", href: "?view=specimen&demo=agent#ai-inline-citation" }],
}, {
  id: "ai-sources-bar", label: "来源栏", sample: demo("agent-stage-demos"), standalone: true,
  exports: [], aiExports: ["AgentMessage", "SourcesBar", "EvidencePopover"],
  action: "从正文页码核对对应原文，也可从底部按项目范围或交互风险查找来源。",
  states: "第 3–4 页原文、两组来源、悬停或键盘打开、Esc 回焦",
  implementation: [shared("ai/primitives/sources-bar")],
  related: [{ label: "Agent 工作面", href: "?view=specimen&demo=agent#split-review-pane" }],
}, {
  id: "ai-stage-artifact-shell", label: "制品工作面", sample: demo("agent-stage-demos"), standalone: true,
  exports: ["Tabs", "TabsList", "TabsTab", "TabsPanel"], aiExports: ["StageArtifactShell"],
  action: "切换项目核对清单的版本，核对同步状态并导出当前版本文本",
  states: "V1 草稿待同步、V2 已确认且同步、当前版本静态文本导出",
  implementation: [shared("ai/primitives/stage-artifact-shell"), "apps/gallery/src/agent-stage-data.ts"],
  related: [{ label: "Agent 工作面", href: "?view=specimen&demo=agent#split-review-pane" }],
}];

export const galleryGroups: GalleryGroup[] = [
  ...teacherActionGroups.map((group) => ({ ...group, fixture: true, collection: "教师动作" })),
  ...componentGroups,
  { label: "Agent 组件", examples: [...packEComponentExamples, ...agentExperienceExamples, {
    id: "tag-mentions", label: "协作教师提及", sample: demo("tag-mentions-specimen"),
    exports: ["Avatar", "AvatarImage", "AvatarFallback", "Badge", "Button", "Kbd"], aiExports: ["Composer"],
    action: "在备课便笺里连续提及协作教师，也可移除一位教师，继续编辑后提交本地演示回执。",
    states: "连续提及、多人草稿与无匹配；Shift 加回车或点击可连续选择，普通确认返回正文。",
    recipes: [{ label: "COSS Tag Particles", href: "https://coss.com/ui/particles?tags=tag" },
      { label: "COSS · 连续提及", href: "https://coss.com/ui/r/p-composer-13.json" }],
    implementation: [shared("ai/composer"), shared("ai/coss/composer")] }] },
  { label: "工作台场景", examples: fixtureExamples, fixture: true },
];

export function exampleHref(example: Pick<GalleryExample, "id" | "standalone" | "optionLinks">, fixture?: boolean, query?: string) {
  if (example.id === "controls" && query && isBookmarkSearch(query)) return "?view=specimen&state=bookmark-state#controls";
  if (query && example.optionLinks) {
    const options = requestedControlOptions(searchTerms(query));
    for (const [component, href] of Object.entries(example.optionLinks)) {
      if (options.has(searchText(component))) return href;
    }
  }
  return fixture ? `?fixture=${example.id}` : example.standalone ? `?component=${example.id}` : `./#${example.id}`;
}
export const catalogSourcePaths = [...new Set([
  ...galleryGroups.flatMap(({ examples }) => examples),
  ...agentExperienceVariants,
].flatMap(({ sample, implementation = [] }) => [sample, ...implementation]))].sort();

const searchText = (value: string) => value.normalize("NFKC").toLowerCase();
const searchTerms = (query: string) => searchText(query).trim().split(/\s+/).filter(Boolean);

const searchIndex = galleryGroups.map((group) => ({
  group,
  entries: group.examples.map((example) => {
    const { id, label, exports, action, states, extension, aiExports = [], options = [], recipes = [], drivers = [], history = [], hosts = [] } = example;
    const apiNames = [...exports, ...aiExports, ...(example.subjectExports ?? [])].map(searchText);
    const controls = options.map(({ component, family, values }) => ({
      names: (family ? [component, family] : [component]).map(searchText),
      values: values.map(searchText),
    }));
    const presetAliases = id === "controls" ? bookmarkSearchAliases : [];
    const featured = featuredSpecimen(id);
    const text = searchText([group.collection, group.label, id, label, directoryShortLabels[id], ...apiNames, ...presetAliases, example.practice?.label, action, states, extension,
      featured?.title, featured?.api,
      ...controls.flatMap(({ values }) => values),
      ...[...recipes, ...drivers, ...history, ...hosts].map(({ label }) => label)].join(" "));
    return { example, apiNames, text, controls };
  }),
}));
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

export function findGalleryExamples(query: string) {
  const terms = searchTerms(query);
  const options = [...requestedControlOptions(terms)];
  const requiredApis = options.length ? terms.filter((term) => knownApis.has(term)) : [];
  return searchIndex.map(({ group, entries }) => ({
    ...group,
    examples: entries.filter(({ apiNames, text, controls }) =>
      terms.every((term) => text.includes(term)) &&
      requiredApis.every((api) => apiNames.includes(api)) &&
      options.every(([api, values]) => controls.some((control) => control.names.includes(api) &&
        values.every((value) => control.values.includes(value)))))
      .map(({ example }) => example),
  })).filter(({ examples }) => examples.length > 0);
}
