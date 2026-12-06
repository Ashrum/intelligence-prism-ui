import type { BankQuestion } from "./question-bank-examples";
import type { PracticeContent, RelatedPracticeMode } from "./question-related-examples";
import previewUrls from "virtual:question-practice-previews";

const kindByResponse = { single: "单选题", fill: "填空题", long: "解答题" };

function practiceQuestion(original: BankQuestion, mode: RelatedPracticeMode, content: PracticeContent, index: number) {
  const { workbenchId, teachingUse, response = original.response, title = original.title, knowledge = original.knowledge,
    stem, parts, promptStartsAt, options, answer, explanation } = content;
  const question: BankQuestion = {
    id: workbenchId ?? `gallery-${original.id}-${original.version}-${mode}${index === 0 ? "" : `-${index + 1}`}`,
    version: "v1",
    subject: original.subject,
    source: workbenchId ? "本校教研组 · OLE 原创题目" : "画廊自编 · 本地练习样例",
    chapter: original.chapter,
    kind: kindByResponse[response],
    difficulty: mode === "derived" ? "巩固" : original.difficulty,
    points: mode === "derived" && response === "long" ? 5 : original.points,
    title,
    knowledge,
    response,
    stem,
    parts,
    promptStartsAt,
    diagram: content.diagram,
    options,
    answer,
    explanation,
  };
  return { question, teachingUse };
}

export type PracticeCandidate = ReturnType<typeof practiceQuestion>;

export async function loadPracticeGroup(original: BankQuestion, mode: RelatedPracticeMode, group: number, signal: AbortSignal) {
  const url = previewUrls[`${original.id}@${original.version}/${mode}/${group}`];
  if (!url) throw new Error("此版本没有配套练习。");
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("练习样例暂时不可用。");
  const items: PracticeContent[] = await response.json();
  if (!Array.isArray(items) || items.length !== 3) throw new Error("本组练习不完整。");
  return items.map((item, offset) => practiceQuestion(original, mode, item, (group - 1) * 3 + offset));
}
