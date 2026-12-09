import type { GalleryExample } from "./gallery-catalog.ts";
import { controlOptions } from "./gallery-control-options.ts";

const hostRevision = "0a2335add97a38883596ec85a4327e0332347328";
const hostBase = `https://gitlab.wj985.cc/ole/ole-workbench/-/blob/${hostRevision}/src/features/teacher`;
const candidate = "agent-workspace-candidate";
const workSurface = `${candidate}/work-surface`;
const agent = "agent-workspace-page";

const host = (label: string, path: string) => ({
  label: `${label} · 包 E 工作台候选快照 ${hostRevision.slice(0, 8)}`,
  href: `${hostBase}/${path}`,
});

export const releaseReferences = [
  {
    label: "正式制品 @ole/ui@0.6.1 · 组件版本清单",
    href: "https://gitlab.wj985.cc/ole/ole-ui-system/-/blob/71718c2f164953b4fde8e8b4a3f495cf5d28bf7d/packages/ui/package.json#L3",
  },
  {
    label: "教师工作台正式锁 @ole/ui@0.6.1 · 主干快照 941471ea",
    href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/941471eab7a5319656c653f553bfdceee4a33397/package-lock.json#L2148",
  },
  {
    label: "教师业务准入与标杆签收规则",
    href: "https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/7597be8ba1a5efc3d2c87ca565278a7b370f608a/docs/governance/OLE_前端底座、设计语言与_Agent_协同作业手册_v2.2.md#L142",
  },
];
const related = (label: string, href: string) => ({ label, href });
const demo = (name: string) => `apps/gallery/src/${name}.tsx`;
const shared = (name: string) => `packages/ui/src/${name}.tsx`;
const aiSource = [shared("ai/presentation"), "packages/ui/PACK-E-UI.md", "packages/ui/PACK-E-SOURCES.json"];
const composerSource = [shared("ai/composer"), shared("ai/coss/composer"), ...aiSource.slice(1)];
const splitSource = [shared("layout/split-review-pane"), shared("resizable-panels"), ...aiSource.slice(1)];
const coss = (name: string, label = name) => ({ label: `COSS ${label}`, href: `https://coss.com/ui/docs/components/${name}` });
const aiRecipe = (name: string, label: string) => ({ label: `shadcn/ui Base ${label}`, href: `https://ui.shadcn.com/docs/ai-elements/base/${name}` });
const cossComposer = { label: "COSS Composer · 106c20b6 · MIT", href: "https://github.com/cosscom/ui/tree/106c20b698cad8f7a3f549fd55747a641c8cfd40/apps/ui/registry/default" };
const aiSourcePin = { label: "shadcn/ui Base 固定来源 · 0e5b2e62 · MIT", href: "https://github.com/shadcn-ui/ui/tree/0e5b2e621a9ee4cf6a604bbe6c5c0d5b70561eb4/apps/v4/registry/bases/base/ui" };
const message = aiRecipe("message", "Message");
const trace = aiRecipe("trace", "Trace");
const tool = aiRecipe("tool", "Tool");
const confirmation = aiRecipe("confirmation", "Confirmation");
const citation = aiRecipe("inline-citation", "Inline Citation");
const scroller = aiRecipe("message-scroller", "Message Scroller");
const panels = { label: "上游项目 · react-resizable-panels（组件包依赖 4.24.2）", href: "https://github.com/bvaughn/react-resizable-panels" };
const query = { label: "上游文档 · TanStack Query（候选宿主数据与命令适配）", href: "https://tanstack.com/query/latest" };
const entry = host("教师入口", `${candidate}/AgentWorkspaceCandidateEntry.tsx`);
const draft = host("草稿与附件适配", `${candidate}/candidate-draft.ts#L25`);
const response = host("工作台流式正文", `${agent}/AgentStreamMarkdown.tsx#L109`);
const generation = host("工作台生成阶段及控制", `${candidate}/CandidateGenerationControls.tsx#L14`);
const original = host("工作台原消息附件绑定", `${workSurface}/OriginalAttachmentWorkSurface.tsx#L67`);
const basket = host("工作台共享题篮入口", `${workSurface}/WorkSurfaceBasket.tsx#L19`);
const paper = host("工作台固定版与编排", `${workSurface}/PaperWorkSurface.tsx#L41`);
const layout = host("工作台分栏、活动对象和返回", `${workSurface}/use-agent-work-surface.ts#L22`);

