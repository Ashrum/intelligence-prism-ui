"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "../coss/button.js";
import { Stepper, type StepperProps } from "./stepper.js";

export type FormWizardStatus = "idle" | "validating" | "saving" | "completing";
export type FormWizardError = { ok: false; message: string; fieldName?: string };
export type FormWizardValidationResult = true | { ok: true } | FormWizardError;
export interface FormWizardActionContext { signal: AbortSignal }

interface FormWizardStepContext<Values> {
  values: Values;
  setValues: (next: Values | ((current: Values) => Values), stepId?: string) => void;
  error?: FormWizardError;
  status: FormWizardStatus;
}

export interface FormWizardStep<Values> {
  id: string;
  label: string;
  description?: string;
  render: (context: FormWizardStepContext<Values>) => ReactNode;
  validate?: (values: Values, context: FormWizardActionContext) =>
    FormWizardValidationResult | Promise<FormWizardValidationResult>;
}

type WizardValues<Values> =
  | { values: Values; defaultValues?: Values }
  | { values?: never; defaultValues: Values };

export type FormWizardProps<Values> = WizardValues<Values> & {
  steps: readonly FormWizardStep<Values>[];
  label: string;
  step?: string;
  defaultStep?: string;
  onStepChange?: (step: string) => void;
  onValuesChange?: (values: Values) => void;
  onSaveDraft?: (values: Values, context: FormWizardActionContext) => void | Promise<void>;
  onComplete?: (values: Values, context: FormWizardActionContext) => void | Promise<void>;
  /** Prevent returning to earlier steps while the host reconciles a submitted operation. */
  navigationLocked?: boolean;
  orientation?: StepperProps["orientation"];
  completeLabel?: string;
};

interface Operation {
  controller: AbortController;
  status: Exclude<FormWizardStatus, "idle">;
}

function failureMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message || fallback : fallback;
}

