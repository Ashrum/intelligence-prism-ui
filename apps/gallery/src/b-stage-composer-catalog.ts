import type { AgentComposerPreset, ComposerReferenceKey, ComposerSubmitIntent } from "@ole/ui/ai";

export const composerScenes: Record<AgentComposerPreset, string> = {
  general: "通用对话", teaching: "教学备课", research: "教研分析", admin: "教务管理",
};

const sharedRoom = [
  { activity: "八年级数学教研", room: "研讨室 A", start: 14 * 60, end: 15 * 60 },
  { activity: "七年级公开课评议", room: "研讨室 A", start: 14 * 60 + 30, end: 15 * 60 + 10 },
] as const;
const clockTime = (minutes: number) =>
  Math.floor(minutes / 60).toString().padStart(2, "0") + ":" + (minutes % 60).toString().padStart(2, "0");

export const teachingSources = [
  { id: "timetable", version: "v2", label: "周三活动安排 · v2",
    sourceLabel: "学校资料库 / 教务安排", typeLabel: "日程表", searchTerms: ["activity", "schedule", "meeting"],
    excerpt: sharedRoom.map(row => row.activity + " " + clockTime(row.start) + "–" + clockTime(row.end) + "，" + row.room).join("。") + "。" },
  { id: "overview", version: "v3", label: "单元复习提纲 · v3",
    sourceLabel: "八年级数学 / 一次函数", typeLabel: "教案", searchTerms: ["outline", "slope", "review"],
    excerpt: "学习目标是比较两条直线的斜率，并用纵向变化量与横向变化量的比解释理由。" },
  { id: "worksheet", version: "v1", label: "课堂练习 · v1",
    sourceLabel: "八年级数学 / 一次函数", typeLabel: "练习单", searchTerms: ["practice", "slope", "exercise"],
    excerpt: "观察两条直线的图像，在答题栏写出上升更快的一条。现有答题栏只要求写出线的名称。" },
];

export function resolveTeachingReference({ id, version }: ComposerReferenceKey) {
  return teachingSources.find((source) => source.id === id && source.version === version) ?? null;
}

export function searchTeachingReferences(query: string) {
  const q = query.toLowerCase();
  return teachingSources.filter(({ id, label, version, sourceLabel, typeLabel, searchTerms }) =>
    [id, label, version, sourceLabel, typeLabel, ...searchTerms].some((value) => value.toLowerCase().includes(q)));
}

type Command = { id: string; label: string; description: string; instruction?: string; searchTerms?: readonly string[] };

const commonCommands: readonly Command[] = [
  { id: "help", label: "输入帮助", description: "查看引用、命令和发送快捷键" },
  { id: "model", label: "模型设置", description: "打开模型、推理档位和回复风格设置" },
  { id: "plan", label: "分步计划", description: "将分步安排写入草稿", instruction: "请把目标分解为可执行的步骤，标出每一步的预期结果与核对方式。" },
  { id: "compact", label: "压缩会话上下文", description: "用本地摘要缩减较早的对话上下文" },
  { id: "clear", label: "开始新的上下文", description: "确认后从空的历史上下文继续，保留已发消息" },
];

const commands: Record<AgentComposerPreset, readonly Command[]> = {
  general: [
    { id: "summarize", label: "总结材料", description: "提取重点和待核事项", instruction: "概括所附材料的重点，把需要进一步核实的事项列在最后。" },
    { id: "outline", label: "拟定提纲", description: "按问题、证据和下一步组织", instruction: "围绕所附材料拟一份讨论提纲，写出问题、证据和下一步。" },
  ],
  teaching: [
    { id: "explain", label: "讲解步骤", description: "用示例说明每一步的理由", instruction: "用一个示例分步讲解斜率，再让学生解释每一步为什么成立。" },
    { id: "practice", label: "设计课堂练习", description: "编写斜率比较题和达标依据", instruction: "围绕斜率比较设计一道课堂练习，并给出判断学生是否达标的依据。" },
    { id: "assessment", label: "形成性评价", description: "用离堂题判断推理过程", instruction: "设计一道离堂题，用学生的推理过程判断是否掌握斜率比较。" },
  ],
  research: [
    { id: "compare", label: "对比教研资料", description: "逐项核对资料的目标和任务", instruction: "把两份材料的目标和任务逐项对照，标出一致、差异和仍缺的证据。" },
    { id: "agenda", label: "拟定教研议程", description: "列出议题和所需证据", instruction: "依据材料差异拟定教研讨论议程，为每个问题指定要带到会上核对的证据。" },
  ],
  admin: [
    { id: "check", label: "核验课程安排", description: "核对冲突、范围和待确认事项", instruction: "核对课程安排中的时间冲突和适用范围，列出需由教务人员确认的事项。" },
    { id: "governance", label: "生成治理清单", description: "列出规则、授权和待复核证据", instruction: "整理一份教育治理核查清单，列出规则版本、授权范围、证据和待复核事项。" },
  ],
};

export function composerCommandsForPreset(preset: AgentComposerPreset) {
  return [...commands[preset], ...commonCommands];
}

