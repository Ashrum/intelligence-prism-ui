"use client";

import { CodeBlock } from "./code-block.js";
import { Copy } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Button } from "../../coss/button.js";
import type { AgentToolCall } from "../agent-contract.js";

export type ToolPayloadField = Readonly<{ label: string; value: string | number }>;
type Payload = NonNullable<AgentToolCall["input"]>;

function describe(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return `${value.length} 项`;
  if (typeof value === "object") return `${Object.keys(value as object).length} 个字段`;
  return String(value);
}

function payloadView(payload: Payload, fields: readonly ToolPayloadField[] | undefined) {
  const { text } = payload;
  let json: unknown;
  try {
    json = JSON.parse(text, (_key: string, val: unknown, ctx?: { source?: string }) =>
      typeof val === "number" && !Number.isSafeInteger(val) ? ctx?.source ?? "见原始数据" : val);
  } catch { /* Streaming fragments and non-JSON messages are valid input. */ }
  const structured = json != null && typeof json === "object";
  const rows = fields ?? (structured && !Array.isArray(json)
    ? Object.entries(json as object).map(([label, value]) => ({ label, value: describe(value) })) : undefined);
  const fallback = structured ? describe(json) : payload.state === "partial" && /^[\s]*[\[{]/u.test(text)
    ? "正在接收数据…" : text;
  // Preserve exact wire bytes on copy, including big numeric literals. Never reserialize via JS Number.
  return { rows, fallback, structured };
}

/** Only called after JSON validation. Retains escaped strings, numeric tokens, duplicate keys and key order. */
function indentJson(text: string) {
  const tokens = text.match(/"(?:\\.|[^"\\])*"|[^\s,:{}\[\]"]+|[:,{}\[\]]/gu) ?? [];
  let depth = 0, result = "";
  const line = () => "\n" + "  ".repeat(Math.min(depth, 16));
  tokens.forEach((token, i) => {
    if (token === "{" || token === "[") { depth++; result += token; if (!["}", "]"].includes(tokens[i + 1] ?? "")) result += line(); }
    else if (token === "}" || token === "]") { depth--; if (!["{", "["].includes(tokens[i - 1] ?? "")) result += line(); result += token; }
    else if (token === ",") result += token + line();
    else if (token === ":") result += ": ";
    else result += token;
  });
  return result;
}

export function ToolPayload({ label, value, fields }: { label: string; value: Payload; fields?: readonly ToolPayloadField[] }) {
  const [raw, setRaw] = useState(false);
  const [notice, setNotice] = useState("");
  const { rows, fallback, structured } = useMemo(() => payloadView(value, fields), [value, fields]);
  const formatted = useMemo(() => raw && structured ? indentJson(value.text) : value.text, [raw, structured, value.text]);
  const section = value.state === "partial" ? label + " · 接收中" : label;
  let readable: ReactNode = <p className="m-0 whitespace-pre-wrap wrap-anywhere">{fallback}</p>;
  if (rows?.length) readable = <dl className="m-0 grid min-w-0 grid-cols-[minmax(3rem,max-content)_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1">
    {rows.map(({ label: key, value: val }, i) => <div key={i} className="contents">
      <dt className="max-w-28 wrap-anywhere text-muted-foreground">{key}</dt>
      <dd className="m-0 min-w-0 wrap-anywhere font-medium text-foreground">{val}</dd>
    </div>)}
  </dl>;
  return <section data-slot="ai-tool-payload" aria-label={label} className="grid min-w-0 gap-1 text-ui-hint">
    <div className="flex flex-wrap items-center justify-between gap-x-2">
      <span className="font-medium text-muted-foreground">{section}</span>
      <div className="flex items-center gap-1">
        <Button type="button" size="xs" variant="ghost" aria-label={label + "原始数据"} aria-pressed={raw}
          onClick={() => { setRaw(!raw); setNotice(""); }}>{raw ? "可读视图" : "原始数据"}</Button>
        <Button type="button" size="icon-xs" variant="ghost" aria-label={"复制" + label + "原始数据"}
          onClick={async () => {
            try { await navigator.clipboard.writeText(value.text); setNotice("已复制"); }
            catch { setRaw(true); setNotice("无法自动复制，请选中原文复制。"); }
          }}><Copy aria-hidden="true" className="size-3.5" /></Button>
      </div>
    </div>
    {raw ? <CodeBlock code={formatted} streaming={value.state === "partial"} lineNumbers={structured}
      className="m-0 text-foreground" /> : <div className="min-w-0 rounded-md bg-muted px-3 py-2 text-foreground">{readable}</div>}
    {notice && <span role="status" className="text-muted-foreground">{notice}</span>}
  </section>;
}
