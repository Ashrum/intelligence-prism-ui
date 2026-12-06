export type GradingQueueStatus = "scan-issue" | "review" | "receiving" | "ready-to-scan" | "grading";

export interface GradingQueueItem {
  id: string;
  title: string;
  classId: string;
  className: string;
  subject: string;
  createdAt: string;
  status: GradingQueueStatus;
  summary: string;
  facts: readonly { label: string; value: string }[];
  nextStep: string;
}

// The read-only projection freezes six workbench seed records from ole-workbench/gitlab/main@1cd846865d4fccc25fb86921dc6cd082aaaaaad0.
// Status, priority and row summaries were checked with gradingContinuation, sortGradingQueue and gradingQueueReading in that revision.
export const gradingQueueExamples = [
  // src/mocks/workspace/agent-business-batch2-{catalog,data}.ts, catalog:23 and data:29–59.
  {
    id: "ab-b2-missing-pages",
    title: "九年级数学 · 材料缺页",
    classId: "ab-b2-class-g9",
    className: "九年级（4）班",
    subject: "数学",
    createdAt: "2026-10-16T04:00:00.000Z",
    status: "scan-issue",
    summary: "1 份答卷缺页",
    facts: [
      { label: "收卷情况", value: "4 份答卷中，3 份可用，1 份标记缺页。" },
      { label: "异常答卷", value: "材料批次记录了缺页异常，未登记具体页码。" },
    ],
    nextStep: "核对缺页答卷的卷面及页序，确认缺页位置后补扫。",
  },
  // src/mocks/workspace/default-state.ts:158–175 and src/features/teacher/shared/sample-submissions.ts:6–35.
  {
    id: "grading-class2",
    title: "二班 · 二次函数巩固练习",
    classId: "class-92",
    className: "九年级（2）班",
    subject: "数学",
    createdAt: "2026-09-16T08:00:00.000Z",
    status: "review",
    summary: "已批 4 份，13 项待处理",
    facts: [
      { label: "可批答卷", value: "4 份可批答卷均已给出评分建议。" },
      { label: "待处理", value: "13 项评分待核对。另有 1 份答卷缺页、1 份未交。" },
    ],
    nextStep: "打开待复核题目，对照学生原答及给分点，确认或调整评分。",
  },
  // src/mocks/workspace/agent-business-batch2-{catalog,data}.ts, catalog:22 and data:47–56.
  {
    id: "ab-b2-review",
    title: "九年级数学 · 待复核",
    classId: "ab-b2-class-g9",
    className: "九年级（4）班",
    subject: "数学",
    createdAt: "2026-10-16T04:00:00.000Z",
    status: "review",
    summary: "已批 4 份，8 项待处理",
    facts: [
      { label: "复核范围", value: "4 份答卷，每份 2 道题，共 8 个评分项。" },
      { label: "复核依据", value: "评分建议已给出，记录中标明步骤分待教师确认。" },
    ],
    nextStep: "对照当前量规逐项确认步骤分，再继续批阅流程。",
  },
  // src/mocks/workspace/s1-v0-samples.ts:28–35,105–109.
  {
    id: "s1-v0-no-result",
    title: "一次函数 · 接收中（尚无结果）",
    classId: "s1-v0-class",
    className: "八年级（7）班",
    subject: "数学",
    createdAt: "2026-10-20T04:00:00.000Z",
    status: "receiving",
    summary: "1 份未交待核对",
    facts: [
      { label: "预计人数", value: "20 人，收卷仍在进行。" },
      { label: "已记录未交", value: "3 人。其中 1 人待核对，另有 1 人请假免交、1 人另行补测。" },
    ],
    nextStep: "继续核对实收与缺交记录，结束扫描后确认这一批收卷。",
  },
  // src/mocks/workspace/high-school.ts:95–117, buildHighSchoolState('core').
  {
    id: "hs-grading-10-2-math",
    title: "高一（2）班 · 集合与函数概念 · 单元练习",
    classId: "hs-class-10-2",
    className: "高一（2）班",
    subject: "数学",
    createdAt: "2026-10-08T08:00:00.000Z",
    status: "ready-to-scan",
    summary: "预计 45 份，等待接收答卷",
    facts: [
      { label: "试卷", value: "集合与函数概念 · 单元练习，共 6 题。" },
      { label: "收卷配置", value: "A4 单面，按学号识别，应收 45 份，实收 0 份。" },
    ],
    nextStep: "按班级名单准备卷面，接收资料和学生答卷后开始批阅。",
  },
  // src/mocks/workspace/agent-business-batch2-{catalog,data}.ts, catalog:22 and data:44–59.
  {
    id: "ab-b2-parsing",
    title: "九年级数学 · 解析中",
    classId: "ab-b2-class-g9",
    className: "九年级（4）班",
    subject: "数学",
    createdAt: "2026-10-16T04:00:00.000Z",
    status: "grading",
    summary: "已批 0 / 4，等待 4 份",
    facts: [
      { label: "答卷", value: "收卷已确认，4 份答卷已就绪。" },
      { label: "处理进度", value: "答卷处于解析与评分阶段，当前暂无需要教师处理的项目。" },
    ],
    nextStep: "待题目解析和评分完成，再查看队列中是否有新增复核项。",
  },
] satisfies readonly GradingQueueItem[];
