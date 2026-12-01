import type { GalleryExample } from "./gallery-catalog.ts";

const hostBase = "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/0a2335add97a38883596ec85a4327e0332347328/src/features/teacher";
const candidate = "agent-workspace-candidate";
const workSurface = `${candidate}/work-surface`;
const agent = "agent-workspace-page";

const host = (label: string, path: string) => ({ label, href: `${hostBase}/${path}` });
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
const code = aiRecipe("code-block", "Code Block");
const scroller = aiRecipe("message-scroller", "Message Scroller");
const panels = { label: "react-resizable-panels 4.24.2", href: "https://github.com/bvaughn/react-resizable-panels" };
const query = { label: "宿主 TanStack Query 5.108.4 · 数据与命令", href: "https://tanstack.com/query/latest" };
const stream = [
  { label: "宿主 Streamdown 2.8.1 · Markdown", href: "https://github.com/vercel/streamdown" },
  { label: "宿主 @streamdown/code 2.0.1 · 按需解析", href: "https://github.com/vercel/streamdown/tree/main/packages/code" },
  { label: "宿主 Shiki 4.6.0 · 受限 Worker 高亮", href: "https://shiki.style/" },
];
const previewDrivers = [
  { label: "宿主 PDF.js 4.10.38", href: "https://github.com/mozilla/pdf.js/releases/tag/v4.10.38" },
  { label: "宿主 docx-preview 0.4.1", href: "https://github.com/VolodymyrBaydalka/docxjs" },
];
const directoryHost = host("既有 ConversationDirectory", "agent-home/ConversationDirectory.tsx#L37");
const entry = host("候选教师入口", `${candidate}/AgentWorkspaceCandidateEntry.tsx`);
const draft = host("候选草稿与附件适配", `${candidate}/candidate-draft.ts#L25`);
const response = host("工作台流式正文", `${agent}/AgentStreamMarkdown.tsx#L109`);
const output = host("工作台代码高亮与导出许可", `${agent}/AgentCodeOutput.tsx#L83`);
const generation = host("工作台生成阶段及控制", `${candidate}/CandidateGenerationControls.tsx#L14`);
const original = host("工作台原消息附件绑定", `${workSurface}/OriginalAttachmentWorkSurface.tsx#L67`);
const basket = host("工作台共享题篮入口", `${workSurface}/WorkSurfaceBasket.tsx#L19`);
const paper = host("工作台固定版与编排", `${workSurface}/PaperWorkSurface.tsx#L41`);
const layout = host("工作台分栏、活动对象和返回", `${workSurface}/use-agent-work-surface.ts#L22`);

const interactive = (id: string) => `?fixture=${id}`;
const inputDemo = related("输入与恢复 · 授权、IME 与剪贴板诊断", interactive("ai-input-recovery"));
const toolDemo = related("工具与审批", interactive("ai-tool-approval"));
const documentDemo = related("文档与题篮", interactive("ai-document-basket"));

const selectExports = ["Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue"];
const draftExports = ["Button", "Field", "FieldLabel", "PortalScope", ...selectExports];
const approvalExports = ["Button", "PortalScope", ...selectExports];
const reviewExports = ["Button", "Field", "FieldLabel", "Input", "LeaveConfirmDialog", "LeaveGuardProvider", "PortalScope", "SplitReviewPane", "ToggleGroup", "ToggleGroupItem", "useLeaveGuard"];
const surfaceExports = [...reviewExports, "BasketTrigger", "DrawerChannelHost", "DrawerChannelProvider", "useBasketDrawer"];
const simulated = "Gallery 合成端口 · UI 0.6.0 候选。教师工作台的正式锁仍为 0.5.4。";
const componentCandidate = "UI 0.6.0 候选公有 API · 展示使用合成数据。";

type PackEExample = GalleryExample & {
  fidelity: string;
  hosts: NonNullable<GalleryExample["hosts"]>;
  related: NonNullable<GalleryExample["related"]>;
};

const longConversation = related("长对话滚动与返回最新消息", "?component=ai-message-scroller");

