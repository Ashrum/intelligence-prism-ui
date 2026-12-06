import { createElement, Fragment, type ReactNode } from "react"
import { renderChemistryText } from "./question-chemistry-text"

export function bankTextRenderer(subject: string): (text: string) => ReactNode {
  if (subject === "数学") return renderBankMathText
  if (subject === "化学") return renderChemistryText
  return String
}

// Adapted from the Workbench question-text-model.ts and question-text.tsx.
type MathAtom =
  | { type: "mi" | "mn" | "mo"; value: string }
  | { type: "mrow"; children: MathAtom[] }
  | { type: "msup"; base: MathAtom; exponent: string }

type TextPart = { type: "text" | "blank"; text: string } | { type: "math"; text: string; atoms: MathAtom[] }

function parseExampleMath(text: string): MathAtom[] | null {
  const hasOperator = /[=≠<>≤≥+−±×÷-]/.test(text)
  if (!hasOperator && !/[a-zαβγθλμπΔω]/.test(text)) return null
  if (!/[A-Za-zαβγθλμπΔω0-9]/.test(text)) return null
  if (/[A-Za-z]{3}/.test(text) || (!hasOperator && /[A-Za-zαβγθλμπΔω]{2}/.test(text))) return null

  const compact = text.replace(/\s+/g, "")
  const tokens = compact.match(/\d+(?:\.\d+)?|[A-Za-zαβγθλμπΔω]|[()+\-−±×÷=≠<>≤≥²³,/]/g) ?? []
  if (tokens.join("") !== compact) return null

  const root: MathAtom[] = []
  const stack = [root]
  for (const token of tokens) {
    if (token === "(") {
      stack.push([{ type: "mo", value: "(" }])
      continue
    }
    if (token === ")") {
      if (stack.length === 1) return null
      const children = stack.pop()!
      children.push({ type: "mo", value: ")" })
      stack.at(-1)!.push({ type: "mrow", children })
      continue
    }
    const current = stack.at(-1)!
    if (token === "," && stack.length === 1) return null
    if (token === "²" || token === "³") {
      const base = current.pop()
      if (!base || base.type === "mo") return null
      current.push({ type: "msup", base, exponent: token === "²" ? "2" : "3" })
      continue
    }
    const type = /^[A-Za-zαβγθλμπΔω]$/.test(token) ? "mi" : /^\d/.test(token) ? "mn" : "mo"
    current.push({ type, value: token })
  }

  return stack.length === 1 ? root : null
}

function questionTextParts(text: string): TextPart[] {
  const parts: TextPart[] = []
  let cursor = 0

  function appendPlain(value: string) {
    let start = 0
    for (const match of value.matchAll(/[\u3400-\u9fff]{0,4}_{3,}[。；，,.]?/g)) {
      if (match.index > start) parts.push({ type: "text", text: value.slice(start, match.index) })
      parts.push({ type: "blank", text: match[0] })
      start = match.index + match[0].length
    }
    if (start < value.length) parts.push({ type: "text", text: value.slice(start) })
  }

  function appendMath(start: number, end: number) {
    const candidate = text.slice(start, end)
    const value = candidate.trim()
    const atoms = parseExampleMath(value)
    if (!atoms) return
    const position = start + candidate.indexOf(value)
    appendPlain(text.slice(cursor, position))
    parts.push({ type: "math", text: value, atoms })
    cursor = position + value.length
  }

  // Keep unsupported exponents and subscripts together so the whole expression can fall back to text.
  for (const match of text.matchAll(/[A-Za-zαβγθλμπΔω0-9(−±-](?:[A-Za-zαβγθλμπΔω0-9 \t()+\-−±×÷=≠<>≤≥²³,^/₀-₉⁰¹⁴-⁹⁺⁻]|(?<=\d)\.(?=\d))*/g)) {
    let start = match.index
    let depth = 0
    for (const mark of match[0].matchAll(/[(),]/g)) {
      if (mark[0] === "(") depth++
      else if (mark[0] === ")") depth = Math.max(0, depth - 1)
      else if (depth === 0) {
        const comma = match.index + mark.index
        appendMath(start, comma)
        start = comma + 1
      }
    }
    appendMath(start, match.index + match[0].length)
  }

  appendPlain(text.slice(cursor))
  return parts
}

function renderAtom(atom: MathAtom, key: number): ReactNode {
  if (atom.type === "msup") {
    return createElement("msup", { key }, renderAtom(atom.base, 0), createElement("mn", null, atom.exponent))
  }
  if (atom.type === "mrow") {
    return createElement("mrow", { key }, atom.children.map(renderAtom))
  }
  return createElement(atom.type, { key }, atom.value)
}

/** Display the formula syntax used by math bank samples while preserving the original text. */
export function renderBankMathText(text: string): ReactNode {
  return questionTextParts(text).map((part, key) => {
    if (part.type === "math") {
      return createElement(
        "math",
        { key, display: "inline", "aria-label": part.text, className: "[font-family:var(--ole-typography-font-family-math)]" },
        createElement("mrow", null, part.atoms.map(renderAtom)),
      )
    }
    if (part.type === "blank") return <span key={key} className="whitespace-nowrap">{part.text}</span>
    return <Fragment key={key}>{part.text}</Fragment>
  })
}