const interactive = (id: string) => `?fixture=${id}`;
const inputDemo = related("教学输入与草稿恢复", "?view=specimen#ai-teaching-input");
const toolDemo = related("工具操作样例", "?view=specimen#ai-tool");
const documentDemo = related("材料与工作面", "?view=specimen#ai-stage-artifact-shell");

const selectExports = ["Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue"];
const draftExports = ["Button", "Field", "FieldLabel", "PortalScope", ...selectExports];
const approvalExports = ["Button", "PortalScope", ...selectExports];
const reviewExports = ["Button", "Field", "FieldLabel", "Input", "LeaveConfirmDialog", "LeaveGuardProvider", "PortalScope", "SplitReviewPane", "ToggleGroup", "ToggleGroupItem", "useLeaveGuard"];
const simulated = "Gallery 从组件工作树构建，使用合成数据和端口。工作台候选快照用于参考接线。教师工作台业务准入以目标宿主验收和标杆签收为准。";

type PackEExample = GalleryExample & {
  fidelity: string;
  hosts: NonNullable<GalleryExample["hosts"]>;
  related: NonNullable<GalleryExample["related"]>;
};


const conversationExamples = [
  {
    id: "ai-teaching-input", label: "教学输入、澄清与附件草稿恢复", sample: demo("b-stage-teaching"), exports: [...draftExports, "ToggleGroup", "ToggleGroupItem"],
    aiExports: ["Composer", "AgentComposer", "TeachingComposer", "ResearchComposer", "AdminComposer", "Message", "AiStateChip", "clearAcceptedComposerDraft"],
    action: "编辑教学草稿、重试失败附件、仅发送正文，按原提交回执清稿",
    states: "草稿、附件失败、生成中、已发送；可切换领域预设、筛选 / 指令、插入固定版本引用并保留下一稿",
    options: [
      controlOptions("ToggleGroup", { variant: ["default"], size: ["sm"] }),
      controlOptions("Composer", { submitVariant: ["ai", "default"] }),
      controlOptions("AiStateChip", { tone: ["ai", "neutral"] }),
      controlOptions("Button", { variant: ["outline", "ghost"], size: ["sm"] }),
    ],
    implementation: [...composerSource, shared("particles/file-upload"), shared("coss/scroll-area")],
    recipes: [cossComposer, coss("input#file", "File Input"), coss("scroll-area")], hosts: [draft, entry], drivers: [query],
    fidelity: simulated, related: [inputDemo, related("文件选择", "./#file-upload")],
    extension: "生成期间可起草下一条。点击「编辑原消息」后可返回已另存的下一稿；迟到回执按原提交身份核对。原样例可继续原问题或另起话题、更新澄清问题、核对投递目标、刷新恢复草稿、未送达续发及只补登记，覆盖会话、工作版本与问题修订、原问题与新话题草稿、纯文、附件、@、斜杠命令 /、中文 IME、上传失败和撤权待核对。",
  },
] satisfies PackEExample[];