const originalAttachmentExample = {
  id: "ai-original-attachment", label: "原消息附件链接与受控预览", sample: demo("pack-e-attachments"), exports: ["Button", "PageStatePanel", "PortalScope", "SplitReviewPane", "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue"],
  aiExports: ["Attachment", "Message", "AiStateChip"], action: "从两条教师原消息打开同名附件，核对版本、翻页缩放、重试和撤销读取，关闭后回到该附件",
  states: "PDF、中文 TXT、DOCX、图片、视频、旧 DOC、逐项读取与导出、延时加载、失败、空列表、单项撤权、纸面固定浅色",
  implementation: [shared("ai/attachment"), ...splitSource, "apps/gallery/PACK-E.md"], recipes: [coss("button"), aiSourcePin], drivers: previewDrivers,
  hosts: [original, { label: "工作台 Attachment 文件与版本查看意图", href: "https://gitlab.wj985.cc/ole/ole-workbench/-/blob/fce37fae19b90f567e509f237fd381a3253e4227/src/components/prism-next/attachment.tsx#L17" }, host("工作台按格式预览", `${agent}/AttachmentDocumentView.tsx#L15`)],
  fidelity: simulated, extension: "PDF 和 DOCX 使用预先构造的纸面投影，文件引擎留在工作台。图片、视频和文本使用本地合成内容。",
  related: [longConversation, related("文件选择", "./#file-upload"), related("纸面标尺", "?fixture=focus"), documentDemo],
} satisfies PackEExample;

export const legacyPackEExamples = [
  {
    id: "ai-input-recovery", label: "输入与恢复", sample: demo("pack-e-fixtures"), exports: draftExports,
    aiExports: ["Composer", "MessageScroller", "Message", "clearAcceptedComposerDraft"],
    action: "输入文字和固定版引用、切换会话、恢复草稿、核对异步回执",
    states: "@ 与 / 建议、中文输入法、提交失败、迟到回执、查看撤权、引用导出权限",
    implementation: [...composerSource, shared("ai/message-scroller"), shared("ai/presentation")],
    recipes: [cossComposer, coss("scroll-area"), scroller, aiSourcePin], drivers: [query], hosts: [entry, draft],
    fidelity: simulated, related: [related("教学输入与草稿恢复", interactive("ai-teaching-input"))],
    extension: "Gallery 注入 onCommand，只显示选中命令。剪贴板和 IME 按钮是公共编辑器诊断，业务授权、传输和幂等由工作台持有。",
  },
  {
    id: "ai-tool-approval", label: "工具与审批", sample: demo("pack-e-approval"), exports: approvalExports,
    aiExports: ["Message", "Trace", "Tool", "Confirmation", "CodeBlock", "AiStateChip"],
    action: "查看处理过程与工具结果，批准或拒绝，查回原回执或重试失败的决定",
    states: "折叠过程、待确认、提交中、批准、拒绝、回执丢失、提交失败、无权、空摘要",
    implementation: [...aiSource, demo("pack-e-answer")], recipes: [trace, tool, confirmation, code, aiSourcePin, coss("collapsible"), coss("badge")],
    hosts: [entry, generation, output], drivers: stream, fidelity: simulated,
    related: [related("生成进度与审批", interactive("ai-generation-approval"))],
    extension: "工具与审批共用一个决定状态。Gallery 的 onCopy 处理合成示例文本，工作台当前受限正文须核对真实导出端口。",
  },
  {
    id: "ai-document-basket", label: "文档与题篮", sample: demo("pack-e-work-surface"), exports: surfaceExports,
    aiExports: ["Message", "InlineCitation"],
    action: "打开固定版引用，审阅文档，加入题篮并返回原消息",
    states: "宽度迟滞、单栏与并排、引用预览、审阅焦点、题篮抽屉和回焦",
    implementation: [...splitSource, shared("ai/presentation"), shared("layout/drawer-channel"), shared("layout/pilot-assets")],
    recipes: [citation, coss("popover"), coss("toggle-group")], drivers: [panels], hosts: [layout, basket],
    fidelity: simulated, related: [related("工作面三层返回", interactive("ai-work-surface")), related("逐题选择与全局题篮", interactive("ai-question-basket"))],
    extension: "样例只向一个共享 DrawerChannel 投递题篮。教师试题篮状态由工作台宿主持有。",
  },
] satisfies PackEExample[];

