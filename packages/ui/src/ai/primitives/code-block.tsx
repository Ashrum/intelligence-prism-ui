"use client";

import type { ReactNode } from "react";
import { cn } from "../../cn.js";
import { Button } from "../../coss/button.js";

export interface CodeBlockProps {
  code: string;
  language?: string;
  highlighted?: ReactNode;
  /** One-based source lines. Plain streaming text takes priority over stale highlighting. */
  lineNumbers?: boolean;
  changes?: Readonly<Record<number, "added" | "removed">>;
  streaming?: boolean;
  onCopy?: (code: string) => void;
  copyLabel?: string;
  className?: string;
}

export function CodeBlock({ code, language, highlighted, lineNumbers, changes, streaming, onCopy, copyLabel = "复制代码", className }: CodeBlockProps) {
  return (
    <figure data-slot="ai-code-block" className={cn("min-w-0 max-w-full overflow-hidden rounded-lg border border-border bg-muted", className)}>
      {(language || onCopy) && <figcaption className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-1.5 text-xs text-muted-foreground">
        {language && <span className="min-w-0 wrap-anywhere">{language}</span>}
        {onCopy && <Button type="button" size="xs" variant="ghost" className="ms-auto" onClick={() => onCopy(code)}>{copyLabel}</Button>}
      </figcaption>}
      <pre tabIndex={0} aria-busy={streaming} aria-label={language ? `${language} 代码` : "代码"}
        className="min-w-0 overflow-x-auto overscroll-x-contain px-3 py-2.5 font-mono text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
        <code>{!streaming && highlighted != null ? highlighted : !lineNumbers && !changes ? code :
          code.split("\n").map((line, index) => {
            const number = index + 1;
            const diff = changes?.[number];
            return <span key={number} data-change={diff} className={cn("block min-h-[1lh] min-w-full w-fit",
              diff === "added" && "bg-success text-success-text", diff === "removed" && "bg-error-surface text-error-foreground")}>
              {lineNumbers && <span aria-hidden="true" className="me-3 inline-block min-w-6 select-none text-end text-muted-foreground">{number}</span>}
              {changes && <span className="me-2 select-none">{diff === "added" ? "+" : diff === "removed" ? "−" : " "}</span>}{line}
            </span>;
          })}</code>
      </pre>
    </figure>
  );
}