export function FormWizard<Values>({
  steps, label, step, defaultStep, onStepChange, values: controlledValues, defaultValues,
  onValuesChange, onSaveDraft, onComplete, navigationLocked = false, orientation, completeLabel = "完成",
}: FormWizardProps<Values>) {
  const firstStep = steps[0]?.id;
  const [internalStep, setInternalStep] = useState(defaultStep ?? firstStep);
  const [internalValues, setInternalValues] = useState<Values>(
    (controlledValues ?? defaultValues) as Values,
  );
  const values = controlledValues !== undefined ? controlledValues : internalValues;
  const requestedStep = step ?? internalStep;
  const [completed, setCompleted] = useState(() => new Set(
    steps.slice(0, Math.max(0, steps.findIndex((entry) => entry.id === requestedStep))).map((entry) => entry.id),
  ));
  const firstIncomplete = steps.findIndex((entry) => !completed.has(entry.id));
  const requestedIndex = steps.findIndex((entry) => entry.id === requestedStep);
  const activeIndex = firstIncomplete < 0 ? requestedIndex : Math.min(requestedIndex, firstIncomplete);
  const active = steps[activeIndex];
  const [status, setStatus] = useState<FormWizardStatus>("idle");
  const [error, setError] = useState<FormWizardError>();
  const [draftSaved, setDraftSaved] = useState(false);
  const operation = useRef<Operation | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const errorSummary = useRef<HTMLParagraphElement>(null);
  const lastValues = useRef(values);
  const lastStep = useRef(requestedStep);
  const ownValues = useRef<{ values: Values } | null>(null);

  function abortValidation() {
    if (operation.current?.status !== "validating") return;
    operation.current.controller.abort();
    operation.current = null;
    setStatus("idle");
  }

  function invalidateFrom(index: number) {
    setCompleted((previous) => {
      const next = new Set(previous);
      for (const current of steps.slice(Math.max(index, 0))) next.delete(current.id);
      return next;
    });
  }

  useLayoutEffect(() => () => {
    operation.current?.controller.abort();
    operation.current = null;
  }, []);

  useLayoutEffect(() => {
    if (!Object.is(lastValues.current, values)) {
      lastValues.current = values;
      if (ownValues.current && Object.is(ownValues.current.values, values)) {
        ownValues.current = null;
      } else {
        abortValidation();
        invalidateFrom(0);
        setError(undefined);
        setDraftSaved(false);
      }
    }
    ownValues.current = null;
    if (lastStep.current !== requestedStep) {
      lastStep.current = requestedStep;
      abortValidation();
      setError(undefined);
    }
  });

  useLayoutEffect(() => {
    if (!error) return;
    const candidates = panel.current?.querySelectorAll<HTMLElement>("[name], [data-field-name]");
    const control = error.fieldName && Array.from(candidates ?? []).find((element) =>
      (element.getAttribute("data-field-name") ?? element.getAttribute("name")) === error.fieldName
      && element.matches("input:not([type=hidden]),button,select,textarea,[tabindex]")
      && !element.matches(":disabled,[aria-disabled=true]") && element.getClientRects().length > 0);
    if (control) {
      control.focus();
      if (control.ownerDocument.activeElement === control) return;
    }
    errorSummary.current?.focus();
  }, [error]);

  function changeStep(id: string) {
    if (id === active?.id) return;
    if (step === undefined) setInternalStep(id);
    onStepChange?.(id);
  }

  function visit(id: string) {
    if (navigationLocked || !completed.has(id)
      || operation.current?.status === "saving" || operation.current?.status === "completing") return;
    abortValidation();
    setError(undefined);
    changeStep(id);
  }

  function changeValues(next: Values | ((current: Values) => Values), from = active?.id) {
    if (navigationLocked || operation.current?.status === "saving" || operation.current?.status === "completing") return;
    const previous = ownValues.current ? ownValues.current.values : values;
    const updated = typeof next === "function" ? (next as (current: Values) => Values)(previous) : next;
    if (Object.is(previous, updated)) return;
    abortValidation();
    setError(undefined);
    setDraftSaved(false);
    invalidateFrom(steps.findIndex((entry) => entry.id === from));
    ownValues.current = { values: updated };
    if (controlledValues === undefined) setInternalValues(updated);
    onValuesChange?.(updated);
  }

  function begin(nextStatus: Operation["status"]) {
    if (operation.current) return undefined;
    const next = { controller: new AbortController(), status: nextStatus };
    operation.current = next;
    setStatus(nextStatus);
    setError(undefined);
    setDraftSaved(false);
    return next;
  }

  function current(action: Operation) {
    return action === operation.current && !action.controller.signal.aborted;
  }

  function finish(action: Operation) {
    if (!current(action)) return;
    operation.current = null;
    setStatus("idle");
  }

  async function advance() {
    if (!active) return;
    const action = begin("validating");
    if (!action) return;
    const context = { signal: action.controller.signal };
    try {
      const result = await active.validate?.(values, context) ?? true;
      if (!current(action)) return;
      if (result !== true && !result.ok) {
        setError(result);
        return;
      }
      const next = steps[activeIndex + 1];
      if (next) {
        setCompleted((previous) => new Set(previous).add(active.id));
        finish(action);
        changeStep(next.id);
      } else if (onComplete) {
        action.status = "completing";
        setStatus("completing");
        await onComplete(values, context);
        if (current(action)) setCompleted((previous) => new Set(previous).add(active.id));
      }
    } catch (cause) {
      if (current(action)) setError({ ok: false, message: failureMessage(cause, "操作失败，请重试") });
    } finally {
      finish(action);
    }
  }

  async function save() {
    if (!onSaveDraft) return;
    const action = begin("saving");
    if (!action) return;
    try {
      await onSaveDraft(values, { signal: action.controller.signal });
      if (current(action)) setDraftSaved(true);
    } catch (cause) {
      if (current(action)) setError({ ok: false, message: failureMessage(cause, "未保存草稿，请重试") });
    } finally {
      finish(action);
    }
  }

  if (!active) return null;
  const previous = steps[activeIndex - 1];
  const last = activeIndex === steps.length - 1;
  const busy = status !== "idle";
  const fieldsLocked = navigationLocked || status === "saving" || status === "completing";
  return (
    <form className="grid min-w-0 gap-4" data-slot="form-wizard" data-status={status}
      aria-label={label} noValidate onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!last || onComplete) void advance();
      }}>
      <Stepper label={label} orientation={orientation} value={active.id} onValueChange={visit}
        steps={steps.map(({ id, label, description }) => ({
          id, label, description,
          state: id === active.id && error ? "error" : id === active.id && busy ? "pending"
            : completed.has(id) ? "done" : "upcoming",
          selectable: !fieldsLocked && completed.has(id),
        }))} />
      <div ref={panel} data-slot="form-wizard-step" data-step={active.id}>
        <fieldset className="m-0 min-w-0 border-0 p-0" disabled={fieldsLocked}>
          {active.render({ values, setValues: changeValues, status, error })}
        </fieldset>
      </div>
      {error && <p ref={errorSummary} tabIndex={-1} role="alert"
        className="text-sm text-error-foreground focus-visible:outline-ring">{error.message}</p>}
      {draftSaved && <p role="status" className="text-ui-meta text-muted-foreground">草稿已保存</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!navigationLocked && onSaveDraft && <Button variant="outline" disabled={busy} loading={status === "saving"}
          onClick={() => void save()}>保存草稿</Button>}
        <div className="ms-auto flex flex-wrap gap-2">
          {!navigationLocked && previous && <Button variant="ghost" disabled={fieldsLocked}
            onClick={() => visit(previous.id)}>上一步</Button>}
          {(!last || onComplete) && <Button type="submit" disabled={busy}
            loading={status === "validating" || status === "completing"}>{last ? completeLabel : "下一步"}</Button>}
        </div>
      </div>
    </form>
  );
}