const workSurfaceExamples = [
  {
    id: "ai-question-basket", label: "题目引用、逐题选择与全局题篮", sample: demo("pack-e-paper"), exports: ["Button", "Badge", "Card", "Checkbox", "Empty", "DrawerChannelHost", "DrawerChannelProvider", "PortalScope", "SplitReviewPane", "useBasketDrawer", "useDrawerChannel", ...selectExports],
    aiExports: ["InlineCitation", "AiStateChip"], action: "从题卡加入题篮、核对题数和分值，打开完整题目、加入两题只选一题、查看详情、移出，选择班级并把已选题送进编排",
    history: [{ label: "加入状态交互参考 · Opensource UI", href: "https://opensourceui.in/components/add-to-cart-button" }],
    states: "空篮、全选、部分选择、题版失效、总分与按题数统计的难度分布、详情返回保留选集并回焦",
    implementation: ["apps/gallery/src/pack-e-paper-statistics.ts", shared("layout/drawer-channel"), shared("layout/pilot-assets"), ...aiSource],
    recipes: [citation, coss("checkbox"), coss("select")], hosts: [basket, host("工作台篮体与难度图例", "papers/PapersBasketBody.tsx#L24")],
    fidelity: simulated, extension: "两张题卡与篮窗共享一份题篮。同一题只能加入一次，移出后恢复加入按钮；编排仅包含勾选的有效题目。",
    related: [documentDemo, related("材料与工作面", "?view=specimen#ai-stage-artifact-shell")],
  },
] satisfies PackEExample[];

export const teacherActionGroups = [
  { label: "会话与输入", examples: conversationExamples },
  { label: "题目与工作面", examples: workSurfaceExamples },
];

export const teacherActionExamples = teacherActionGroups.flatMap<PackEExample>(({ examples }) => examples);

