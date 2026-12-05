"use client";

import { useId, useState } from "react";
import {
  Badge, Button, Checkbox, DatePicker, Field, FieldError, FieldLabel, Fieldset, FieldsetLegend,
  FormWizard, Input, Select, SelectItem, SelectPopup, SelectTrigger, SelectValue, Stepper,
  formatDatePickerValue,
  type FormWizardActionContext, type FormWizardError, type FormWizardStep, type FormWizardValidationResult,
} from "@ole/ui";
import { Copy } from "@ole/ui/icons";

export type ExamWizardStepId = "info" | "scope" | "confirm";
export interface ExamWizardSubject { id: string; label: string }
export interface ExamWizardClass {
  id: string;
  label: string;
  studentCount: number;
  subjectIds?: readonly string[];
}
export interface ExamWizardValues {
  name: string;
  subjectId: string;
  date: Date | undefined;
  classIds: readonly string[];
  durationMinutes: number | undefined;
}
export interface ExamWizardOperation { operationId: string; values: ExamWizardValues }
export interface ExamWizardReceipt { id: string }
export type ExamWizardCreateResult =
  | { status: "accepted"; receipt: ExamWizardReceipt }
  | { status: "unknown" | "unreceived" | "rejected"; message?: string };

type ExamWizardOperationHandler = (operation: ExamWizardOperation, context: FormWizardActionContext) =>
  ExamWizardCreateResult | Promise<ExamWizardCreateResult>;

export interface ExamWizardPresetProps {
  subjects: readonly ExamWizardSubject[];
  classes: readonly ExamWizardClass[];
  defaultValues?: Partial<ExamWizardValues>;
  defaultStep?: ExamWizardStepId;
  /** The host retains this ID across retries and reloads for the same pending request. */
  operationId: string;
  /** Restores the original request and enters reconciliation without issuing a create call. */
  initialOperation?: ExamWizardOperation;
  initialReceipt?: ExamWizardReceipt;
  onCreate: ExamWizardOperationHandler;
  onLookup: ExamWizardOperationHandler;
  onValuesChange?: (values: ExamWizardValues) => void;
  onSaveDraft?: (values: ExamWizardValues, context: FormWizardActionContext) => void | Promise<void>;
  validateStep?: (step: ExamWizardStepId, values: ExamWizardValues, context: FormWizardActionContext) =>
    FormWizardValidationResult | Promise<FormWizardValidationResult>;
}

const steps = [
  { id: "info", label: "考试信息" },
  { id: "scope", label: "考试范围" },
  { id: "confirm", label: "确认创建" },
] as const;

interface Pending {
  mode: "unknown" | "retry";
  operation: ExamWizardOperation;
}

function snapshot(values: ExamWizardValues): ExamWizardValues {
  return { ...values, classIds: [...values.classIds], date: values.date && new Date(values.date.getTime()) };
}

function initialValues(values?: Partial<ExamWizardValues>): ExamWizardValues {
  return snapshot({
    name: "", subjectId: "", classIds: [], date: undefined, durationMinutes: undefined, ...values,
  });
}

function fieldError(fieldName: string, message: string): FormWizardError {
  return { ok: false, fieldName, message };
}

function classesForSubject(classes: readonly ExamWizardClass[], subject: string) {
  return classes.filter((entry) => entry.subjectIds === undefined || entry.subjectIds.includes(subject));
}

function validateInfo(values: ExamWizardValues, subjects: readonly ExamWizardSubject[]) {
  if (!values.name.trim()) return fieldError("name", "请输入考试名称");
  if (!subjects.some((entry) => entry.id === values.subjectId)) return fieldError("subjectId", "请选择学科");
  if (!values.date || !Number.isFinite(values.date.getTime())) return fieldError("date", "请选择考试日期");
}

function validateScope(values: ExamWizardValues, classes: readonly ExamWizardClass[]) {
  const available = classesForSubject(classes, values.subjectId);
  if (!values.classIds.length || values.classIds.some((id) => !available.some((entry) => entry.id === id))) {
    return fieldError("classIds", "请选择至少一个参考班级");
  }
  if (values.durationMinutes === undefined || !Number.isInteger(values.durationMinutes) || values.durationMinutes < 1) {
    return fieldError("durationMinutes", "请输入有效的考试时长");
  }
}

