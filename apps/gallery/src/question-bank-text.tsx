import { createElement, Fragment, type ReactNode } from "react";
import { renderChemistryText } from "./question-chemistry-text";
import { questionFormulaParts } from "./question-formula-parts";
import compiled from "./fixtures/classroom-question-math.json";

export function bankTextRenderer(subject: string): (text: string) => ReactNode {
  if (subject === "数学" || subject === "物理") return renderBankMathText;
  if (subject === "化学") return renderChemistryText;
  return String;
}

export function renderBankMathText(text: string): ReactNode {
  return questionFormulaParts(text).map((part, key) => {
    // Only committed Temml output can supply markup; an unknown/new input remains escaped text.
    if (part.formula && Object.hasOwn(compiled, part.text)) {
      return createElement("math", {
        key, display: "inline", "aria-label": part.text, "data-renderer": "temml",
        className: "[font-family:var(--ole-typography-font-family-math)]",
        dangerouslySetInnerHTML: { __html: compiled[part.text as keyof typeof compiled] },
      });
    }
    return part.blank ? <span key={key} className="whitespace-nowrap">{part.text}</span> : <Fragment key={key}>{part.text}</Fragment>;
  });
}
