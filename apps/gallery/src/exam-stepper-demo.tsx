import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Button, Checkbox, Field, FieldLabel, Fieldset, FieldsetLegend, Input, Stepper, type StepperStep } from "@ole/ui";
import { DemoSection } from "./demo-section";
import { GallerySelect } from "./gallery-select";
import { SandboxControls } from "./gallery-sandbox";

const stepLabels = { info: "考试信息", scope: "考试范围", confirm: "确认创建" };
type Step = keyof typeof stepLabels;
const subjects = { math: "数学", chinese: "语文", science: "科学" };
const groups = ["七年级一班", "七年级二班", "七年级三班"];
type SaveState = "idle" | "pending" | "failed" | "saved";

function ExamDraft({ focusOnStart, onReset }: { focusOnStart: boolean; onReset: () => void }) {
  const [step, setStep] = useState<Step>("info");
  const [name, setName] = useState("");
  const [subject, setSubject] = useState<keyof typeof subjects>("math");
  const [classes, setClasses] = useState<string[]>([]);
  const [valid, setValid] = useState({ info: false, scope: false });
  const [error, setError] = useState<"info" | "scope" | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [failFirst, setFailFirst] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const id = useId();
  const title = useRef<HTMLHeadingElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const firstClass = useRef<HTMLButtonElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);
  const pending = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const locked = saveState === "pending" || saveState === "saved";
  const allowed = { info: !locked, scope: !locked && valid.info, confirm: !locked && valid.info && valid.scope };

  useEffect(() => () => clearTimeout(timer.current), []);
  useLayoutEffect(() => { if (focusOnStart) nameInput.current?.focus(); }, [focusOnStart]);
  useLayoutEffect(() => {
    if (moveFocus.current || saveState === "saved") {
      moveFocus.current = false;
      title.current?.focus();
    } else if (saveState === "failed") submitButton.current?.focus();
  }, [step, saveState]);
  function go(next: Step) {
    if (step === next || !allowed[next]) return;
    moveFocus.current = true;
    setStep(next);
    setError(null);
  }
  function revise(part: "info" | "scope") {
    setValid((current) => ({ info: part === "info" ? false : current.info, scope: false }));
    setError(null);
    setSaveState("idle");
    setAttempts(0);
  }
  function advance(event: FormEvent) {
    event.preventDefault();
    if (locked || pending.current) return;
    if (step === "info" && !name.trim()) { setError("info"); nameInput.current?.focus(); return; }
    if (step === "scope" && !classes.length) { setError("scope"); firstClass.current?.focus(); return; }
    if (step !== "confirm") {
      setValid((current) => ({ ...current, [step]: true }));
      setError(null);
      moveFocus.current = true;
      setStep(step === "info" ? "scope" : "confirm");
      return;
    }
    if (!valid.info || !valid.scope) return;
    pending.current = true;
    const fail = failFirst && attempts === 0;
    setAttempts((count) => count + 1);
    setSaveState("pending");
    timer.current = setTimeout(() => {
      pending.current = false;
      setSaveState(fail ? "failed" : "saved");
    }, 450);
  }
  const infoState = error === "info" ? "error" : valid.info ? "done" : "upcoming";
  const scopeState = error === "scope" ? "error" : valid.scope ? "done" : "upcoming";
  const confirmationState = { idle: "upcoming", pending: "pending", failed: "error", saved: "done" } as const;
  const steps: StepperStep[] = [
    { id: "info", label: stepLabels.info, state: infoState, selectable: allowed.info },
    { id: "scope", label: stepLabels.scope, state: scopeState, selectable: allowed.scope },
    { id: "confirm", label: stepLabels.confirm, state: confirmationState[saveState], selectable: allowed.confirm },
  ];
  return <div className="grid min-w-0 gap-4">
    <Stepper label="考试创建步骤" steps={steps} value={step} onValueChange={(next) => { if (Object.hasOwn(stepLabels, next)) go(next as Step); }} />
    <form className="grid min-w-0 gap-3 rounded-md border border-border bg-card p-3" onSubmit={advance}>
      <h3 tabIndex={-1} ref={title} className="text-item-title focus-visible:outline-2 focus-visible:outline-ring">{saveState === "saved" ? "考试已创建" : stepLabels[step]}</h3>
      {step === "info" && <>
        <Field>
          <FieldLabel htmlFor={`${id}-name`}>考试名称</FieldLabel>
          <Input id={`${id}-name`} ref={nameInput} value={name} aria-required="true" aria-invalid={error === "info" || undefined}
            aria-describedby={error === "info" ? `${id}-name-error` : undefined} onChange={(event) => { setName(event.target.value); revise("info"); }} />
          {error === "info" && <p id={`${id}-name-error`} role="alert" className="text-ui-hint text-destructive-foreground">请填写考试名称。</p>}
        </Field>
        <GallerySelect label="考试学科" showLabel options={subjects} value={subject} onValueChange={(next) => { setSubject(next); revise("info"); }} />
      </>}
      {step === "scope" && <Fieldset className="grid gap-2" aria-describedby={error === "scope" ? `${id}-scope-error` : undefined}>
        <FieldsetLegend>参加班级</FieldsetLegend>
        {groups.map((group, index) => <Field key={group}><FieldLabel className="min-h-7 w-fit">
          <Checkbox ref={index === 0 ? firstClass : undefined} checked={classes.includes(group)} aria-invalid={error === "scope" || undefined}
            aria-describedby={error === "scope" ? `${id}-scope-error` : undefined} onCheckedChange={(checked) => {
              setClasses((current) => checked ? [...current, group] : current.filter((entry) => entry !== group)); revise("scope");
            }} />{group}
        </FieldLabel></Field>)}
        {error === "scope" && <p id={`${id}-scope-error`} role="alert" className="text-ui-hint text-destructive-foreground">请至少选择一个参加班级。</p>}
      </Fieldset>}
      {step === "confirm" && <>
        <dl aria-label="考试创建摘要" className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-ui-body">
          <dt>考试名称</dt><dd className="wrap-anywhere">{name.trim()}</dd>
          <dt>考试学科</dt><dd>{subjects[subject]}</dd>
          <dt>参加班级</dt><dd className="wrap-anywhere">{groups.filter((group) => classes.includes(group)).join("、")}</dd>
        </dl>
        {saveState !== "saved" && <SandboxControls><Field><FieldLabel className="min-h-7 w-fit">
          <Checkbox checked={failFirst} disabled={locked || attempts > 0} onCheckedChange={setFailFirst} />模拟首次保存失败
        </FieldLabel></Field></SandboxControls>}
        {saveState === "pending" && <p role="status">正在保存考试…</p>}
        {saveState === "failed" && <p role="alert" className="text-destructive-foreground">保存失败，考试草稿已保留。</p>}
        {saveState === "saved" && <>
          <p role="status" className="text-ui-hint">样例创建回执 EX-DEMO-01 · 提交 {attempts} 次</p>
          <Button type="button" size="sm" variant="outline" className="w-fit" onClick={onReset}>重置考试样例</Button>
        </>}
      </>}
      {saveState !== "saved" && <div className="flex flex-wrap justify-end gap-2">
        {step !== "info" && <Button type="button" size="sm" variant="outline" disabled={locked} onClick={() => go(step === "confirm" ? "scope" : "info")}>上一步</Button>}
        <Button ref={submitButton} type="submit" size="sm" loading={saveState === "pending"}>{step !== "confirm" ? "下一步" : saveState === "failed" ? "重试保存" : "创建考试"}</Button>
      </div>}
    </form>
  </div>;
}

export function ExamStepperDemo() {
  const [session, setSession] = useState(0);
  return <DemoSection id="exam-stepper" title="考试创建向导" lang="zh">
    <ExamDraft key={session} focusOnStart={session > 0} onReset={() => setSession((current) => current + 1)} />
  </DemoSection>;
}
