import { horizontalForcesAnswerFigure, quadraticCoefficientAnswerFigure, type QuestionAnswerFigureAsset } from './question-answer-figure'
import { chemistryQuestions } from './question-chemistry-examples'
import type { QuestionStructureDiagram } from './question-structure-figure'

export type BankQuestionPart = { stem: string; answer: string; explanation: string }

export type BankQuestion = {
  id: string
  version: string
  subject: string
  title: string
  kind: string
  response: 'single' | 'fill' | 'long'
  stem: string
  parts?: readonly BankQuestionPart[]
  diagram?: QuestionStructureDiagram
  promptStartsAt?: string
  points: number
  difficulty: string
  source: string
  knowledge: string
  chapter: string
  options?: readonly { id: string; content: string }[]
  answer: string
  answerFigure?: QuestionAnswerFigureAsset
  explanation: string
}

// Workbench teaching sample data from ole-workbench at 1cd846865d4fccc25fb86921dc6cd082aaaaaad0.
// The high-school entries retain the original bank publication label from high-school-questions.ts.
export const bankQuestions: readonly BankQuestion[] = [
  // src/mocks/workspace/math-nine-questions.ts:7
  {
    id: 'q-nine-001',
    version: 'v1',
    subject: '数学',
    title: '一元二次方程的概念 · 基础练习',
    kind: '单选题',
    response: 'single',
    stem: '方程 3x²−5x+2=0 的二次项系数是多少？',
    points: 4,
    difficulty: '基础',
    source: '本校教研组',
    knowledge: '一元二次方程的概念',
    chapter: '21.1 一元二次方程',
    options: [
      { id: 'A', content: '3' },
      { id: 'B', content: '4' },
      { id: 'C', content: '5' },
      { id: 'D', content: '6' },
    ],
    answer: 'A',
    answerFigure: quadraticCoefficientAnswerFigure,
    explanation: '一般形式 ax²+bx+c=0 中，a=3。因此选A。',
  },
  // src/mocks/workspace/math-nine-questions.ts:43
  {
    id: 'q-nine-002',
    version: 'v1',
    subject: '数学',
    title: '一元二次方程的概念 · 基础练习',
    kind: '填空题',
    response: 'fill',
    stem: '若 (m−2)x²+3x−1=0 是一元二次方程，m 应满足什么条件？',
    points: 4,
    difficulty: '基础',
    source: '九年级期中复习',
    knowledge: '一元二次方程的概念',
    chapter: '21.1 一元二次方程',
    answer: 'm≠2',
    explanation: '二次项系数不能为零，所以 m−2≠0。',
  },
  // math-nine-expansion-probability.ts, lesson(347, '25.2'), n=2, fifth entry.
  // The source is one long-answer record. Its two numbered conditions share the score.
  {
    id: 'q-nine-351',
    version: 'v1',
    subject: '数学',
    title: '不同试验不混用分母',
    kind: '解答题',
    response: 'long',
    stem: '袋中有 2 个红球和 1 个蓝球，球仅颜色不同。比较随机抽两次均为红球的概率。',
    parts: [
      { stem: '每次放回搅匀。', answer: '4/9', explanation: '给各球编号。有放回时，两次各有 3 种可能，共 9 种等可能的有序结果，其中两次均为红球的有 4 种。' },
      { stem: '不放回。', answer: '1/3', explanation: '不放回时，第一次有 3 种可能，第二次只剩 2 种，共 6 种等可能的有序结果。两次均为红球的有 2 种，概率为 2/6，即 1/3。' },
    ],
    points: 8,
    difficulty: '提升',
    source: '本校数学教研组',
    knowledge: '列表法与树状图法',
    chapter: '25.2 用列举法求概率',
    answer: '（1）4/9；（2）1/3。',
    explanation: '给各球编号。有放回共有 9 种等可能有序结果，红红有 4 种；不放回共有 6 种，红红有 2 种。分别相除得到两概率。',
  },
  // src/mocks/workspace/high-school-subjects.ts:29
  {
    id: 'hs-chinese-11-q6',
    version: 'v1',
    subject: '语文',
    title: '写材料综合结论',
    kind: '解答题',
    response: 'long',
    stem: '调查材料：图书室有 80 个座位，晚间平均到馆 50 人；受访学生中 70% 希望周末开放。写一条有边界的建议。',
    promptStartsAt: '写一条',
    points: 5,
    difficulty: '巩固',
    source: 'OLE 原创题目 · 非教材原题',
    knowledge: '材料比较与整合',
    chapter: '材料比较与整合',
    answer: '现有晚间平均人数未超过座位数；可优先调查并试行周末开放，但受访者需求不能直接等同全校需求。',
    explanation: '准确比较 50 与 80 得 1 分，提出周末调查或试行建议 2 分，说明受访范围限制 2 分。',
  },
  // src/mocks/workspace/high-school-questions.ts:28
  {
    id: 'hs-english-10-q4',
    version: 'v1',
    subject: '英语',
    title: '定位活动目的',
    kind: '单选题',
    response: 'single',
    stem: 'Read: Mia joined the reading club because she wanted to discuss books with other students. Why did Mia join the club?',
    promptStartsAt: 'Why did',
    points: 5,
    difficulty: '基础',
    source: 'OLE 原创题目 · 非教材原题',
    knowledge: '文本信息定位',
    chapter: 'Reading and expression',
    options: [
      { id: 'A', content: 'To win a running race.' },
      { id: 'B', content: 'To discuss books.' },
      { id: 'C', content: 'To learn to cook.' },
      { id: 'D', content: 'To borrow a bicycle.' },
    ],
    answer: 'B',
    explanation: '原文 because 从句明确说明目的是与同学讨论书籍。',
  },
  // src/mocks/workspace/high-school-questions.ts:26
  {
    id: 'hs-english-10-q2',
    version: 'v1',
    subject: '英语',
    title: '过去时态',
    kind: '填空题',
    response: 'fill',
    stem: 'Complete with the past tense of go: We ___ to the school library yesterday.',
    points: 5,
    difficulty: '基础',
    source: 'OLE 原创题目 · 非教材原题',
    knowledge: '主谓一致与时态',
    chapter: 'Language in context',
    answer: 'went',
    explanation: 'yesterday 指向过去，go 的过去式为 went。',
  },
  // src/mocks/workspace/high-school-subjects.ts:43
  {
    id: 'hs-physics-10-q4',
    version: 'v1',
    subject: '物理',
    title: '含摩擦的运动分析',
    kind: '解答题',
    response: 'long',
    stem: '质量 2 kg 的物体在水平面受向右 8 N 拉力、向左 2 N 摩擦力，求加速度大小及方向。',
    points: 5,
    difficulty: '巩固',
    source: 'OLE 原创题目 · 非教材原题',
    knowledge: '牛顿第二定律',
    chapter: '牛顿第二定律',
    answer: '合力向右，大小 8 − 2 = 6 N；a = 6/2 = 3 m/s²，方向向右。',
    answerFigure: horizontalForcesAnswerFigure,
    explanation: '求合力 2 分，求加速度 2 分，方向 1 分。',
  },
  // src/mocks/workspace/high-school-subjects.ts:144
  {
    id: 'hs-history-11-q1',
    version: 'v1',
    subject: '历史',
    title: '比较选官材料',
    kind: '单选题',
    response: 'single',
    stem: '材料甲描述“主要依据血缘继承官位”，材料乙描述“通过规定考试选拔官员”。比较时最直接可见的差异是',
    promptStartsAt: '比较时',
    points: 5,
    difficulty: '基础',
    source: 'OLE 原创题目 · 非教材原题',
    knowledge: '制度史材料比较',
    chapter: '制度史材料比较',
    options: [
      { id: 'A', content: '社会人口总量' },
      { id: 'B', content: '地理面积' },
      { id: 'C', content: '选拔依据' },
      { id: 'D', content: '货币发行量' },
    ],
    answer: 'C',
    explanation: '两则材料直接给出血缘与考试两种选拔依据。',
  },
  // src/mocks/workspace/high-school-subjects.ts:176
  {
    id: 'hs-geography-12-q1',
    version: 'v1',
    subject: '地理',
    title: '判读降水季节特征',
    kind: '单选题',
    response: 'single',
    stem: '题设给出北半球某地：1 月降水 15 mm，7 月 180 mm，全年降水主要集中在 6—8 月。可直接判断',
    points: 5,
    difficulty: '基础',
    source: 'OLE 原创题目 · 非教材原题',
    knowledge: '气候资料判读',
    chapter: '气候资料判读',
    options: [
      { id: 'A', content: '冬雨集中' },
      { id: 'B', content: '全年无雨' },
      { id: 'C', content: '夏季降水集中' },
      { id: 'D', content: '所有月份降水相同' },
    ],
    answer: 'C',
    explanation: '6—8 月为该半球夏季，给定资料显示夏雨集中；不能仅据此确定唯一气候类型。',
  },
  ...chemistryQuestions,
]

export const questionSubjects = Object.fromEntries(bankQuestions.map(({ subject }) => [subject, subject]))

export function hasCompactNumericOptions(question: Pick<BankQuestion, 'options'>) {
  return question.options?.length === 4 && question.options.every(({ content }) => /^[-+−]?\d+(?:\.\d+)?$/.test(content.trim()))
}

// The workbench stores the reading passage and the task in a single string.
// Only split at an explicit editorial boundary, so notation and punctuation survive intact.
export function bankReadingParts(question: Pick<BankQuestion, 'stem' | 'promptStartsAt'>): { prompt: string; passage?: string } {
  const boundary = question.promptStartsAt ? question.stem.indexOf(question.promptStartsAt) : -1
  if (boundary <= 0) return { prompt: question.stem }
  return { prompt: question.stem.slice(boundary), passage: question.stem.slice(0, boundary).trimEnd() }
}
