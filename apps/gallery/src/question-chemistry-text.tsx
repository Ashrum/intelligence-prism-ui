import { Fragment, type ReactNode } from "react";

const subscript = "₀₁₂₃₄₅₆₇₈₉";
const superscript = "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻";
const baseline = "0123456789+−";
const formulaPattern = /(?<![A-Za-z])(?:(?:[A-Z][a-z]?[₀-₉]*|\((?:[A-Z][a-z]?[₀-₉]*)+\)[₀-₉]*)+(?:[=≡](?:[A-Z][a-z]?[₀-₉]*)+)*[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]*|e⁻)(?![A-Za-z])/g;
const scriptPattern = /[₀-₉⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/;

function renderFormula(formula: string, key: number): ReactNode {
  const parts = formula.split(/([₀-₉]+|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)/).filter(Boolean);
  const reading: string[] = [];
  const notation = parts.map((part, index) => {
    if (subscript.includes(part.charAt(0))) {
      const digits = Array.from(part, digit => baseline.charAt(subscript.indexOf(digit))).join("");
      reading.push(`下标 ${digits}`);
      return <sub key={index}>{digits}</sub>;
    }
    if (superscript.includes(part.charAt(0))) {
      const value = Array.from(part, digit => baseline.charAt(superscript.indexOf(digit))).join("");
      const sign = value.at(-1);
      reading.push(sign === "+" || sign === "−"
        ? `电荷${sign === "+" ? "正" : "负"} ${value.slice(0, -1) || "1"}`
        : `上标 ${value}`);
      return <sup key={index}>{value}</sup>;
    }
    reading.push(part.replaceAll("=", " 双键 ").replaceAll("≡", " 三键 "));
    return <Fragment key={index}>{part}</Fragment>;
  });
  return (
    <span key={key} role="math" aria-label={reading.join(" ")} className="whitespace-nowrap">
      <span aria-hidden="true">{notation}</span>
    </span>
  );
}

/** Render the Unicode scripts already present in Gallery chemistry fixtures. */
export function renderChemistryText(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(formulaPattern)) {
    const formula = match[0];
    if (!scriptPattern.test(formula)) continue;
    if (match.index > cursor) parts.push(text.slice(cursor, match.index));
    parts.push(renderFormula(formula, match.index));
    cursor = match.index + formula.length;
  }
  if (cursor === 0) return text;
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}
