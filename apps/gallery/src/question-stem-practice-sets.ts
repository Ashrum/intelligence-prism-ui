import type { PracticeContent, RelatedPracticeMode } from "./question-related-examples";

const optionLabels = ["A", "B", "C", "D"] as const;
const optionIndexes = [0, 1, 2, 3] as const;

function coefficientVariant(
  equation: string,
  choices: readonly [string, string, string, string],
  correctIndex: 0 | 1 | 2 | 3,
  teachingUse: string,
): PracticeContent {
  return {
    response: "single",
    stem: `方程 ${equation} 的二次项系数是多少？`,
    options: optionIndexes.map(index => ({ id: optionLabels[index], content: choices[index] })),
    answer: optionLabels[correctIndex],
    explanation: `找到含 x² 的项，它的系数为 ${choices[correctIndex]}。`,
    teachingUse,
  };
}

function degreeVariant(equation: string, answer: string, explanation: string, teachingUse: string): PracticeContent {
  return {
    response: "fill",
    stem: `若 ${equation} 是关于 x 的一元二次方程，实数 m 应满足什么条件？`,
    answer,
    explanation,
    teachingUse,
  };
}

function horizontalForceVariant(
  object: string,
  mass: number,
  pull: number,
  friction: number,
  direction: "左" | "右",
  teachingUse: string,
): PracticeContent {
  const opposite = direction === "左" ? "右" : "左";
  const resultant = pull - friction;
  const magnitude = Math.abs(resultant);
  const accelerationDirection = resultant > 0 ? direction : opposite;
  return {
    response: "long",
    stem: `质量为 ${mass} kg 的${object}正在水平面上向${direction}滑动，受到向${direction}的 ${pull} N 水平拉力和向${opposite}的 ${friction} N 滑动摩擦力。求此时加速度的大小与方向。`,
    answer: resultant === 0 ? "加速度为 0 m/s²，无方向。" : `${magnitude / mass} m/s²，方向向${accelerationDirection}。`,
    explanation: resultant === 0
      ? "两水平力大小相等、方向相反，合力为零。根据牛顿第二定律，加速度为零。"
      : `两力方向相反，合力的大小为 ${magnitude} N，方向向${accelerationDirection}。由牛顿第二定律，加速度大小为 ${magnitude} ÷ ${mass} = ${magnitude / mass} m/s²，方向与合力一致。`,
    teachingUse,
  };
}