function Summary({ values, subjects, classes }: {
  values: ExamWizardValues; subjects: readonly ExamWizardSubject[]; classes: readonly ExamWizardClass[];
}) {
  const selected = classes.filter((entry) => values.classIds.includes(entry.id));
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-ui-body break-words">
      <dt className="text-muted-foreground">考试名称</dt><dd>{values.name}</dd>
      <dt className="text-muted-foreground">学科与日期</dt>
      <dd className="tabular-nums">{subjects.find((entry) => entry.id === values.subjectId)?.label} · {formatDatePickerValue(values.date)}</dd>
      <dt className="text-muted-foreground">参考班级</dt>
      <dd className="flex flex-wrap gap-1.5">
        {selected.map((entry) => <Badge key={entry.id} variant="secondary">{entry.label}</Badge>)}
        <Badge variant="secondary" className="tabular-nums">预计 {selected.reduce((total, entry) => total + entry.studentCount, 0)} 人</Badge>
      </dd>
      <dt className="text-muted-foreground">考试时长</dt><dd className="tabular-nums">{values.durationMinutes} 分钟</dd>
    </dl>
  );
}

function Receipt({ receipt }: { receipt: ExamWizardReceipt }) {
  const [copyStatus, setCopyStatus] = useState("");
  return (
    <div className="grid min-w-0 gap-4" data-slot="exam-wizard-receipt">
      <Stepper steps={steps.map((step) => ({ ...step, state: "done" }))} value="confirm" label="创建考试步骤" />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-success-border bg-success p-3 text-success-foreground">
        <div className="min-w-0" role="status" aria-live="polite">
          <p className="font-medium">考试已创建</p>
          <p className="wrap-anywhere text-ui-meta tabular-nums">回执单号 {receipt.id}</p>
        </div>
        <Button variant="outline" size="sm" onClick={async () => {
          try {
            await navigator.clipboard.writeText(receipt.id);
            setCopyStatus("已复制单号");
          } catch {
            setCopyStatus("无法自动复制，请选择回执单号");
          }
        }}><Copy />复制单号</Button>
      </div>
      {copyStatus && <p role="status" className="text-ui-meta text-muted-foreground">{copyStatus}</p>}
    </div>
  );
}