const conversationExamples = [
  {
    id: "ai-conversation-directory", label: "会话目录、错误重试与窄屏导航", sample: demo("pack-e-conversation"), exports: ["Button", "DrawerChannelHost", "DrawerChannelProvider", "PageStatePanel", "PortalScope", "useDrawerChannel", ...selectExports],
    aiExports: ["AiStateChip", "Message"], action: "打开会话目录、新建或切换会话、读取已归档会话、重试首次加载",
    states: "正在加载、空目录、首次失败、重试成功、无权、当前会话、已归档只读、按 Escape 回焦",
    implementation: [shared("layout/page-states"), shared("layout/drawer-channel")],
    recipes: [coss("button"), coss("drawer")], hosts: [directoryHost, entry], drivers: [query], fidelity: simulated,
    related: [related("导航按钮", "./#navigation-buttons"), related("页面状态", "?fixture=states"), related("浮层组合", "?fixture=overlays")],
  },
  {
    id: "ai-teaching-input", label: "教学输入、澄清与附件草稿恢复", sample: demo("pack-e-teaching-input"), exports: draftExports,
    aiExports: ["Composer", "Message", "AiStateChip", "clearAcceptedComposerDraft"],
    action: "写消息、添加附件或引用、继续原问题或另起话题、刷新恢复草稿、未送达续发、只补登记",
    states: "纯文、纯附件、@、斜杠命令 /、中文 IME、长名称、上传失败、撤权待核对、可调用模型与资源登记",
    implementation: [...composerSource, shared("particles/file-upload"), shared("coss/scroll-area")],
    recipes: [cossComposer, coss("input#file", "File Input"), coss("scroll-area")], hosts: [draft, entry], drivers: [query],
    fidelity: simulated, related: [inputDemo, related("文件选择", "./#file-upload")],
    extension: "onCommand、资源核对、请求回执由 Gallery 注入。保存在本标签页的只有合成草稿和附件引用。",
  },
  {
    id: "ai-streamed-answer", label: "长回答、Markdown 与代码", sample: demo("pack-e-answer"), exports: ["Button", "PortalScope"],
    aiExports: ["Message", "MessageScroller", "CodeBlock", "AiStateChip"], action: "接收长回答、展开围栏内容、按需语法高亮、停止后读取、撤权清空",
    states: "首段、未闭合围栏、已闭合、失败、读取撤销、有导出端口和仅可读、长行局部滚动",
    implementation: [...aiSource, shared("ai/message-scroller")], recipes: [message, scroller, code, aiSourcePin],
    hosts: [response, output], drivers: stream, fidelity: simulated,
    extension: "Markdown 段落、围栏事件和高亮节点来自合成端口。当前候选工作台消息为受限正文。",
    practice: longConversation, related: [inputDemo, toolDemo],
  },
] satisfies PackEExample[];

const messageExamples = [
  {
    id: "ai-external-link", label: "消息内站外链接确认", sample: demo("pack-e-conversation"), exports: ["Button", "Field", "FieldLabel", "Input", "Dialog", "DialogClose", "DialogDescription", "DialogFooter", "DialogHeader", "DialogPopup", "DialogTitle", "DialogTrigger", "LeaveGuardProvider", "PortalScope", "useLeaveGuard"],
    aiExports: ["Message"], action: "查看站外链接地址，确认打开、取消或按 Escape，权限改变后取消旧意图",
    states: "默认取消获焦、回焦原消息链接、保留草稿、撤销权限、不执行失效意图",
    recipes: [coss("button"), coss("dialog")], hosts: [host("工作台站外链接确认与权限检查", `${agent}/AgentExternalLink.tsx#L15`)],
    fidelity: simulated, extension: "打开端口只记录本次目标和次数，保留原对话与草稿。工作台提供独立浏览上下文。",
    related: [related("嵌套浮层", "./#scoped-overlays")],
  },
  {
    id: "ai-generation-approval", label: "生成进度、停止与审批结果", sample: demo("pack-e-approval"), exports: approvalExports,
    aiExports: ["Message", "Trace", "Tool", "Confirmation", "CodeBlock", "AiStateChip"], action: "本机停收、停止服务端生成、暂停观察、查看进度、批准或拒绝、查询原回执",
    states: "正在生成、等待回查、观察暂停、待确认、批准、拒绝、空摘要、失败重试和无权",
    implementation: [...aiSource, demo("pack-e-answer")], recipes: [trace, tool, confirmation, code, aiSourcePin], hosts: [generation, entry], drivers: stream,
    related: [toolDemo], fidelity: simulated,
    extension: "生成控制、审批计数和原回执读取使用可重复的合成端口。",
  },
  originalAttachmentExample,
] satisfies PackEExample[];