// Five additional local fixtures per mode, following the first practice question.
export const stemMorePractice = {
  "q-nine-001": {
    variant: [
      coefficientVariant("−4x²+6x−3=0", ["4", "−4", "6", "−3"], 1, "把负号纳入系数，检查是否只取了数值大小。"),
      coefficientVariant("−2+7x−6x²=0", ["−6", "6", "7", "−2"], 0, "把平方项放到末尾，检查能否按次数定位。"),
      coefficientVariant("x²−9x+8=0", ["0", "−9", "8", "1"], 3, "检查能否识别未显式写出的系数 1。"),
      coefficientVariant("−x²−3x=0", ["1", "−1", "−3", "0"], 1, "在缺少常数项的方程中识别平方项的隐含系数。"),
      coefficientVariant("0.5x²+2x−4=0", ["2", "−4", "0.5", "5"], 2, "把系数换成小数，检验提取规则是否稳定。"),
    ],
    derived: [
      {
        title: "提取有符号的三个系数",
        response: "fill",
        stem: "将方程 −2x²+3x−8=0 写成 ax²+bx+c=0 的形式，按 a、b、c 的顺序填写三个系数。",
        answer: "−2，3，−8",
        explanation: "平方项、一次项、常数项依次是 −2x²、3x、−8，因此系数依次是 −2、3、−8。",
        teachingUse: "从辨认一个系数延伸到辨认三项，检查负号是否保留。",
      },
      {
        title: "移项后读取系数",
        response: "long",
        stem: "把 2x²+5=3x 化成 ax²+bx+c=0 的形式，并写出 a、b、c。",
        answer: "2x²−3x+5=0，a=2，b=−3，c=5。",
        explanation: "两边同减 3x，再按照平方项、一次项、常数项的顺序排列。",
        teachingUse: "先化成一般形式，再辨认移项后一次项的符号。",
      },
      {
        title: "展开后判断方程次数",
        response: "long",
        stem: "将 2x(x−1)=2x²+5x−14 化简，判断方程类型并求出 x。",
        answer: "一元一次方程，x=2。",
        explanation: "展开左边得 2x²−2x。等式两边的 2x² 抵消，得到 −2x=5x−14，所以 x=2。",
        teachingUse: "比较等式两边的平方项，检查能否根据整理结果判断次数。",
      },
      {
        title: "按目标系数确定参数",
        response: "long",
        stem: "将 x²+4x=1+kx² 写成左边按降幂排列、右边为零的形式，不对等式作整体倍乘。若 x² 的系数为 −2，求 k 并写出整理后的方程。",
        answer: "k=3，整理后为 −2x²+4x−1=0。",
        explanation: "将右边两项移到左边，得到 (1−k)x²+4x−1=0。令 1−k=−2，解得 k=3。",
        teachingUse: "从读取二次项系数反推参数，明确移项后的系数来源。",
      },
      {
        title: "按给定系数写方程",
        response: "fill",
        stem: "写出一般形式中的系数为 a=−3、b=0、c=4 的一元二次方程，省略零项。",
        answer: "−3x²+4=0",
        explanation: "平方项为 −3x²，常数项为 4。一次项系数为零，可以省略。",
        teachingUse: "把读取系数反过来练习构造方程，理解缺项对应零系数。",
      },
    ],
  },
  "q-nine-002": {
    variant: [
      degreeVariant("(m+4)x²−5x+2=0", "m≠−4", "二次项系数 m+4≠0，因此 m≠−4。", "换成加法形式，检查临界值的符号。"),
      degreeVariant("(2m−6)x²−x−9=0", "m≠3", "二次项系数 2m−6≠0，因此 m≠3。", "改变参数的倍数，检验是否解出了临界值。"),
      degreeVariant("(4−m)x²−2x+7=0", "m≠4", "二次项系数 4−m≠0，因此 m≠4。", "把参数放在减号后，复测同一个非零条件。"),
      degreeVariant("(m²−16)x²+4x−5=0", "m≠4 且 m≠−4", "m²−16=(m−4)(m+4)；二次项系数非零要求两个因式均非零。", "检查二次项系数有两个零点时，能否完整列出限制。"),
      degreeVariant("(−m−8)x²−x+6=0", "m≠−8", "令 −m−8=0 得到 m=−8，因此应排除 m=−8。", "在参数项与常数项都带负号时，复测非零条件。"),
    ],
    derived: [
      {
        title: "两项都消失时判断解集",
        response: "long",
        stem: "在 (m−2)x²+(m−2)x+1=0 中取 m=2。写出此时的等式，并判断实数 x 的解集。",
        answer: "等式为 1=0，无实数解。",
        explanation: "代入后，平方项与一次项的系数都为零，只剩下与 x 无关的矛盾等式。",
        teachingUse: "检查参数临界值下的一次项系数，辨识化为矛盾等式的情形。",
      },
      {
        title: "辨认参数临界值下的恒等式",
        response: "long",
        stem: "在 (m−2)x²+(m−2)x=0 中取 m=2。写出此时的等式，并判断实数 x 的解集。",
        answer: "等式为 0=0，解集为全体实数。",
        explanation: "代入后两项系数都变为零，所得等式对每个实数 x 都成立。",
        teachingUse: "把恒等情形与矛盾情形配对讲评，用代入检验解集。",
      },
      {
        title: "已知一个根，求参数和另一根",
        response: "long",
        stem: "已知 x=1 是 (m−2)x²+3x−1=0 的一个根。求 m，并求方程的另一根。",
        answer: "m=0，另一根为 x=1/2。",
        explanation: "代入 x=1 得到 (m−2)+3−1=0，即 m=0。方程可化为 2x²−3x+1=0，即 (2x−1)(x−1)=0。",
        teachingUse: "把已知根作为新条件，从参数判断过渡到求解方程。",
      },
      {
        title: "整理后再确定排除值",
        response: "long",
        stem: "要使 (m−2)x²+3x−1=2x² 是关于 x 的一元二次方程，实数 m 应满足什么条件？写出整理过程。",
        answer: "m≠4。",
        explanation: "右边的 2x² 移到左边合并后，得 (m−4)x²+3x−1=0，所以 m−4≠0。",
        teachingUse: "在等式两边都有平方项时，先合并同类项再判定参数。",
      },
      {
        title: "同时满足两个二次方程的条件",
        response: "fill",
        stem: "若 (m−2)x²+3x−1=0 和 (m+5)x²−2x+7=0 都是关于 x 的一元二次方程，实数 m 应满足什么条件？",
        answer: "m≠2 且 m≠−5",
        explanation: "两道方程各自的二次项系数都必须非零，分别排除 2 和 −5，再取两个条件的交集。",
        teachingUse: "给出两个并行约束，练习合并分别得到的参数限制。",
      },
    ],
  },
  "hs-physics-10-q4": {
    variant: [
      horizontalForceVariant("木块", 3, 12, 6, "右", "更换两力与质量，复测先求合力再求加速度。"),
      horizontalForceVariant("小物块", 4, 6, 14, "右", "给出已向右滑动的物体，使摩擦力大于拉力，检验加速度方向。"),
      horizontalForceVariant("滑块", 5, 10, 10, "左", "让两力大小相等，检查能否识别合力与加速度均为零。"),
      horizontalForceVariant("滑板", 2, 9, 1, "左", "把运动及拉力方向改为左，检验是否机械套用原题方向。"),
      horizontalForceVariant("小箱", 4, 9, 3, "右", "让合力大小与原题相同、质量不同，检查结果是否正确随质量变化。"),
    ],
    derived: [
      {
        title: "由加速度反求摩擦力",
        response: "long",
        stem: "质量为 3 kg 的小箱在水平面上向右滑动，水平方向只受向右的 11 N 拉力及滑动摩擦力。已知加速度大小为 2 m/s²、方向向右。求滑动摩擦力的大小及方向。",
        answer: "5 N，向左。",
        explanation: "合力大小为 3 × 2 = 6 N，方向向右。拉力为 11 N，滑动摩擦力与滑动方向相反，故大小为 11−6=5 N。",
        teachingUse: "把加速度改为已知量，反过来从合力求未知的单个力。",
      },
      {
        title: "确定维持匀速的拉力",
        response: "fill",
        stem: "物体在水平面上向右滑动，所受滑动摩擦力大小为 2 N，且无其他水平力。要让物体继续向右匀速运动，应施加多大的水平拉力，方向如何？",
        answer: "2 N，向右。",
        explanation: "匀速直线运动的加速度为零，水平拉力必须与向左的滑动摩擦力等大反向。",
        teachingUse: "从目标运动状态反推合力，再明确拉力的大小和方向。",
      },
      {
        title: "判断拉力与摩擦力同向的情形",
        response: "long",
        stem: "质量为 2 kg 的滑块正在水平面上向左滑动。此时受到向右的 8 N 水平拉力，滑动摩擦力大小为 2 N。求此时的水平合力及加速度的大小和方向。",
        answer: "合力 10 N，向右；加速度 5 m/s²，向右。",
        explanation: "滑块向左滑动，滑动摩擦力向右，与拉力同向。水平合力大小为 8+2=10 N，加速度大小为 10 ÷ 2 = 5 m/s²。",
        teachingUse: "给定与拉力相反的滑动方向，先判断摩擦力方向再合成。",
      },
      {
        title: "从受力推算滑行距离",
        response: "long",
        stem: "质量为 2 kg 的滑块在水平面上以 1 m/s 的初速度向右滑动，随后持续受到向右的 8 N 水平拉力和向左的 2 N 滑动摩擦力。求接下来 2 s 内滑块的位移大小及方向。",
        answer: "8 m，向右。",
        explanation: "水平合力为 6 N，向右，加速度为 3 m/s²，向右。以向右为正，2 s 内的位移由初速度项 1 × 2 = 2 m 和加速度项 3 × 2² ÷ 2 = 6 m 相加得到。",
        teachingUse: "把已求的加速度作为匀变速直线运动的条件，计算这段时间的位移。",
      },
      {
        title: "用两次测量求质量和摩擦力",
        response: "long",
        stem: "同一滑块在同一水平面上两次向右滑动，滑动摩擦力大小保持不变。第一次施加向右的 8 N 水平拉力，测得加速度为 2 m/s²；第二次施加向右的 14 N 水平拉力，测得加速度为 5 m/s²。两次加速度都向右。求滑块质量和滑动摩擦力的大小及方向。",
        answer: "质量为 2 kg；滑动摩擦力为 4 N，向左。",
        explanation: "取向右为正，两次分别得到 8−f=2m 和 14−f=5m。后式减前式得 6=3m，所以 m=2 kg。代入第一个式子得 f=4 N，摩擦力向左。",
        teachingUse: "对照两次实验，用合力变化消去恒定的滑动摩擦力。",
      },
    ],
  },
} satisfies Record<string, Record<RelatedPracticeMode, PracticeContent[]>>;