export const packEComponentExamples = [
  {
    id: "ai-composer", label: "Composer", sample: demo("pack-e-teaching-input"), exports: ["Button", "PortalScope", ...selectExports], aiExports: ["AgentComposer", "Composer", "AiStateChip", "AiTaskStateChip", "clearAcceptedComposerDraft"],
    action: "录入消息、键盘选择引用和命令、比较模型发送与普通登记", states: "草稿、附件失败、生成中、已发送",
    options: [
      controlOptions("Composer", { submitVariant: ["ai", "default"] }),
      controlOptions("AiStateChip", { tone: ["ai", "neutral"] }),
      controlOptions("Button", { variant: ["outline", "ghost"], size: ["sm"] }),
    ],
    implementation: composerSource, recipes: [cossComposer, coss("scroll-area")], hosts: [draft, entry], drivers: [query],
    extension: "宿主可用 captureComposerSubmission 固定草稿身份并由 clearAcceptedComposerDraft 按回执匹配清稿。样例提交直接消费公开 Composer 的意图。",
    related: [inputDemo, related("教学输入与长文件", interactive("ai-teaching-input")), related("文件选择", "./#file-upload")],
  },
  {
    id: "ai-message-scroller", label: "MessageScroller", sample: demo("pack-e-component-demos"), exports: ["Button", ...selectExports], aiExports: ["MessageScroller", "MessageScrollerWithSlots", "MessageScrollerEndButton", "AgentThread", "AgentMessage", "PromptSuggestions", "AiTaskStateChip", "Message"],
    action: "在 Teacher Agent 长对话中上翻、载入历史、接收新消息并返回最新消息", states: "长对话滚动、流式跟底、空线程与提问建议",
    options: [controlOptions("Button", { variant: ["outline", "ghost"], size: ["sm"] })],
    implementation: [shared("ai/message-scroller"), ...aiSource.slice(1)], recipes: [scroller, aiSourcePin],
    hosts: [host("OLE 原视口首行锚定", "agent-workspace-page/TeacherHistoryWindow.tsx"), entry],
    related: [inputDemo, related("消息样例", "?view=specimen#ai-message"), related("教学输入与附件", "?view=specimen#ai-teaching-input")],
  },
  {
    id: "ai-message", label: "Message", sample: demo("pack-e-component-demos"), exports: ["Avatar", "AvatarFallback", "Button", "PortalScope", "Textarea", "Tooltip", ...selectExports], aiExports: ["Message", "MessageFrame", "AgentMessage", "MessageActions", "ConfidenceBadge", "PromptSuggestions", "InlineCitation", "LocalAttachmentPreview", "AiTaskStateChip"],
    action: "阅读带附件、引用和可信度标记的对话，复制、重新生成或编辑原消息", states: "完整对话回合、生成中态、操作与权限态、经典与精简对照",
    options: [controlOptions("Message", { align: ["start", "end"], variant: ["default", "conversation"] })],
    implementation: aiSource, recipes: [message, aiSourcePin], hosts: [response, entry],
    related: [related("消息样例", "?view=specimen#ai-message"), documentDemo],
  },
  {
    id: "ai-trace", label: "Trace", sample: demo("pack-e-component-demos"), exports: ["Button", "Tabs", "TabsList", "TabsTab", "TabsPanel", ...selectExports], aiExports: ["Trace", "Reasoning", "ExecutionTrace", "AgentMessage", "AiStateChip"],
    action: "展开思考轨迹、核对执行计划或停止分析", states: "思考中、已完成折叠、已中断、思考与执行计划对照",
    options: [
      controlOptions("Trace", { variant: ["subtle", "card"] }),
      controlOptions("Button", { variant: ["outline"], size: ["sm"] }),
      controlOptions("Button", { variant: ["ghost"], size: ["xs"] }),
      controlOptions("AiStateChip", { tone: ["info"] }),
    ],
    implementation: aiSource, recipes: [trace, coss("collapsible"), aiSourcePin], hosts: [generation], related: [toolDemo],
  },
  {
    id: "ai-tool", label: "Tool", sample: demo("pack-e-component-demos"), exports: ["Button", ...selectExports], aiExports: ["Tool", "ToolCallCard", "Trace", "AgentMessage", "AiStateChip"],
    action: "核对工具输入与流式输出，读取失败后重试", states: "运行中、已完成、失败与重试、多步工具链",
    options: [controlOptions("Tool", { variant: ["subtle", "card"] })],
    implementation: aiSource, recipes: [tool, coss("badge")], hosts: [entry, generation], related: [toolDemo],
  },
  {
    id: "ai-confirmation", label: "Confirmation", sample: demo("pack-e-approval"), exports: [...approvalExports, "AlertDialog", "AlertDialogPopup", "Textarea"], aiExports: ["Confirmation", "ApprovalGate", "AgentMessage"],
    action: "核对变更后批准、退回或替换，并核对回执或撤回决定", states: "待审批、已批准与撤回、失败与回执核对、权限已撤回",
    options: [controlOptions("Confirmation", { state: ["pending", "submitting", "approved", "denied", "failed", "unavailable"] })],
    implementation: aiSource, recipes: [confirmation, coss("button")], hosts: [entry, paper], related: [toolDemo],
  },
  {
    id: "ai-inline-citation", label: "InlineCitation", sample: demo("pack-e-component-demos"), exports: ["Button", "PortalScope", ...selectExports], aiExports: ["InlineCitation"],
    action: "直接打开、先预览再打开、仅预览、关闭回到原触发器", states: "outline/xs、Portal 未就绪、禁用、无授权、预览无打开端口",
    options: [controlOptions("Button", { variant: ["outline"], size: ["xs", "sm"] })],
    implementation: aiSource, recipes: [citation, coss("popover"), coss("button")], hosts: [layout, original], related: [documentDemo],
  },
  {
    id: "split-review-pane", label: "SplitReviewPane", sample: demo("pack-e-component-demos"), exports: ["SplitReviewPane", "ResizablePanelGroup", "ResizablePanel", "ResizableHandle", "Button", "ToggleGroup", "ToggleGroupItem"],
    action: "比较主区、并排、右侧单页，拖动或键盘调整比例并试验上下限", states: "primary、split、secondary、比例偏好、单面 inert、1 px 视觉线与 24／44 px 命中区域",
    options: [
      controlOptions("SplitReviewPane", { mode: ["primary", "split", "secondary"] }),
      controlOptions("ToggleGroup", { variant: ["default"], size: ["sm"] }),
      controlOptions("Button", { variant: ["outline"], size: ["sm", "xs"] }),
    ],
    implementation: splitSource, recipes: [coss("toggle-group")], hosts: [layout], drivers: [panels],
    related: [related("可调整分栏", "./#resizable-panels"), related("材料与工作面", "?view=specimen#ai-stage-artifact-shell")],
  },
].map((item) => ({ ...item, fidelity: simulated, standalone: true })) satisfies PackEExample[];