const workSurfaceExamples = [
  {
    id: "ai-question-basket", label: "题目引用、逐题选择与全局题篮", sample: demo("pack-e-paper"), exports: ["BasketTrigger", "Button", "Checkbox", "DrawerChannelHost", "DrawerChannelProvider", "PortalScope", "SplitReviewPane", "useBasketDrawer", "useDrawerChannel", ...selectExports],
    aiExports: ["Message", "InlineCitation", "AiStateChip"], action: "打开完整题目、加入两题只选一题、查看详情、移出，选择班级并把已选题送进编排",
    states: "空篮、全选、部分选择、题版失效、分值和分类统计一致、详情返回保留选集并回焦",
    implementation: [shared("layout/drawer-channel"), shared("layout/pilot-assets"), ...aiSource],
    recipes: [citation, coss("checkbox"), coss("select")], hosts: [basket, host("工作台篮体与难度图例", "papers/PapersBasketBody.tsx#L24")],
    fidelity: simulated, extension: "样例两个原消息和篮体共享一个合成题篮端口。正式工作台由现有 WorkspaceBasketSheet 和唯一全局题篮负责。",
    related: [documentDemo, related("固定版与编排", interactive("ai-paper-versions"))],
  },
  {
    id: "ai-paper-versions", label: "试卷编排、固定版本与相邻题导航", sample: demo("pack-e-paper"), exports: ["Button", "PortalScope", "SplitReviewPane"],
    aiExports: ["Confirmation", "InlineCitation", "Message"], action: "调序、确认保存 V1 或 V2、仅重试关联、从原消息重开原版、查看相邻题",
    states: "上下移边界、快照保存与会话关联分别回执、关联失败、同层切题",
    implementation: [...aiSource, ...splitSource], recipes: [confirmation, citation, coss("button")], hosts: [paper, host("工作台固定题单", `${agent}/FixedPaperQuestions.tsx#L5`)],
    fidelity: simulated, extension: "版本和关联在合成端口内独立计数，工作台负责正式试卷与会话记录。",
    related: [related("表单与离开守卫", "?fixture=form"), documentDemo],
  },
  {
    id: "ai-work-surface", label: "工作面入口、分栏与三层返回", sample: demo("pack-e-work-surface"), exports: reviewExports,
    aiExports: ["Message", "InlineCitation"], action: "从工具条或引用打开工作面、键盘调宽、取消离开、返回上一层并回焦原消息",
    states: "主区独占、1016 px 初次并排、1015 px 全幅、1064 px 恢复并排、三层返回、离开守卫",
    implementation: [...splitSource, shared("ai/presentation"), shared("layout/leave-guard-context")],
    recipes: [citation, coss("toggle-group"), coss("field"), coss("alert-dialog")], hosts: [layout, entry], drivers: [panels],
    fidelity: simulated, related: [related("可调整分栏", "./#resizable-panels"), related("分屏审阅", "?fixture=split"), documentDemo],
  },
] satisfies PackEExample[];

export const teacherActionGroups = [
  { label: "会话与输入", examples: conversationExamples },
  { label: "消息与审批", examples: messageExamples },
  { label: "题目与工作面", examples: workSurfaceExamples },
];

export const teacherActionExamples = teacherActionGroups.flatMap<PackEExample>(({ examples }) => examples);

