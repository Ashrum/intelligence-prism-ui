import type { ReactNode } from "react";
import type { BankQuestionPart } from "./question-bank-examples";

const listLabels = {
  stem: "题目小问",
  solution: "分问答案与解析",
  answer: "分问答案",
  explanation: "分问解析",
} as const;

export function QuestionParts({ parts, display, format }: {
  parts: readonly BankQuestionPart[];
  display: keyof typeof listLabels;
  format: (text: string) => ReactNode;
}) {
  return (
    <ol role="list" aria-label={listLabels[display]} className={display === "solution" ? "grid gap-3" : display === "stem" ? "grid gap-2" : "grid gap-1"}>
      {parts.map((part, index) => (
        <li key={index} className="grid min-w-0 grid-cols-[max-content_minmax(0,1fr)] items-baseline gap-x-2">
          <span className="text-muted-foreground tabular-nums">({index + 1})</span>
          <div className="grid min-w-0 gap-0.5 whitespace-pre-wrap wrap-anywhere">
            {display === "stem" && <p className="font-normal">{format(part.stem)}</p>}
            {(display === "solution" || display === "answer") && <p className="question-answer-value">
              {display === "solution" && <span className="sr-only">参考答案：</span>}{format(part.answer)}
            </p>}
            {(display === "solution" || display === "explanation") && <p className="question-explanation">
              {display === "solution" && <span className="sr-only">解析：</span>}{format(part.explanation)}
            </p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