const serviceRequests = [
  { id: "web", label: "联网搜索" },
  { id: "deep-research", label: "深度研究" },
  { id: "image", label: "生成图像" },
  { id: "analysis", label: "数据分析与代码执行" },
  { id: "canvas", label: "文档画布" },
  { id: "connectors", label: "连接学校资源库" },
  { id: "voice-session", label: "实时语音会话" },
  { id: "agent-task", label: "委派多步任务" },
];

export const composerTools = [
  { id: "check-materials", label: "材料核对", group: "常用" },
  { id: "outline", label: "拟定提纲", group: "常用" },
  { id: "lesson", label: "课堂练习与评价", group: "教学" },
  { id: "compare-sources", label: "双材料证据对照", group: "教研" },
  { id: "governance", label: "治理规则核查", group: "教育治理" },
  { id: "study", label: "分步辅导", group: "教学" },
  ...serviceRequests.map(({ id, label }) => ({id, label, group:"工作台服务请求"})),
  { id: "private-records", label: "学生个案库", group: "学校资源", unavailableReason: "当前演示身份没有个案访问权限" },
] as const;

export function replyForTeachingSubmission({preset, intent, toolIds}: {
  preset: AgentComposerPreset;
  intent: ComposerSubmitIntent;
  toolIds: readonly string[];
}): string {
  const selected = intent.parts.filter(part => part.type === "reference");
  const references = selected.length;
  const knownSources = teachingSources.filter(source => selected.some(part => part.id === source.id && part.version === source.version));
  const files = intent.attachmentIds.length;
  const input = intent.parts.flatMap(part => part.type === "text" ? [part.text] : []).join("").trim();
  const actions = new Set(toolIds);
  const sentences: string[] = [];
  if (actions.has("check-materials")) {
    sentences.push(`这次提交包含 ${files} 份附件和 ${references} 处固定版本引用。核对时先确认每份材料的版本，再标出支持结论的原句。`);
  }
  if (preset === "teaching" || actions.has("lesson")) {
    sentences.push("课堂练习：甲线经过 (0, 1)、(2, 5)，乙线经过 (0, 2)、(2, 4)。请学生先圈出横向变化，再比较两条线的斜率。");
    sentences.push("评价依据：能分别算出 2 和 1，并能说明截距较大不代表上升更快。");
  }
  if (preset === "research" || actions.has("compare-sources")) {
    sentences.push("教研对照表可先列三栏：备课提纲中的学习目标、课堂练习要求学生做出的动作、两者之间缺少的证据。");
    if (["overview", "worksheet"].every(id => knownSources.some(source => source.id === id))) {
      sentences.push("复习提纲 v3 要求学生解释纵横变化量之比；课堂练习 v1 只让学生写出线的名称。练习能核对结论，却收集不到推理证据。建议补一个“写出两组变化量并说明理由”的答题栏。");
    } else sentences.push(files + references < 2 ? "当前提交不足两份材料。补齐另一份后，再判断目标与练习是否一致。" : "把两份材料的原句分别填入前两栏。教研会上先讨论有目标却没有对应练习的条目。");
  }
  if (preset === "admin" || actions.has("governance")) {
    sentences.push("治理核查清单：记录规则的名称与生效版本，核对课程安排的适用年级和时间，再确认复核人可访问的材料范围。");
    if (knownSources.some(source => source.id === "timetable")) {
      const [first, second] = sharedRoom;
      const from = Math.max(first.start, second.start);
      const to = Math.min(first.end, second.end);
      if (first.room === second.room && from < to) {
        sentences.push("周三活动安排 v2 中，“" + first.activity + "”和“" + second.activity + "”同时占用" + first.room
          + "（" + clockTime(from) + "–" + clockTime(to) + "，重叠 " + (to - from) + " 分钟）。请场地负责人确认其中一项的调整时间。");
      }
    }
    sentences.push("对冲突或尚待授权的条目，记录依据并交给负责人复核。");
  }
  if (actions.has("study")) {
    sentences.push("先试着找出两条直线各自经过的两个点。横坐标增加相同的量时，哪一条的纵坐标变化更大？请写下你的比较过程。");
  }
  const requestedServices = serviceRequests.filter(service => actions.has(service.id));
  if (requestedServices.length) {
    sentences.push(`这份提交已记录工作台服务请求「${requestedServices.map(service => service.label).join("、")}」，并附上当前的提问与材料范围。本地预览仅展示请求回执；实际结果由已连接的工作台服务返回。`);
  }
  if (actions.has("outline") || input.includes("提纲") || input.includes("议程")) {
    sentences.push("讨论提纲：先确认问题，再逐项核对证据，最后记录待确认事项和负责人。");
  }
  if (!sentences.length) {
    sentences.push(input ? `可以从「${Array.from(input).slice(0,40).join("")}${Array.from(input).length > 40 ? "…" : ""}」开始，先确认要核对的范围，再整理对应证据。` : "可以先按文件整理要解决的问题和待确认事项。");
    if (files || references) sentences.push(`本次材料范围为 ${files} 份附件、${references} 处引用。`);
  }
  return intent.options?.responseStyleId === "steps"
    ? sentences.map((sentence, index) => `${index + 1}. ${sentence}`).join("\n")
    : sentences.join("\n");
}