export const packEComponentExamples = [
  { ...originalAttachmentExample, id: "ai-attachment", label: "Attachment" },
  {
    id: "ai-composer", label: "Composer", sample: demo("pack-e-teaching-input"), exports: ["Button", "PortalScope", ...selectExports], aiExports: ["Composer", "AiStateChip", "clearAcceptedComposerDraft"],
    action: "录入消息、键盘选择引用和命令、比较模型发送与普通登记", states: "可编辑、只读、禁用、引用失效、上传中／失败／就绪、待提交、附件回焦",
    implementation: composerSource, recipes: [cossComposer, coss("scroll-area")], hosts: [draft, entry], drivers: [query],
    extension: "宿主可用 captureComposerSubmission 固定草稿身份并由 clearAcceptedComposerDraft 按回执匹配清稿。样例提交直接消费公开 Composer 的意图。",
    related: [inputDemo, related("教学输入与长文件", interactive("ai-teaching-input")), related("文件选择", "./#file-upload")],
  },
  {
    id: "ai-message-scroller", label: "MessageScroller", sample: demo("pack-e-component-demos"), exports: ["Button", ...selectExports], aiExports: ["MessageScroller", "Message"],
    action: "在 Teacher Agent 长对话中上翻、载入历史、接收新消息并返回最新消息", states: "会话切换、首见行锚定、选中文字、前插历史、追加新回复、末行流式增长、键盘回到底部",
    implementation: [shared("ai/message-scroller"), ...aiSource.slice(1)], recipes: [scroller, aiSourcePin],
    hosts: [host("OLE 原视口首行锚定", "agent-workspace-page/TeacherHistoryWindow.tsx"), entry],
    related: [inputDemo, related("长回答", interactive("ai-streamed-answer")), related("原消息附件预览", interactive("ai-original-attachment"))],
  },
  {
    id: "ai-message", label: "Message", sample: demo("pack-e-component-demos"), exports: ["Avatar", "AvatarFallback", "Button", "PortalScope", ...selectExports], aiExports: ["Message", "InlineCitation"],
    action: "比较教师和 Agent 对齐、作者头像和页脚、打开消息引用", states: "教师 end／Agent start、长中英文、附件、固定版、阅读字号",
    implementation: aiSource, recipes: [message, aiSourcePin], hosts: [response, entry],
    related: [related("长回答", interactive("ai-streamed-answer")), documentDemo],
  },
  {
    id: "ai-trace", label: "Trace", sample: demo("pack-e-component-demos"), exports: ["Button", ...selectExports], aiExports: ["Trace", "AiStateChip"],
    action: "折叠或键盘展开处理过程，运行独立附属操作", states: "仅状态、可折叠、宿主受控、附属动作、减弱动态",
    implementation: aiSource, recipes: [trace, coss("collapsible"), aiSourcePin], hosts: [generation], related: [toolDemo],
  },
  {
    id: "ai-tool", label: "Tool", sample: demo("pack-e-component-demos"), exports: ["Button", ...selectExports], aiExports: ["Tool", "Trace", "AiStateChip"],
    action: "查看单项工具及正文，比较无状态、待确认、完成和失败", states: "图标、标题、状态、正文、附属动作、失败时重试",
    implementation: aiSource, recipes: [tool, coss("badge")], hosts: [entry, generation], related: [toolDemo],
  },
  {
    id: "ai-confirmation", label: "Confirmation", sample: demo("pack-e-approval"), exports: approvalExports, aiExports: ["Confirmation"],
    action: "批准或拒绝、失败重试、仅查询原决定", states: "pending、submitting、approved、denied、failed、unavailable",
    implementation: aiSource, recipes: [confirmation, coss("button")], hosts: [entry, paper], related: [toolDemo],
  },
  {
    id: "ai-state-chip", label: "AiStateChip", sample: demo("pack-e-component-demos"), exports: ["Badge", "Button", ...selectExports], aiExports: ["AiStateChip"],
    action: "选择状态 tone、比较事实来源、试验禁用动作", states: "neutral、ai、info、success、warning、error；模型建议、规则核验、人工核验",
    implementation: [shared("coss/badge"), ...aiSource], recipes: [coss("badge")], hosts: [entry, generation],
    related: [toolDemo, related("状态标签", "./#status-labels")],
  },
  {
    id: "ai-inline-citation", label: "InlineCitation", sample: demo("pack-e-component-demos"), exports: ["Button", "PortalScope", ...selectExports], aiExports: ["InlineCitation"],
    action: "直接打开、先预览再打开、仅预览、关闭回到原触发器", states: "outline/xs、Portal 未就绪、禁用、无授权、预览无打开端口",
    implementation: aiSource, recipes: [citation, coss("popover"), coss("button")], hosts: [layout, original], related: [documentDemo],
  },
  {
    id: "ai-code-block", label: "CodeBlock", sample: demo("pack-e-answer"), exports: ["Button", "PortalScope"], aiExports: ["CodeBlock"],
    action: "比较纯文本和高亮、切换语言标签、获得授权后复制并检查回执", states: "plain、highlighted、无导出、授权、长行、复制成功／失败",
    implementation: aiSource, recipes: [code, aiSourcePin], hosts: [response, output], drivers: stream,
    related: [related("长回答", interactive("ai-streamed-answer")), toolDemo],
  },
  {
    id: "split-review-pane", label: "SplitReviewPane", sample: demo("pack-e-component-demos"), exports: ["SplitReviewPane", "ResizablePanelGroup", "ResizablePanel", "ResizableHandle", "Button", "ToggleGroup", "ToggleGroupItem"],
    action: "比较主区、并排、右侧单页，拖动或键盘调整比例并试验上下限", states: "primary、split、secondary、比例偏好、单面 inert、1 px 视觉线与 24／44 px 命中区域",
    implementation: splitSource, recipes: [coss("toggle-group")], hosts: [layout], drivers: [panels],
    related: [related("可调整分栏", "./#resizable-panels"), related("工作面三层返回", interactive("ai-work-surface"))],
  },
].map((item) => ({ ...item, fidelity: componentCandidate, standalone: true })) satisfies PackEExample[];
