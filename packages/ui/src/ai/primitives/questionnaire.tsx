"use client";

import { Check } from "lucide-react";
import { useLayoutEffect, useId, useRef, useState } from "react";
import { readable, type ProjectionAccess } from "./access.js";
import { cn } from "../../cn.js";
import { Button } from "../../coss/button.js";
import { CheckboxPrimitive } from "../../coss/checkbox.js";
import { Input } from "../../coss/input.js";
import { RadioPrimitive, RadioGroup } from "../../coss/radio-group.js";

export interface QuestionnaireItem {
  name: string;
  title: string;
  description?: string;
  choices?: readonly { value: string; label: string; description?: string; disabled?: boolean }[];
  multiple?: boolean;
  input?: { label: string; placeholder?: string };
  required?: boolean;
}

export type QuestionnaireAnswer =
  | { choices: readonly string[]; text?: string; skipped?: false }
  | { skipped: true };
export type QuestionnaireAnswers = Readonly<Record<string, QuestionnaireAnswer>>;

export interface QuestionnaireValue {
  item: string;
  answers: QuestionnaireAnswers;
}

export interface QuestionnaireProps extends ProjectionAccess {
  /** Opt in when replacing a live composer. Change scopeKey when the conversation or question set changes. */
  autoFocus?: boolean;
  /** Host-owned focus destination after a confirmed submission, cancel, topic change or removal. */
  restoreFocus?: () => HTMLElement | null;
  onCancel?: () => void;
  /** Called after a successful acknowledgement, while this scope still owns the interaction. */
  onConfirmed?: () => void;
  onConfirmError?: (error: unknown) => void;
  items: readonly QuestionnaireItem[];
  value: QuestionnaireValue;
  /** Draft updates only. Keep business lookups and submission behind onConfirm. */
  onChange: (value: QuestionnaireValue) => void;
  /** A returned promise locks the draft until settlement. Reject or resolve false to retain it. */
  onConfirm: ((answers: QuestionnaireAnswers) => void) |
    ((answers: QuestionnaireAnswers) => boolean | Promise<void | boolean>);
  onNewTopic?: () => void;
  cancelLabel?: string;
  confirmLabel?: string;
  disabled?: boolean;
  className?: string;
}

// Only confirm answers that still belong to visible items and available choices.
function answerFor(item: QuestionnaireItem, answer?: QuestionnaireAnswer): QuestionnaireAnswer {
  if (answer?.skipped && !item.required) return { skipped: true };
  const choices = (item.choices ?? []).filter(choice =>
    !choice.disabled && !answer?.skipped && answer?.choices?.includes(choice.value)).map(choice => choice.value);
  const text = item.input && !answer?.skipped ? answer?.text : undefined;
  const selected = item.multiple ? choices : choices.slice(0, 1);
  return text && (item.multiple || !selected.length) ? { choices: selected, text } : { choices: selected };
}

function answered(value: QuestionnaireAnswer) {
  return value.skipped || value.choices.length > 0 || Boolean(value.text?.trim());
}

export function Questionnaire(props: QuestionnaireProps) {
  if (!readable(props) || !props.items.some(item => item.name === props.value.item)) return null;
  return <QuestionSession key={props.scopeKey} {...props} />;
}