export function ExamWizardPreset({
  subjects, classes, defaultValues, defaultStep, operationId, initialOperation, initialReceipt,
  onCreate, onLookup, onValuesChange, onSaveDraft, validateStep,
}: ExamWizardPresetProps) {
  const classesId = useId();
  const [receipt, setReceipt] = useState(initialReceipt);
  const [pending, setPending] = useState<Pending | undefined>(() => initialOperation && ({
    mode: "unknown", operation: { operationId: initialOperation.operationId, values: snapshot(initialOperation.values) },
  }));
  if (receipt) return <Receipt receipt={receipt} />;

  function validation(id: ExamWizardStepId, values: ExamWizardValues, context: FormWizardActionContext) {
    if (id === "confirm" && pending) return true;
    let invalid: FormWizardError | undefined;
    if (id !== "scope") invalid = validateInfo(values, subjects);
    if (!invalid && id !== "info") invalid = validateScope(values, classes);
    return invalid ?? validateStep?.(id, values, context) ?? true;
  }

  async function complete(values: ExamWizardValues, context: FormWizardActionContext) {
    if (!pending && !operationId.trim()) throw new Error("创建考试前需要有效的操作单号");
    const original = pending?.operation ?? { operationId, values: snapshot(values) };
    const request = { operationId: original.operationId, values: snapshot(original.values) };
    const isLookup = pending?.mode === "unknown";
    let result: ExamWizardCreateResult;
    try {
      result = await (isLookup ? onLookup : onCreate)(request, context);
    } catch {
      result = { status: "unknown" };
    }
    if (context.signal.aborted) return;
    if (result.status === "accepted") {
      setReceipt({ ...result.receipt });
      return;
    }
    if (result.status === "unreceived" && isLookup) {
      setPending({ mode: "retry", operation: original });
      return;
    }
    if (result.status === "rejected" && !isLookup) {
      setPending(undefined);
      throw new Error(result.message || "创建考试失败，请重试");
    }
    setPending({ mode: "unknown", operation: original });
    throw new Error(result.message || "创建结果待确认，请核对原单");
  }

  const wizardSteps: FormWizardStep<ExamWizardValues>[] = [
    {
      ...steps[0],
      validate: (values, context) => validation("info", values, context),
      render: ({ values, setValues, error }) => (
        <div className="grid min-w-0 gap-3">
          <Field name="name" invalid={error?.fieldName === "name"} className="w-full">
            <FieldLabel>考试名称</FieldLabel>
            <Input value={values.name} placeholder="输入考试名称" onChange={(e) => {
              setValues((current) => ({ ...current, name: e.target.value }));
            }} required />
            <FieldError match={error?.fieldName === "name"}>{error?.message}</FieldError>
          </Field>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <Field name="subjectId" invalid={error?.fieldName === "subjectId"}>
              <FieldLabel>学科</FieldLabel>
              <Select
                value={values.subjectId || null}
                items={subjects.map(({ id, label }) => ({ value: id, label }))}
                onValueChange={(subjectId) => {
                  const id = subjectId ?? "";
                  const allowed = classesForSubject(classes, id);
                  setValues((current) => ({
                    ...current, subjectId: id,
                    classIds: current.classIds.filter((classId) => allowed.some((entry) => entry.id === classId)),
                  }));
                }}
              >
                <SelectTrigger data-field-name="subjectId" className="min-w-0">
                  <SelectValue placeholder="选择学科" />
                </SelectTrigger>
                <SelectPopup alignItemWithTrigger={false}>
                  {subjects.map((entry) => <SelectItem value={entry.id} key={entry.id}>{entry.label}</SelectItem>)}
                </SelectPopup>
              </Select>
              <FieldError match={error?.fieldName === "subjectId"}>{error?.message}</FieldError>
            </Field>
            <Field name="date" invalid={error?.fieldName === "date"}>
              <FieldLabel>考试日期</FieldLabel>
              <DatePicker className="w-full" value={values.date}
                onValueChange={(date) => setValues((current) => ({ ...current, date }))} />
              <FieldError match={error?.fieldName === "date"}>{error?.message}</FieldError>
            </Field>
          </div>
        </div>
      ),
    },
    {
      ...steps[1],
      validate: (values, context) => validation("scope", values, context),
      render: ({ values, setValues, error }) => (
        <div className="grid min-w-0 gap-3">
          <Fieldset className="grid min-w-0 gap-1.5 border-0 p-0" aria-describedby={error?.fieldName === "classIds" ? classesId : undefined}>
            <FieldsetLegend className="mb-1">参考班级</FieldsetLegend>
            {classesForSubject(classes, values.subjectId).map((entry) => (
              <label key={entry.id} className="flex min-h-(--ole-control-height-md) min-w-0 items-center gap-2 rounded-md border border-border px-2.5 text-ui-body hover:bg-accent">
                <Checkbox data-field-name="classIds" aria-describedby={error?.fieldName === "classIds" ? classesId : undefined}
                  aria-invalid={error?.fieldName === "classIds" || undefined} checked={values.classIds.includes(entry.id)}
                  onCheckedChange={(checked) => setValues((current) => ({
                    ...current,
                    classIds: checked ? [...current.classIds, entry.id] : current.classIds.filter((id) => id !== entry.id),
                  }))}
                />
                <span className="min-w-0">{entry.label}</span>
                <span className="ms-auto text-ui-meta text-muted-foreground tabular-nums">{entry.studentCount} 人</span>
              </label>
            ))}
            {error?.fieldName === "classIds" && <p id={classesId} className="text-ui-hint text-error-foreground">{error.message}</p>}
          </Fieldset>
          <Field name="durationMinutes" invalid={error?.fieldName === "durationMinutes"}>
            <FieldLabel>考试时长（分钟）</FieldLabel>
            <Input type="number" min={1} step={1} inputMode="numeric" value={values.durationMinutes ?? ""}
              onChange={(event) => {
                const duration = event.currentTarget.valueAsNumber;
                setValues((current) => ({ ...current, durationMinutes: Number.isFinite(duration) ? duration : undefined }));
              }}
            />
            <FieldError match={error?.fieldName === "durationMinutes"}>{error?.message}</FieldError>
          </Field>
        </div>
      ),
    },
    {
      ...steps[2],
      validate: (values, context) => validation("confirm", values, context),
      render: ({ values }) => (
        <div className="grid gap-3">
          <Summary values={pending?.operation.values ?? values} subjects={subjects} classes={classes} />
          {pending?.mode === "unknown" && <p className="text-ui-meta text-muted-foreground">创建结果待确认。请先核对原单。</p>}
          {pending?.mode === "retry" && <p role="status" className="text-ui-meta text-muted-foreground">原单尚未受理，可以用同一单号重试。</p>}
        </div>
      ),
    },
  ];

  return (
    <FormWizard
      label="创建考试"
      steps={wizardSteps}
      defaultValues={initialValues(initialOperation?.values ?? defaultValues)}
      defaultStep={initialOperation ? "confirm" : defaultStep}
      onValuesChange={onValuesChange}
      onSaveDraft={onSaveDraft}
      onComplete={complete}
      navigationLocked={!!pending}
      completeLabel={pending?.mode === "unknown" ? "核对原单" : pending?.mode === "retry" ? "重试创建" : "确认创建"}
    />
  );
}
