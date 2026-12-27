import { nestedTarget } from "./gallery-presentation.ts";
import { aiElementStates, alignmentStates } from "./ai-elements-catalog.ts";
import { cardSceneForVariant, cardSceneLabels, isCardScene, readCardVariant, type CardVariant } from "./card-variants.ts";

export const agentEvidenceSpecimenId = "ai-inline-citation";
export const teachingInputSpecimenId = "ai-teaching-input";
const teachingStates = { draft: "草稿", "attachment-error": "附件失败", streaming: "生成中", sent: "已发送", queue: "暂停与锁定", clarify: "澄清", dock: "公共输入坞" };

export const stageStates = {
  ...aiElementStates,
  "ole-logo": { overview: "标识与资源" },
  [teachingInputSpecimenId]: teachingStates,
  "agent-loading": { gallery: "六态总览", interactive: "平滑过渡", inline: "对话嵌入" },
  "ai-message-scroller": { conversation: "长对话滚动", streaming: "流式跟底", empty: "空线程与提问建议", ...alignmentStates["ai-message-scroller"] },
  "ai-message": { conversation: "完整对话回合", streaming: "生成中态", actions: "操作与权限态", versions: "三个版本", "single-version": "单一版本", ...alignmentStates["ai-message"] },
  "ai-trace": { running: "思考中", completed: "已完成折叠", interrupted: "已中断", plan: "思考与执行计划对照", contained: "静默流式详情", ...alignmentStates["ai-trace"] },
  "ai-tool": { running: "运行中", complete: "已完成", failed: "失败与重试", chain: "多步工具链", ...alignmentStates["ai-tool"] },
  "ai-confirmation": { pending: "待审批", approved: "已批准与撤回", recovery: "失败与回执核对", revoked: "权限已撤回" },
  [agentEvidenceSpecimenId]: { readable: "可读", split: "并排对照", revoked: "访问已撤回", ...alignmentStates["ai-inline-citation"] },
  "split-review-pane": { split: "并排阅读", primary: "仅对话", secondary: "工作面独占", revoked: "撤权清屏" },
  "date-picker": { ready: "默认", open: "已展开", range: "日期范围", disabled: "禁用", error: "校验错误", related: "表单联动" },
  "exam-stepper": { draft: "草稿", confirm: "确认", created: "已创建" },
  "classroom-question": { bank: "题库题卡", create: "新建题目预览", review: "课堂讲评" },
  "student-scan": { scanning: "连续收卷", exception: "异常核对", concurrent: "高速流转", complete: "批阅完成" },
  "grading-monitor": { concurrent: "高速流转", exception: "异常核对", scanning: "连续收卷", complete: "批阅完成" },
  "teaching-image": { synthesizing: "光学合成", create: "待生成", regenerate: "基础版", upgrading: "后台精绘", versions: "双版本", anomaly: "校验异常", retry: "失败重试" },
  list: { queue: "批阅待办", resources: "试卷资源" },
  command: { inline: "行内", empty: "无结果" },
  card: cardSceneLabels,
  button: { overview: "按钮变体", states: "交互状态", download: "下载文件", "download-failed": "下载重试", share: "分享作业", draft: "保存草稿", export: "导出结果" },
  controls: { examples: "按钮与字段", "bookmark-state": "收藏切换" },
  "ai-question-basket": { empty: "选题入篮", added: "已加入", "basket-open": "查看题篮" },
  tabs: { workspace: "教师工作台", records: "批阅记录", period: "检查时间", counts: "文字计数", "icon-count": "图标计数" },
  menu: { actions: "试卷操作", columns: "列显隐", sort: "成绩排序", account: "教师账户" },
  pagination: { numbered: "页码", compact: "上下页", range: "范围跳转", recovery: "翻页与重试" },
  "alert-dialog": { delete: "删除草稿", bare: "简洁页脚", discard: "放弃修改" },
  input: { edit: "考试名称", otp: "分格输入", invalid: "校验错误", readonly: "只读", disabled: "禁用", sizes: "尺寸" },
  textarea: { edit: "编辑备注", readonly: "只读回看", invalid: "必填校验", summary: "限字摘要" },
  "radio-group": { basic: "提交方式", descriptions: "选项说明", disabled: "部分禁用", scope: "讲评范围" },
  switch: { texture: "显示斜纹", revisions: "允许重新提交", locked: "已锁定", projection: "投影时隐藏姓名" },
  "inline-alerts": { error: "识别失败", warning: "缺页提醒", info: "批阅规则", neutral: "保存草稿" },
  "chapter-tree": { course: "课程／知识点树", textbook: "教材章节", ...alignmentStates["chapter-tree"] },
  sliders: { speed: "演示速度", range: "分数区间", locked: "已锁定", projection: "投影文字缩放" },
  "home-overlays": { rename: "重命名资料", examples: "浮层示例" },
  "scoped-overlays": { classes: "选择讲评范围", examples: "浮层嵌套示例" },
  "page-states": { retry: "批量导出", examples: "页面状态一览" },
  "resizable-panels": { reading: "讲义对照阅读", examples: "分栏比例" },
  foundations: { typography: "防混淆与数字", scale: "中英混排与公式", examples: "纸面与层级" },
  "tags-input": { filter: "关键词筛选", examples: "标签录入" },
  tooltip: { "icon-short": "图片工具", grouped: "文档工具组", keyboard: "键盘焦点" },
  field: { publish: "发布资料", invalid: "必填校验", readonly: "已发布", "publication-code": "发布编号校验" },
  "loading-states": { shapes: "基础形态与动效", queue: "列表占位与切换" },
  empty: { materials: "资料库", filtered: "筛选无结果", notifications: "暂无通知" },
  select: { filter: "班级筛选", grouped: "年级分组", disabled: "禁用", multi: "多班筛选" },
  "searchable-picker": { chapter: "章节单选", tags: "知识点多选", empty: "无匹配", roster: "学生名单" },
  autocomplete: { grouped: "分组建议", free: "自由输入", empty: "无匹配", disabled: "禁用", async: "异步资源建议" },
  avatar: { members: "备课成员", fallback: "姓名回退", group: "头像组" },
  accordion: { single: "单项展开", multiple: "多项对照", review: "定位待补充项" },
  breadcrumbs: { path: "资源路径", collapsed: "折叠层级", siblings: "同级切换" },
  progress: { basic: "基础进度", percent: "百分比", count: "已完成份数", "dot-progress": "点阵进度", "dot-scan": "点阵扫描" },
  "checkbox-group": { basic: "班级多选", disabled: "锁定班级", parent: "年级全选" },
  group: { horizontal: "试卷翻页", "zoom-bar": "卷面缩放条", image: "图片缩放", handout: "讲义适宽", vertical: "纵向缩放", suffix: "缩放输入" },
  toolbar: { review: "批阅工具", image: "课堂图片", document: "文档预览", unavailable: "暂无标注" },
  reminders: { unread: "有未读", read: "全部已读", empty: "暂无通知", legacy: "个人提醒" },
  "context-menu": { actions: "作业操作", move: "移动作业", pinned: "置顶作业" },
  table: { summary: "按题统计", review: "待复核", footer: "汇总", selectable: "可选清单" },
  "status-labels": { queue: "批阅队列", evidence: "核验依据", issues: "异常等级" },
  dialog: { answer: "学生作答", notes: "讲评备注", long: "长内容" },
  "prism-colors": { light: "浅色", dark: "深色", paper: "局部纸面" },
  ruler: { compare: "工作台", list: "一级列表", detail: "二级详情", paper: "原卷纸面" },
  stepper: { horizontal: "横向", vertical: "纵向", revisit: "回访", pending: "等待校验", error: "校验失败" },
  "chart-kpi-strip": { overview: "四卡总览", compact: "双列紧凑", strip: "紧凑指标带", loading: "骨架加载" },
  "chart-trend": { ready: "趋势对比", timeline: "半圆时间轨迹", events: "更新事件", loading: "加载态", empty: "空数据", error: "失败重试" },
  "chart-distribution": { histogram: "分数段分布", stacked: "分层占比", diverging: "正负差值", capsules: "圆头柱状图", loading: "加载态" },
  "chart-mastery": { mastery: "班级掌握度", delta: "较年级差值", matrix: "复核状态点阵", loading: "加载态" },
  "chart-radar": { compare: "三层对比", single: "本班画像", loading: "加载态" },
  "chart-scatter": { knowledge: "知识点象限", student: "学生象限", units: "按人计数", loading: "加载态" },
  "chart-donut": { misconception: "错因归因", "question-type": "题型占比", progress: "单项进度", loading: "加载态" },
  "chart-ridgeline": { classes: "四班山脊分布", loading: "加载态" },
  "chart-dumbbell": { retest: "讲评前后对比", loading: "加载态" },
  "chart-funnel": { loop: "错题闭环漏斗", flow: "来源与去向", loading: "加载态" },
  "chart-combo": { weekly: "练习量与得分率", loading: "加载态" },
  "chart-bullet": { ranking: "班级达标排行", loading: "加载态" },
  "chart-treemap": { triage: "学生分层分布", loading: "加载态" },
} as const;

