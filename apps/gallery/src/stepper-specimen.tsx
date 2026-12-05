import { Button, Checkbox, Field, FieldLabel, Fieldset, FieldsetLegend, Input, Stepper, type StepperState, type StepperStep } from "@ole/ui";
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { specimenHref } from "./gallery-routes";
import "./stepper-specimen.css";

const stepLabels = {
  info: "考试信息",
  scope: "考试范围",
  confirm: "确认创建",
};
type StepId = keyof typeof stepLabels;

const examClasses = [
  { id: "g9-1", label: "九年级（1）班" },
  { id: "g9-2", label: "九年级（2）班" },
  { id: "g9-3", label: "九年级（3）班" },
] as const;
type ClassId = (typeof examClasses)[number]["id"];
const conflictingClass = "g9-3";
const presets = ["horizontal", "vertical", "revisit", "pending", "error"] as const;
type Preset = (typeof presets)[number];

const initialClasses: Record<Preset, ClassId[]> = {
  horizontal: [],
  vertical: ["g9-1"],
  revisit: ["g9-1", "g9-2"],
  pending: ["g9-1"],
  error: ["g9-1", conflictingClass],
};

function ExamSteps({ preset }: { preset: Preset }) {
  const [step, setStep] = useState<StepId>(preset === "revisit" ? "confirm" : "scope");
  const [name, setName] = useState("九年级数学单元测验");
  const [classes, setClasses] = useState(initialClasses[preset]);
  const [infoState, setInfoState] = useState<StepperState>("done");
  const [scopeState, setScopeState] = useState<StepperState>(
    preset === "revisit" ? "done" : preset === "error" ? "error" : "upcoming",
  );
  const id = useId();
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const firstClass = useRef<HTMLButtonElement>(null);
  const conflictedClass = useRef<HTMLButtonElement>(null);
  const focusAfterUpdate = useRef<"heading" | "class" | null>(null);
  const validation = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checking = scopeState === "pending";
  const hasConflict = classes.includes(conflictingClass);
  const scopeError = hasConflict ? "九年级（3）班同一时段已有考试，请取消选择该班级。" : "请至少选择一个参加班级。";
  const errorClass = hasConflict ? conflictingClass : examClasses[0].id;

  useEffect(() => () => {
    if (validation.current !== null) clearTimeout(validation.current);
  }, []);

  useLayoutEffect(() => {
    if (focusAfterUpdate.current === "heading") stepHeading.current?.focus();
    if (focusAfterUpdate.current === "class") (hasConflict ? conflictedClass : firstClass).current?.focus();
    focusAfterUpdate.current = null;
  }, [step, scopeState, hasConflict]);

  const steps: StepperStep[] = [
    { id: "info", label: stepLabels.info, state: infoState, selectable: !checking },
    {
      id: "scope",
      label: stepLabels.scope,
      description: scopeState === "upcoming" && classes.length > 0 ? "待校验" : undefined,
      state: scopeState,
      selectable: !checking && infoState === "done",
    },
    { id: "confirm", label: stepLabels.confirm, selectable: !checking && scopeState === "done" },
  ];

  function go(next: StepId) {
    focusAfterUpdate.current = "heading";
    setStep(next);
  }

  function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (validation.current !== null || step === "confirm") return;
    if (step === "info") {
      if (!name.trim()) {
        setInfoState("error");
        nameInput.current?.focus();
        return;
      }
      setInfoState("done");
      go("scope");
      return;
    }
    setScopeState("pending");
    validation.current = setTimeout(() => {
      validation.current = null;
      if (classes.length === 0 || hasConflict) {
        focusAfterUpdate.current = "class";
        setScopeState("error");
        return;
      }
      setScopeState("done");
      go("confirm");
    }, 850);
  }

  const orientation = preset === "vertical" ? "vertical" : "horizontal";

  return (
    <section
      aria-label="考试创建步骤条"
      data-stage-specimen=""
      data-stepper-specimen={preset}
      className="mx-auto grid w-full min-w-0 max-w-2xl gap-4 rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground"
    >
      <header className="grid min-w-0 gap-1">
        <h3 className="wrap-anywhere text-item-title font-semibold">{name.trim() || "未命名考试"}</h3>
        <p className="text-ui-meta text-muted-foreground">数学 · 九年级</p>
      </header>
      <div className="stepper-specimen-body grid min-w-0 gap-4" data-orientation={orientation}>
        <Stepper
          label="考试创建步骤"
          steps={steps}
          value={step}
          orientation={orientation}
          onValueChange={(next) => {
            if (Object.hasOwn(stepLabels, next)) go(next as StepId);
          }}
        />
        <form noValidate aria-labelledby={`${id}-step`} aria-busy={checking || undefined} onSubmit={advance}
          className="grid min-w-0 content-start gap-3 border-t border-border pt-4">
          <h4 id={`${id}-step`} tabIndex={-1} ref={stepHeading}
            className="text-ui-action font-semibold focus-visible:outline-2 focus-visible:outline-ring">
            {stepLabels[step]}
          </h4>
          {step === "info" && (
            <Field invalid={infoState === "error"}>
              <FieldLabel htmlFor={`${id}-name`}>考试名称</FieldLabel>
              <Input
                ref={nameInput}
                id={`${id}-name`}
                value={name}
                required
                aria-describedby={infoState === "error" ? `${id}-name-error` : undefined}
                onChange={(event) => {
                  setName(event.target.value);
                  setInfoState("upcoming");
                  setScopeState("upcoming");
                }}
              />
              {infoState === "error" && (
                <p id={`${id}-name-error`} role="alert" className="text-ui-meta text-destructive-foreground">请填写考试名称。</p>
              )}
            </Field>
          )}
          {step === "scope" && (
            <Fieldset className="grid gap-1" aria-describedby={scopeState === "error" ? `${id}-scope-error` : undefined}>
              <FieldsetLegend>参加班级</FieldsetLegend>
              {examClasses.map(({ id: classId, label }) => {
                const invalid = scopeState === "error" && classId === errorClass;
                return (
                  <Field key={classId}>
                    <FieldLabel className="min-h-7 w-fit">
                      <Checkbox
                        ref={classId === conflictingClass ? conflictedClass : classId === examClasses[0].id ? firstClass : undefined}
                        checked={classes.includes(classId)}
                        disabled={checking}
                        aria-invalid={invalid || undefined}
                        aria-describedby={invalid ? `${id}-scope-error` : undefined}
                        onCheckedChange={(checked) => {
                          setClasses((current) => checked ? [...current, classId] : current.filter((entry) => entry !== classId));
                          setScopeState("upcoming");
                        }}
                      />
                      {label}
                    </FieldLabel>
                  </Field>
                );
              })}
              {scopeState === "error" && (
                <p id={`${id}-scope-error`} role="alert" className="text-ui-meta text-destructive-foreground">{scopeError}</p>
              )}
            </Fieldset>
          )}
          {step === "confirm" && (
            <dl className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-ui-body">
              <dt className="text-muted-foreground">考试名称</dt><dd className="wrap-anywhere">{name.trim()}</dd>
              <dt className="text-muted-foreground">参加班级</dt>
              <dd className="wrap-anywhere">{examClasses.filter(({ id: classId }) => classes.includes(classId)).map(({ label }) => label).join("、")}</dd>
            </dl>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {step !== "info" && (
              <Button size="sm" variant="outline" disabled={checking} onClick={() => go(step === "confirm" ? "scope" : "info")}>
                上一步
              </Button>
            )}
            {step !== "confirm" && (
              <Button type="submit" size="sm" loading={checking}>{step === "info" ? "下一步" : "校验并继续"}</Button>
            )}
          </div>
        </form>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-2 border-t border-border pt-2">
        <p role="status" className={checking ? "text-ui-meta text-muted-foreground" : "sr-only"}>
          {checking ? "正在校验班级的考试时间…" : ""}
        </p>
        <Button size="sm" variant="link" className="ms-auto px-0" render={<a href={specimenHref("exam-stepper", "")} />}>
          查看完整考试创建向导
        </Button>
      </div>
    </section>
  );
}

export default function StepperSpecimen({ state }: { state: string }) {
  const preset = presets.find((candidate) => candidate === state) ?? "horizontal";
  return <ExamSteps key={preset} preset={preset} />;
}
