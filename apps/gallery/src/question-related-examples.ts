import type { BankQuestion } from "./question-bank-examples";
import { chemistryPractice, chemistryMorePractice } from "./question-chemistry-examples.ts";
import { humanitiesMorePractice } from "./question-humanities-practice-sets.ts";
import { stemMorePractice } from "./question-stem-practice-sets.ts";
import { probabilityPractice } from "./question-probability-practice.ts";

export type RelatedPracticeMode = "derived" | "variant";

export type PracticeContent = Pick<BankQuestion, "stem" | "parts" | "answer" | "explanation" | "options" | "promptStartsAt" | "diagram"> & {
  teachingUse: string;
  title?: string;
  knowledge?: string;
  response?: BankQuestion["response"];
  workbenchId?: string;
};

// All examples are anchored to the v1 source records displayed in the Gallery.
// W142 examples reproduce the selected Workbench records at 1cd846865d4fccc25fb86921dc6cd082aaaaaad0.
// See src/mocks/workspace/{math-nine,high-school}-seed-variants.ts and seed-variant-authoring.ts.
const practiceByOriginal: Partial<Record<string, Record<RelatedPracticeMode, PracticeContent>>> = {
  ...chemistryPractice,
  "q-nine-351": { variant: probabilityPractice.variant[0]!, derived: probabilityPractice.derived[0]! },
  "q-nine-001": {
    variant: {
      workbenchId: "q-nine-001-w142-5",
      teachingUse: "更换各项系数，复测学生能否按次数辨认二次项系数。",
      stem: "方程 5x²−7x+4=0 的二次项系数是多少？",
      options: [
        { id: "A", content: "-7" },
        { id: "B", content: "4" },
        { id: "C", content: "5" },
        { id: "D", content: "7" },
      ],
      answer: "C",
      explanation: "二次项系数是乘在平方项前的数。 因此答案为 5。",
    },
    derived: {
      title: "二次项消失时判断方程类型",
      knowledge: "用二次项系数判断方程类型",
      response: "long",
      teachingUse: "从识别二次项系数进到判断方程类型，检查学生能否处理二次项消失的情况。",
      stem: "已知方程 (m−3)x²−5x+2=0。当 m=3 时，方程属于哪一类？要使它是一元二次方程，m 应满足什么条件？",
      answer: "m=3 时为一元一次方程。要使它是一元二次方程，需满足 m≠3。",
      explanation: "m=3 时二次项为零，但一次项系数 −5 非零。m≠3 时，二次项系数 m−3 非零，最高次数是 2。",
    },
  },
  "q-nine-002": {
    variant: {
      workbenchId: "q-nine-002-w142-5",
      teachingUse: "更换参数临界值和一次项系数，复测学生能否发现二次项系数的非零条件。",
      stem: "若 (m−5)x²+6x−1=0 是一元二次方程，m 应满足什么条件？",
      answer: "m≠5",
      explanation: "二次项系数必须不为零。 因此答案为 m≠5。",
    },
    derived: {
      title: "求退化成一次方程后的解",
      knowledge: "二次项消失与一元一次方程求解",
      response: "long",
      teachingUse: "改问原题排除掉的临界情况，由判断参数进到代入并求解。",
      stem: "在 (m−2)x²+3x−1=0 中，取什么 m 值会使方程恰好成为一元一次方程？求此时的 x。",
      answer: "m=2，x=1/3。",
      explanation: "令二次项系数 m−2=0 得 m=2。一次项系数 3 非零，剩下 3x−1=0，故 x=1/3。",
    },
  },
  "hs-chinese-11-q6": {
    variant: {
      title: "用就餐调查提出有边界的建议",
      teachingUse: "更换材料情境，继续练习比较调查数据、提出建议并限定结论范围。",
      stem: "调查材料：学校食堂有 60 个座位，午间非高峰时段平均有 42 人同时用餐。受访的高一学生中，六成希望设置错峰取餐时段。写一条有边界的建议。",
      promptStartsAt: "写一条",
      answer: "现有数据表明非高峰时段平均有剩余座位，可先在高一试行错峰取餐并观测高峰排队情况。高一受访学生的意见不能直接代表全校。",
      explanation: "准确比较非高峰人数和座位数得 1 分，提出可行的试行或补充调查建议得 2 分，说明时段或样本范围限制得 2 分。",
    },
    derived: {
      title: "用试行数据写反馈公告",
      knowledge: "试行证据与结论边界",
      teachingUse: "将原题的开放建议推进到试行后的反馈，练习区分实测结果和问卷意见。",
      stem: "图书室有 80 个座位。两次周末试行开放均在 15 时统计，分别有 63 人和 69 人在馆；自愿填写反馈问卷的学生中，80% 支持继续开放。拟一则简短反馈，交代事实和下一步，并指出一个材料无法支持的结论。",
      promptStartsAt: "拟一则",
      answer: "两次观察时点的在馆人数都低于座位数，多数填写反馈的学生支持继续开放。建议继续试行并记录其他时段的入馆情况。不能据此认定全校 80% 的学生支持继续开放。",
      explanation: "准确概括实测和反馈各得 1 分，提出可核查的下一步得 1 分，指出一个越出样本或时段的结论并说明原因得 2 分。",
    },
  },
  "hs-english-10-q4": {
    variant: {
      title: "从活动通知中定位目的",
      teachingUse: "换一段短文，继续练习从明确的目的表达中提取证据。",
      stem: "Read: Omar signed up for the robotics workshop so that he could learn to program a robot. Why did Omar sign up for the workshop?",
      promptStartsAt: "Why did",
      options: [
        { id: "A", content: "To repair a bicycle." },
        { id: "B", content: "To borrow a robot." },
        { id: "C", content: "To buy a new computer." },
        { id: "D", content: "To learn to program a robot." },
      ],
      answer: "D",
      explanation: "so that 引出的目的为学习给机器人编程，与选项 D 一致。",
    },
    derived: {
      title: "区分活动原因与时间线索",
      knowledge: "证据定位与推断边界",
      response: "long",
      teachingUse: "在原材料中加入第二个人物，从定位已陈述的原因进到辨认材料未交代的原因。",
      stem: "Read: Mia joined the reading club because she wanted to discuss books with other students. Leo joined the same club after Mia invited him. Does the text show that Leo joined to discuss books? Answer in a complete sentence and quote the relevant words.",
      promptStartsAt: "Does the text",
      answer: "No. The text only says that Leo joined “after Mia invited him”; it does not give his reason for joining.",
      explanation: "明确回答否得 1 分，准确引用 after Mia invited him 得 2 分，说明该短语交代时间而未陈述动机得 2 分。",
    },
  },
  "hs-english-10-q2": {
    variant: {
      title: "填写 see 的过去式",
      teachingUse: "更换不规则动词和过去时间标记，复测能否在同样的肯定句结构中使用过去式。",
      stem: "Complete with the past tense of see: We ___ a film at school last Friday.",
      answer: "saw",
      explanation: "last Friday 指向过去。see 的过去式为 saw。",
    },
    derived: {
      title: "把过去时肯定句改为否定句",
      knowledge: "一般过去时的否定结构",
      response: "long",
      teachingUse: "从填写不规则过去式进到改写否定句，检查学生能否在 did 后还原动词。",
      stem: "Rewrite this sentence in the negative. Keep the time expression: We went to the school library yesterday.",
      answer: "We did not go to the school library yesterday. / We didn’t go to the school library yesterday.",
      explanation: "用 did not 或 didn’t 表示过去时的否定得 2 分，使用原形 go 得 2 分，保留 yesterday 及原句其余信息得 1 分。",
    },
  },
  "hs-physics-10-q4": {
    variant: {
      workbenchId: "hs-physics-10-q4-w142-5",
      teachingUse: "让学生独立求合力并与原题对照，发现质量和合力同比变化时，加速度可以相同。",
      stem: "质量 5 kg 的物体在水平面受向右 20 N 拉力、向左 5 N 摩擦力，求加速度大小及方向。",
      answer: "3 m/s²，方向向右",
      explanation: "合力大小为 15 N、向右，除以质量得到加速度。 因此答案为 3 m/s²，方向向右。",
    },
    derived: {
      title: "判断撤去拉力后的运动",
      knowledge: "牛顿第二定律与速度变化",
      teachingUse: "撤去原有拉力，要求先更新受力再推算速度，辨析速度方向与加速度方向。",
      stem: "质量 2 kg 的物体在水平面上以 4 m/s 向右滑动，此刻撤去向右的拉力。滑动摩擦力大小保持 2 N，忽略空气阻力。求刚撤去拉力时的加速度及 1 s 后的速度，并说明物体是否立即改向。",
      answer: "加速度为 1 m/s²，向左。1 s 后速度为 3 m/s，向右。物体不会立即改向。",
      explanation: "水平方向只剩向左的摩擦力，取向右为正，a = −2 ÷ 2 = −1 m/s²（2 分）。1 s 后 v = 4 − 1 = 3 m/s（2 分），加速度向左只使向右的速度减小，速度仍为正（1 分）。",
    },
  },
  "hs-history-11-q1": {
    variant: {
      title: "从另一组材料识别选官依据",
      teachingUse: "更换两段制度描述，继续练习提取两则材料直接给出的比较维度。",
      stem: "材料甲称地方长官根据乡里声望举荐人选，材料乙称主管官署依据统一的考核成绩录取人选。两则材料直接呈现的差异是",
      promptStartsAt: "两则材料",
      options: [
        { id: "A", content: "选拔人选所依据的标准" },
        { id: "B", content: "入选后的俸禄水平" },
        { id: "C", content: "选拔制度的起始年代" },
        { id: "D", content: "各地录取人数" },
      ],
      answer: "A",
      explanation: "材料并列给出乡里声望和统一考核成绩两种标准，未给出年代、俸禄或人数。",
    },
    derived: {
      title: "辨别制度变化与实际入仕结果",
      knowledge: "制度史材料的证明范围",
      response: "long",
      teachingUse: "沿用血缘与考试两则描述，进一步追问制度条文能否证明实际社会结果。",
      stem: "材料甲描述“主要依据血缘继承官位”，材料乙描述“通过规定考试选拔官员”。有同学说，乙制度一定让寒门子弟大量入仕。判断这两则材料能否单独证明该说法，并列出一种需要补充的史料。",
      promptStartsAt: "有同学",
      answer: "不能。材料说明选拔依据，但未给出不同家世者实际入仕的数量。可补查一段时期的录取及授官名录，并与可以核实的家庭背景资料对照。",
      explanation: "判断不能得 1 分，说明选拔规则不足以证明实际入仕规模得 2 分，提出能够核查出身及实际授官情况的资料得 2 分。",
    },
  },
  "hs-geography-12-q1": {
    variant: {
      workbenchId: "hs-geography-12-q1-w142-7",
      teachingUse: "更换降水量，继续练习由半球和降水集中月份判读降水的季节分布。",
      stem: "题设给出北半球某地：1 月降水 21 mm，7 月 280 mm，全年降水主要集中在 6—8 月。可直接判断",
      promptStartsAt: "可直接判断",
      options: [
        { id: "A", content: "冬季降水集中" },
        { id: "B", content: "全年降水均匀" },
        { id: "C", content: "全年没有降水" },
        { id: "D", content: "夏季降水集中" },
      ],
      answer: "D",
      explanation: "北半球的六月至八月属于夏季，结合集中月份判断，不能由两个数值推出全年总量或气候成因。 因此答案为 夏季降水集中。",
    },
    derived: {
      title: "跨半球比较降水季节",
      knowledge: "南北半球季节与降水资料对照",
      response: "long",
      teachingUse: "补充南半球资料，要求先把月份转成当地季节，再判断比较结果及证据边界。",
      stem: "甲地在北半球，降水主要集中在 6—8 月；乙地在南半球，降水主要集中在 12 月及次年 1—2 月。比较两地降水集中的季节。能否据此认定两地气候类型相同？若不能，请指出还需核对的一类资料。",
      promptStartsAt: "比较两地",
      answer: "两地降水都集中在当地夏季。仅凭降水集中月份，不能认定两地气候类型相同，还需比较各月平均气温等资料。",
      explanation: "正确换算甲、乙两地的当地季节各得 1 分，指出仅凭季节分布不能认定气候类型得 1 分，指出还需气温特征、全年降水总量等支持得 2 分。",
    },
  },
};

const moreByOriginal: Partial<Record<string, Record<RelatedPracticeMode, readonly PracticeContent[]>>> = {
  ...chemistryMorePractice, ...stemMorePractice, ...humanitiesMorePractice,
  "q-nine-351": { variant: probabilityPractice.variant.slice(1), derived: probabilityPractice.derived.slice(1) },
};

// The Gallery serves each simulated response independently so requests can be cancelled or retried.
export function practicePreviewResponses() {
  return Object.entries(practiceByOriginal).flatMap(([id, first]) =>
    (["variant", "derived"] as const).flatMap((mode) => {
      const more = moreByOriginal[id]?.[mode];
      if (!first || more?.length !== 5) throw new Error(`Incomplete practice preview: ${id} / ${mode}`);
      const items = [first[mode], ...more];
      return [1, 2].map((group) => ({
        key: `${id}@v1/${mode}/${group}`,
        items: items.slice((group - 1) * 3, group * 3),
      }));
    }));
}