export type StageId = keyof typeof stageStates;

export const bookmarkSearchAliases = ["toggle", "bookmark", "bookmark-state", "收藏切换", "收藏资源", "收藏"] as const;

export function isBookmarkSearch(query: string) {
  const normalized = query.normalize("NFKC").trim().toLowerCase();
  return bookmarkSearchAliases.some((alias) => normalized === alias);
}
export type StageWidth = "auto" | "720" | "960";
export type StageBackground = "clean" | "grid" | "ruler";
export type StageCanvasTheme = "auto" | "light" | "dark";

export type StageOptions = {
  state: string;
  width: StageWidth;
  background: StageBackground;
  canvasTheme: StageCanvasTheme;
  variant?: CardVariant;
};

const optionKeys = ["state", "width", "background", "canvas-theme", "variant"] as const;
export const badgeEvidenceParameter = "badge-evidence";
export const badgeEvidenceHistoryKey = "galleryBadgeEvidenceFromList";
export const scanSpecimenHistoryKey = "galleryScanSpecimen";
const badgeEvidenceIds = ["grading-draft", "rule-receipt", "paper-review"] as const;
export type BadgeEvidenceId = typeof badgeEvidenceIds[number];

export function withoutScanSpecimenHistory(state: unknown): unknown {
  if (!state || typeof state !== "object" || !Object.hasOwn(state, scanSpecimenHistoryKey)) return state;
  const next: Record<string, unknown> = { ...state };
  delete next[scanSpecimenHistoryKey];
  return next;
}

