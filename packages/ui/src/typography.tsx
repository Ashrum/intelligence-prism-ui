import { Check, Copy } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "./cn.js";

export type CodeIdVariant = "inline" | "pill" | "subtle" | "plain";
export type CodeIdSize = "xs" | "sm" | "md" | "lg";

export interface CodeIdProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  children: ReactNode;
  /** Visual container treatment. */
  variant?: CodeIdVariant;
  /** Type scale size. */
  size?: CodeIdSize;
  /** Show an inline one-click copy button. */
  copyable?: boolean;
  /** Explicit text copied to clipboard; defaults to stringified children. */
  copyValue?: string;
  /** Accessible label for the copy button. */
  copyLabel?: string;
}

const codeIdSizeClasses: Record<CodeIdSize, string> = {
  xs: "text-[11px] leading-[1.35] tracking-[0.02em]",
  sm: "text-xs leading-[1.4] tracking-[0.02em]",
  md: "text-sm leading-[1.45] tracking-[0.015em]",
  lg: "text-base leading-[1.45] tracking-[0.015em] font-medium",
};

const codeIdVariantClasses: Record<CodeIdVariant, string> = {
  inline: "rounded-md border border-border/70 bg-muted/55 px-1.5 py-0.5 text-foreground",
  pill: "rounded-full border border-border bg-card px-2.5 py-0.5 text-foreground shadow-2xs",
  subtle: "rounded-md bg-muted/45 px-1.5 py-0.5 text-muted-foreground",
  plain: "text-foreground",
};

const slashedZeroStyle: CSSProperties = {
  fontVariantNumeric: "tabular-nums slashed-zero",
  fontFeatureSettings: '"tnum" 1, "zero" 1',
};

/**
 * Anti-confusable monospace identifier (`Geist Mono` + slashed zero `0`).
 * Distinguishes `0/O`, `1/l/I`, `2/Z`, and `5/S` for exam codes, student IDs,
 * question numbers, and invite tokens.
 */
export function CodeId({
  children,
  variant = "inline",
  size = "sm",
  copyable = false,
  copyValue,
  copyLabel = "复制编号",
  className,
  style,
  ...props
}: CodeIdProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  const handleCopy = useCallback(async () => {
    const text = copyValue ?? (typeof children === "string" || typeof children === "number" ? String(children) : "");
    if (!text || typeof navigator === "undefined" || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return;
    }
    setCopied(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 1500);
  }, [children, copyValue]);

  const codeEl = (
    <code
      data-slot="code-id"
      data-variant={variant}
      className={cn(
        "font-mono ole-slashed-zero inline-flex items-center align-baseline select-all",
        codeIdSizeClasses[size],
        !copyable && codeIdVariantClasses[variant],
        !copyable && className,
      )}
      style={{ ...slashedZeroStyle, ...style }}
      {...(!copyable ? props : {})}
    >
      {children}
    </code>
  );

  if (!copyable) return codeEl;

  return (
    <span
      data-slot="code-id-group"
      data-copied={copied ? "true" : undefined}
      className={cn(
        "inline-flex items-center gap-1.5 align-baseline",
        codeIdVariantClasses[variant],
        className,
      )}
      {...props}
    >
      {codeEl}
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "已复制" : copyLabel}
        title={copied ? "已复制" : copyLabel}
        className="inline-flex size-6 -my-1 -mr-1 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
      >
        {copied ? (
          <Check className="size-3 text-(--ole-accent-lime-ui)" aria-hidden="true" />
        ) : (
          <Copy className="size-3" aria-hidden="true" />
        )}
      </button>
    </span>
  );
}

export type NumericTextTone = "default" | "muted" | "positive" | "negative" | "accent";

export interface NumericTextProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  children: ReactNode;
  /** Optional trailing unit (e.g. "%", "分", "人"). */
  unit?: string;
  /** Use Geist Mono. Geist Sans is used when both mono and slashedZero are false. */
  mono?: boolean;
  /** Use slashed zero. Geist Mono draws it by default and uses OpenType `ss09` for plain zero. */
  slashedZero?: boolean;
  /** Semantic color tone for scores and deltas. */
  tone?: NumericTextTone;
}

const numericToneClasses: Record<NumericTextTone, string> = {
  default: "text-foreground",
  muted: "text-muted-foreground",
  positive: "text-(--ole-accent-lime-subtle-fg)",
  negative: "text-(--ole-accent-magenta-subtle-fg)",
  accent: "text-(--ole-accent-blue-subtle-fg)",
};

/**
 * Tabular numeric display (`tabular-nums`) for scores, counts, countdowns,
 * and aligned table columns. Prevents horizontal jitter during live updates.
 * The bundled Geist Mono has tabular digits and a default slashed zero. Its `ss09`
 * alternate selects plain zero. Geist Sans uses `tnum` for a plain tabular zero.
 * Neither bundle exposes `zero`, and Geist Sans's `ss09` slash does not combine
 * with `tnum`. A slashed-zero request therefore uses Geist Mono in either mode.
 */
export function NumericText({
  children,
  unit,
  mono = true,
  slashedZero = true,
  tone = "default",
  className,
  style,
  ...props
}: NumericTextProps) {
  const useMono = mono || slashedZero;
  const numericStyle: CSSProperties = slashedZero
    ? slashedZeroStyle
    : { fontVariantNumeric: "tabular-nums", fontFeatureSettings: mono ? '"tnum" 1, "ss09" 1' : '"tnum" 1' };

  return (
    <span
      data-slot="numeric-text"
      data-mono={useMono ? "true" : undefined}
      data-slashed-zero={slashedZero ? "true" : undefined}
      className={cn(
        "inline-flex items-baseline",
        useMono ? "font-mono" : "font-sans",
        slashedZero ? "ole-slashed-zero" : "ole-tabular-nums",
        numericToneClasses[tone],
        className,
      )}
      style={{ ...numericStyle, ...style }}
      {...props}
    >
      <span>{children}</span>
      {unit ? (
        <span className="ml-0.5 text-[0.82em] font-normal text-muted-foreground">{unit}</span>
      ) : null}
    </span>
  );
}