function QuestionSession({ items, value, onChange, onConfirm, onNewTopic, onCancel, autoFocus,
  onConfirmed, onConfirmError, restoreFocus, cancelLabel = "取消", confirmLabel = "确认", disabled: locked, className }: QuestionnaireProps) {
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);

  const previous = useRef(autoFocus ? undefined : value.item);
  const submitting = useRef<symbol | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState<symbol>();
  const owned = useRef(false);
  const disabled = locked || pending;
  const index = items.findIndex(item => item.name === value.item);
  const current = items[index]!;
  const callbacks = useRef({ onConfirmed, onConfirmError, restoreFocus });
  useLayoutEffect(() => {
    callbacks.current = { onConfirmed, onConfirmError, restoreFocus };
  });
  useLayoutEffect(() => {
    const panel = heading.current?.closest("section");
    return () => {
      if (!panel || !owned.current || !callbacks.current.restoreFocus) return;
      const doc = panel.ownerDocument;
      if (doc.activeElement !== doc.body && !panel.contains(doc.activeElement)) return;
      queueMicrotask(() => {
        if (doc.activeElement === doc.body) callbacks.current.restoreFocus?.()?.focus({ preventScroll: true });
      });
    };
  }, []);
  useLayoutEffect(() => {
    if (previous.current !== value.item) heading.current?.focus({ preventScroll: true });
    previous.current = value.item;
    setPending(false);
    setFailed(undefined);
    return () => { submitting.current = null; };
  }, [value.item]);
  useLayoutEffect(() => {
    if (!failed || disabled) return;
    const field = heading.current?.closest('[data-slot="questionnaire-item"]')
      ?.querySelector<HTMLElement>('input:not([type="hidden"]):enabled, [role="radio"]:not([aria-disabled="true"]), [role="checkbox"]:not([aria-disabled="true"])');
    (field ?? heading.current)?.focus({ preventScroll: true });
  }, [failed, disabled]);

  const { name, title, description, choices = [], multiple, input, required } = current;
  const answer = answerFor(current, value.answers[name]);
  const selected = answer.skipped ? [] : answer.choices;
  const text = answer.skipped ? "" : answer.text ?? "";
  const next = items[index + 1];
  const back = items[index - 1];

  function change(updated: QuestionnaireAnswer, item = name) {
    if (disabled || submitting.current) return;
    setFailed(undefined);
    onChange({ item, answers: { ...value.answers, [name]: updated } });
  }

  async function advance() {
    if (disabled || submitting.current || !answered(answer)) return;
    setFailed(undefined);
    if (next) {
      onChange({ ...value, item: next.name });
      return;
    }
    const answers = Object.fromEntries(items.map(item => [item.name, answerFor(item, value.answers[item.name])]));
    const missing = items.find(item => !answered(answers[item.name]!));
    if (missing) {
      onChange({ ...value, item: missing.name });
      return;
    }
    const request = Symbol();
    submitting.current = request;
    setPending(true);
    try {
      const accepted: unknown = await onConfirm(answers);
      if (submitting.current !== request) return;
      if (accepted === false) throw new Error("未确认");
    } catch (error) {
      if (submitting.current === request) {
        setFailed(request);
        callbacks.current.onConfirmError?.(error);
      }
      return;
    } finally {
      if (submitting.current === request) {
        submitting.current = null;
        setPending(false);
      }
    }
    if (heading.current?.isConnected) callbacks.current.onConfirmed?.();
  }

  function leave(action: () => void) {
    if (disabled || submitting.current) return;
    // The legacy single-exit handler owns its reset. With explicit cancel the host
    // has opted into two distinct exits and must not carry drafts between them.
    if (onCancel) onChange({ item: items[0]!.name, answers: {} });
    action();
  }

  const options = choices.map(choice => {
    const checked = selected.includes(choice.value);
    const blocked = disabled || choice.disabled;
    const row = cn("flex min-h-11 min-w-0 items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition-colors",
      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none",
      blocked ? "cursor-not-allowed text-disabled-foreground" : "cursor-pointer hover:bg-muted",
      checked ? "border-primary bg-muted" : "border-input");
    const content = <>
      <span aria-hidden="true" data-slot="questionnaire-choice-indicator"
        className={cn("mt-0.5 grid size-4 shrink-0 place-items-center border",
          multiple ? "rounded" : "rounded-full", checked ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card")}>
        {multiple ? <CheckboxPrimitive.Indicator><Check className="size-3.5" /></CheckboxPrimitive.Indicator>
          : <RadioPrimitive.Indicator className="size-2 rounded-full bg-current" />}
      </span>
      <span className="grid min-w-0 gap-0.5 wrap-anywhere">
        <span className="font-medium">{choice.label}</span>
        {choice.description && <span className="text-muted-foreground">{choice.description}</span>}
      </span>
    </>;
    return multiple
      ? <CheckboxPrimitive.Root key={choice.value} data-slot="questionnaire-choice" className={row}
          checked={checked} disabled={blocked} onCheckedChange={on => change({
            choices: on ? [...selected, choice.value] : selected.filter(id => id !== choice.value), text,
          })}>{content}</CheckboxPrimitive.Root>
      : <RadioPrimitive.Root key={choice.value} data-slot="questionnaire-choice" className={row}
          value={choice.value} disabled={blocked}>{content}</RadioPrimitive.Root>;
  });

  return <section data-slot="ai-questionnaire" aria-busy={pending || undefined}
    onFocusCapture={() => { owned.current = true; }}
    onBlurCapture={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) owned.current = false; }}
    onKeyDown={event => {
      if (event.key !== "Enter") return;
      event.stopPropagation();
      if (event.target instanceof HTMLInputElement && !event.nativeEvent.isComposing) event.preventDefault();
    }} aria-labelledby={titleId} className={cn("flex w-full min-w-0 flex-col gap-4 text-foreground", className)}>
    <div role="status" data-slot="questionnaire-progress" className="text-xs font-medium text-muted-foreground tabular-nums">
      第 {index + 1} / {items.length} 题 · {required ? "必答" : answer.skipped ? "已跳过" : "可跳过"}
    </div>
    <div key={name} data-slot="questionnaire-item" className="flex min-w-0 flex-col gap-4">
      <div className="grid gap-1 wrap-anywhere">
        <h3 ref={heading} tabIndex={-1} id={titleId} className="text-base leading-snug font-medium outline-none">{title}</h3>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {options.length > 0 && (multiple
        ? <div role="group" aria-labelledby={titleId} className="grid min-w-0 gap-2">{options}</div>
        : <RadioGroup aria-labelledby={titleId} value={selected[0] ?? null} disabled={disabled}
            onValueChange={id => change({ choices: [String(id)] })} className="gap-2">{options}</RadioGroup>)}
      {input && <label className="grid min-w-0 gap-1.5 text-sm">
        <span>{input.label}</span>
        <Input value={text} placeholder={input.placeholder} disabled={disabled}
          onChange={event => change({ choices: multiple ? selected : [], text: event.target.value })} />
      </label>}
    </div>
    {failed && <p role="alert" className="text-sm text-destructive-foreground">提交未确认，请核对后重试。</p>}
    <div data-slot="questionnaire-actions" className="flex flex-wrap items-center justify-end gap-2">
      {onNewTopic && <Button type="button" size="sm" variant="ghost" disabled={disabled} onClick={() => leave(onNewTopic)}>{onCancel ? "另起话题" : cancelLabel}</Button>}
      {back && <Button type="button" size="sm" variant="outline" disabled={disabled}
        onClick={() => onChange({ ...value, item: back.name })}>上一题</Button>}
      {!required && <Button type="button" size="sm" variant="ghost" disabled={disabled}
        onClick={() => change({ skipped: true }, next?.name)}>跳过</Button>}
      {onCancel && <Button type="button" size="sm" variant="ghost" disabled={disabled} onClick={() => leave(onCancel)}>{cancelLabel}</Button>}
      <Button type="button" size="sm" disabled={disabled || !answered(answer)} onClick={advance}>
        {next ? "下一题" : confirmLabel}
      </Button>
    </div>
  </section>;
}