export function isStageId(id: string): id is StageId {
  return Object.hasOwn(stageStates, id);
}

export const isStageSpecimen = isStageId;

export function isAgentReadingStage(id: StageId) {
  if (Object.hasOwn(aiElementStates, id)) return true;
  return id === agentEvidenceSpecimenId || id === "split-review-pane" || id === teachingInputSpecimenId ||
    id === "ai-message-scroller" || id === "ai-message" || id === "ai-trace" || id === "ai-tool" || id === "ai-confirmation" ||
    id === "ai-question-basket" || id === "agent-loading";
}

export function defaultStageOptions(id: StageId): StageOptions {
  const background = id === "ruler" || isAgentReadingStage(id) ? "clean" : "ruler";
  return { state: Object.keys(stageStates[id])[0]!, width: "auto", background, canvasTheme: "auto" };
}

function stageHashOptions(id: StageId, url: URL) {
  const [fragment = "", query] = url.hash.slice(1).split("?");
  if (query === undefined) return;
  const anchor = fragment.replace(/^\//, "");
  const params = new URLSearchParams(query);
  if (anchor === id || anchor === "browse" && (params.get("sample") === id || id === "ruler" && params.get("sample") === "focus")) return { fragment, params };
}

// Resolve the old identity before validating against the parent. Never mutate the visited URL.
export function nestedRequest(url: URL) {
  const pathId = /\/(?:preview|embedded)\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  const [fragment, query] = url.hash.replace(/^#\/?/, "").split("?");
  const params = new URLSearchParams(query);
  let id = pathId ?? (fragment === "browse" ? params.get("sample") : fragment);
  if (!id) return;
  try { id = decodeURIComponent(id); } catch { return; }
  return nestedTarget(id, (pathId ? null : params.get("state")) ?? url.searchParams.get("state"));
}

// Old bookmarks can put preferences after the fragment. A valid fragment value
// wins, while an invalid value cannot suppress a valid query preference.
export function displayPreferences(url: URL) {
  const params = new URLSearchParams(url.search);
  const alias = nestedRequest(url);
  if (alias && !/\/(?:preview|embedded)\/[^/]+\/?$/.test(url.pathname)) {
    const hash = new URLSearchParams(url.hash.split("?")[1]);
    const theme = hash.get("theme");
    const density = hash.get("density");
    if (theme === "light" || theme === "dark") params.set("theme", theme);
    if (density === "compact" || density === "default") params.set("density", density);
  }
  return params;
}

export function stageOptions(id: StageId, url: URL): StageOptions {
  const alias = nestedRequest(url);
  if (alias?.id === id) return { ...stageOptions(alias.requestedId as StageId, url), state: alias.state };
  const hash = stageHashOptions(id, url);
  const get = (key: typeof optionKeys[number]) => hash?.params.get(key) ?? url.searchParams.get(key);
  const oldInline = id === "button" && (url.hash.split("?")[0] === "#inline-submission" ||
    /\/(?:preview|embedded)\/inline-submission\/?$/.test(url.pathname));
  const oldPaper = id === "ruler" && url.hash.startsWith("#browse?") && new URLSearchParams(url.hash.split("?")[1]).get("sample") === "focus";
  const requestedState = get("state") ?? (oldInline ? "draft" : oldPaper ? "paper" :
    id === "page-states" && url.searchParams.get("fixture") === "states" ||
    id === "controls" && url.searchParams.get("controls") === "buttons" ? "examples" : "");
  const width = get("width");
  const background = get("background");
  const canvasTheme = get("canvas-theme");
  const variant = id === "card" ? readCardVariant(get("variant")) : undefined;
  let state = Object.hasOwn(stageStates[id], requestedState) ? requestedState : defaultStageOptions(id).state;
  if (variant && !isCardScene(requestedState)) state = cardSceneForVariant(variant);
  return {
    state,
    width: width === "720" || width === "960" ? width : "auto",
    background: background === "clean" || background === "grid" || background === "ruler" ? background : defaultStageOptions(id).background,
    canvasTheme: canvasTheme === "light" || canvasTheme === "dark" ? canvasTheme : "auto",
    variant: variant && cardSceneForVariant(variant) === state ? variant : undefined,
  };
}

export function readBadgeEvidence(url: URL) {
  const requested = url.searchParams.get(badgeEvidenceParameter);
  if (requested && stageOptions("status-labels", url).state === "evidence") {
    return badgeEvidenceIds.find((id) => id === requested);
  }
}

export function badgeEvidenceBackSteps(state: unknown, url: URL) {
  const entry = (state as { [badgeEvidenceHistoryKey]?: { href: string; steps: number } } | null)?.[badgeEvidenceHistoryKey];
  return entry?.href === url.href && Number.isSafeInteger(entry.steps) && entry.steps > 0 ? entry.steps : 0;
}

export function stageParameters(id: StageId, options: StageOptions) {
  const params = new URLSearchParams();
  if (options.state !== defaultStageOptions(id).state) params.set("state", options.state);
  if (options.width !== "auto") params.set("width", options.width);
  if (options.background !== defaultStageOptions(id).background) params.set("background", options.background);
  if (options.canvasTheme !== "auto") params.set("canvas-theme", options.canvasTheme);
  if (id === "card" && options.variant && cardSceneForVariant(options.variant) === options.state) params.set("variant", options.variant);
  return params;
}

export function hasStageOptions(id: StageId, url: URL) {
  const hash = stageHashOptions(id, url);
  return optionKeys.some((key) => (key !== "variant" || id === "card") && (hash?.params.has(key) || url.searchParams.has(key)));
}

export function stageOptionsUrl(url: URL, id: StageId, options: StageOptions) {
  const next = new URL(url);
  const alias = nestedRequest(url);
  if (alias?.id === id) {
    next.search = displayPreferences(url).toString();
    if (/\/(?:embedded|preview)\/[^/]+\/?$/.test(next.pathname)) {
      next.pathname = next.pathname.replace(/[^/]+\/?$/, id);
    } else if (next.hash.startsWith("#browse?")) {
      const params = new URLSearchParams(next.hash.split("?")[1]);
      params.set("sample", id);
      next.hash = "browse?" + params;
    } else {
      next.hash = id;
      next.searchParams.set("view", "specimen");
    }
  }
  const hash = stageHashOptions(id, next);
  for (const key of optionKeys) {
    if (key === "variant" && id !== "card") continue;
    next.searchParams.delete(key);
    hash?.params.delete(key);
  }
  if (id === "controls" && options.state !== "examples") next.searchParams.delete("controls");
  const params = hash?.params ?? next.searchParams;
  for (const [key, value] of stageParameters(id, options)) params.set(key, value);
  // A default state still identifies an explicitly opened legacy stage route.
  params.set("state", options.state);
  if (hash) next.hash = hash.fragment + (params.size ? `?${params}` : "");
  return next;
}
