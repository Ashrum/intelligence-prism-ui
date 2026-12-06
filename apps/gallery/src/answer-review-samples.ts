import mathWrong from "./fixtures/answer-review/math-wrong.webp";
import mathWrongDetail from "./fixtures/answer-review/math-wrong-detail.webp";
import mathFull from "./fixtures/answer-review/math-full.webp";
import mathFullDetail from "./fixtures/answer-review/math-full-detail.webp";
import chemistryWrong from "./fixtures/answer-review/chemistry-wrong.webp";
import chemistryWrongDetail from "./fixtures/answer-review/chemistry-wrong-detail.webp";
import chemistryFull from "./fixtures/answer-review/chemistry-full.webp";
import chemistryFullDetail from "./fixtures/answer-review/chemistry-full-detail.webp";

export type AnswerReviewSubject = "math" | "chemistry";

export interface AnswerReviewResponse {
  image: string;
  lines: readonly string[];
  detail: {
    image: string;
    label: string;
    region: { x: number; y: number; width: number; height: number };
  };
}

export interface AnswerReviewSample {
  subject: string;
  number: number;
  title: string;
  prompt: string;
  wrong: AnswerReviewResponse;
  full: AnswerReviewResponse;
}

// Anonymous synthetic answer crops shared by the rubric and classroom comparison specimens.
export const answerReviewSamples: Readonly<Record<AnswerReviewSubject, AnswerReviewSample>> = {
  math: {
    subject: "数学", number: 12, title: "三角形的面积",
    prompt: "在平面直角坐标系中，A(−2, 1)、B(4, 1)、C(1, 5)。求三角形 ABC 的面积，写出计算过程。",
    wrong: {
      image: mathWrong,
      lines: ["AB = 4 − (−2) = 6", "AB ∥ x 轴，高 h = 5 − 1 = 4", "S = ½ × 6 × 4 = 10"],
      detail: { image: mathWrongDetail, label: "面积计算的最后一步", region: { x: 0.04230769, y: 0.68493151, width: 0.57019231, height: 0.22739726 } },
    },
    full: {
      image: mathFull,
      lines: ["AB = 4 − (−2) = 6", "AB ∥ x 轴，高 h = 5 − 1 = 4", "S = ½ × 6 × 4 = 12"],
      detail: { image: mathFullDetail, label: "面积计算的最后一步", region: { x: 0.04230769, y: 0.68493151, width: 0.57019231, height: 0.22739726 } },
    },
  },
  chemistry: {
    subject: "化学", number: 16, title: "沉淀反应与对照实验",
    prompt: "向碳酸钠溶液中滴加氯化钙溶液。写出实验现象和化学方程式，并设计一组对照，排除“加液本身导致浑浊”的解释。",
    wrong: {
      image: chemistryWrong,
      lines: ["产生白色沉淀。", "Na₂CO₃ + CaCl₂ = CaCO₃↓ + 2NaCl", "另取等量同浓度的碳酸钠溶液，", "再加入等体积的氯化钙溶液。", "若仍浑浊，就说明是加了氯化钙造成的。"],
      detail: { image: chemistryWrongDetail, label: "对照所加液体与判断依据", region: { x: 0.03365385, y: 0.62231760, width: 0.93269231, height: 0.33905579 } },
    },
    full: {
      image: chemistryFull,
      lines: ["产生白色沉淀。", "Na₂CO₃ + CaCl₂ = CaCO₃↓ + 2NaCl", "另取等量同浓度的碳酸钠溶液，", "加入等体积蒸馏水。若对照仍澄清，", "而实验组出现白色沉淀，即可排除加液的影响。"],
      detail: { image: chemistryFullDetail, label: "对照所加液体与判断依据", region: { x: 0.03365385, y: 0.62231760, width: 0.93269231, height: 0.33905579 } },
    },
  },
};
