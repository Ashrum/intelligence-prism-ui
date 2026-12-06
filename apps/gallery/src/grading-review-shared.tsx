import { Field, FieldDescription, FieldError, FieldLabel, Input } from "@ole/ui";
import type { Ref } from "react";

export type GradingObject = { id: string; version: string; label: string };
export type GradingDraft<Score = string> = { session: number; originalScore: number; score: Score; reason: string };
export type GradingChange<Points = never> =
  | { kind: "saved"; score: number; originalScore: number; reason: string; points?: Points }
  | { kind: "withdrawn"; score: number; previousId: number };
export type GradingEvent<Points = never> = GradingChange<Points> & {
  id: number; object: GradingObject; actor: string; recordedAt: string;
};

export const sampleReviewer = "演示教师";
export const gradingTime = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "medium" });

export function newGradingDraft<Score>(session: number, originalScore: number, score: Score): GradingDraft<Score> {
  return { session, originalScore, score, reason: "" };
}

export function appendGradingChange<Points>(history: GradingEvent<Points>[], object: GradingObject, event: GradingChange<Points>): GradingEvent<Points>[] {
  return [...history, { ...event, id: history.length + 1, object, actor: sampleReviewer, recordedAt: new Date().toISOString() }];
}

export function gradingWithdrawal<Points>(history: GradingEvent<Points>[], object: GradingObject, receiptId: number): GradingChange<Points> | undefined {
  const receipt = history.at(-1);
  if (receipt?.kind !== "saved" || receipt.id !== receiptId || receipt.object.id !== object.id || receipt.object.version !== object.version) return;
  return { kind: "withdrawn", score: receipt.originalScore, previousId: receipt.id };
}

export function checkScore(rawScore: string, maximumScore: number, step?: number): { score: number } | { error: string } {
  const value = rawScore.trim().replace(/^−/, "-");
  if (!value) return { error: "请输入分数。" };
  const score = Number(value);
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) || !Number.isFinite(score)) {
    return { error: "请输入有效的数字。" };
  }
  if (score < 0 || score > maximumScore) return { error: `分数须在 0 至 ${maximumScore} 分之间。` };
  if (step !== undefined && !Number.isInteger(score / step)) return { error: `请按 ${step} 分为步长给分。` };
  return { score };
}

export function ReviewScoreField({ label, value, error, onChange, inputRef, maximumScore, step }: {
  label: string;
  value: string;
  error: string | undefined;
  onChange: (score: string) => void;
  inputRef?: Ref<HTMLInputElement>;
  maximumScore: number;
  step?: number;
}) {
  return <Field invalid={!!error} className="w-full">
    <FieldLabel>{label}</FieldLabel>
    <Input ref={inputRef} inputMode="decimal" required className="tabular-nums" data-review-score=""
      value={value} onChange={(event) => onChange(event.target.value)} />
    <FieldDescription className="tabular-nums">请输入 0 至 {maximumScore} 分{step === undefined ? "。" : `，以 ${step} 分为步长。`}</FieldDescription>
    {error && <FieldError match role="alert" className="tabular-nums">{error}</FieldError>}
  </Field>;
}
