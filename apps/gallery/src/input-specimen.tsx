import { Button, Field, FieldDescription, FieldError, FieldLabel, Input, OTPField, OTPFieldGroup, OTPFieldInput, OTPFieldSeparator } from "@ole/ui";
import { Fragment, useRef, useState, type FormEvent } from "react";

const examName = "九年级数学单元测验";
const fieldSpacing = "gap-1.5";
const inputSizes = [
  { size: "sm", label: "紧凑" },
  { size: "default", label: "标准" },
  { size: "lg", label: "宽松" },
] as const;

function ExamNameEditor({ startInvalid }: { startInvalid: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const initialName = startInvalid ? "" : examName;
  const [name, setName] = useState(initialName);
  const [submitted, setSubmitted] = useState(startInvalid);
  const [savedName, setSavedName] = useState<string>();
  const invalid = submitted && !name.trim();
  const dirty = name !== (savedName ?? initialName);
  const status = dirty ? "有未保存更改" : savedName && "草稿已保存";

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextName = name.trim();
    if (!nextName) {
      setSubmitted(true);
      input.current?.focus();
      return;
    }

    setName(nextName);
    setSavedName(nextName);
    setSubmitted(false);
  }

  return (
    <form className="grid gap-3" noValidate onSubmit={save}>
      <Field name="examName" invalid={invalid} className={fieldSpacing}>
        <FieldLabel>考试名称</FieldLabel>
        <Input ref={input} type="text" required placeholder="如九年级数学单元测验"
          value={name} onValueChange={setName} />
        {invalid ? (
          <FieldError match role="alert" className="text-error-foreground">考试名称不能为空。</FieldError>
        ) : (
          <FieldDescription>学生将在考试列表中看到此名称。</FieldDescription>
        )}
      </Field>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <Button type="submit" size="sm">保存草稿</Button>
        <p role="status" className="text-ui-meta text-muted-foreground">
          {status}
        </p>
      </div>
    </form>
  );
}

function ExamNameReference() {
  const input = useRef<HTMLInputElement>(null);
  const [copyMessage, setCopyMessage] = useState("");

  async function copyExamName() {
    try {
      await navigator.clipboard.writeText(examName);
      setCopyMessage("已复制考试名称。");
    } catch {
      input.current?.focus();
      input.current?.select();
      setCopyMessage("名称已选中，可手动复制。");
    }
  }

  return (
    <Field readOnly className={fieldSpacing}>
      <FieldLabel>考试名称</FieldLabel>
      <div className="flex w-full min-w-0 items-center gap-2">
        <Input ref={input} type="text" value={examName} readOnly className="flex-1" />
        <Button type="button" variant="outline" onClick={copyExamName}>复制名称</Button>
      </div>
      <FieldDescription>考试已发布，可复制名称供核对。</FieldDescription>
      <p role="status" className={copyMessage ? "text-ui-meta text-muted-foreground" : "sr-only"}>
        {copyMessage}
      </p>
    </Field>
  );
}

function ExamNameSizes() {
  return (
    <div className="grid gap-3">
      {inputSizes.map(({ size, label }) => (
        <Field key={size} className={fieldSpacing}>
          <FieldLabel className="w-full justify-between">
            考试名称 <span className="text-ui-meta font-normal text-muted-foreground">{label}</span>
          </FieldLabel>
          <Input type="text" size={size} defaultValue={examName} />
        </Field>
      ))}
    </div>
  );
}

const dateGroups = [[1, 2, 3, 4], [5, 6], [7, 8]];

function SegmentedDate() {
  const [invalid, setInvalid] = useState(false);
  const [complete, setComplete] = useState("");
  return (
    <section aria-label="分格输入示例" className="mx-auto grid w-full min-w-0 max-w-80 gap-3"
      data-stage-specimen="" data-visual-scope="component">
      <Field invalid={invalid} className="min-w-0 gap-1.5">
        <FieldLabel>考试日期</FieldLabel>
        <OTPField length={8} autoComplete="off" aria-invalid={invalid || undefined}
          onValueChange={() => { setInvalid(false); setComplete(""); }} onComplete={setComplete}>
          {dateGroups.map((group, index) => (
            <Fragment key={index}>
              {index > 0 && <OTPFieldSeparator />}
              <OTPFieldGroup>
                {group.map(position => <OTPFieldInput key={position}
                  aria-label={position === 1 ? undefined : `考试日期第 ${position} 位`} />)}
              </OTPFieldGroup>
            </Fragment>
          ))}
        </OTPField>
        {invalid ? <FieldError match role="alert">请补齐 8 位数字。</FieldError> :
          <FieldDescription role="status">{complete
            ? `已输入 ${complete.slice(0, 4)} 年 ${complete.slice(4, 6)} 月 ${complete.slice(6)} 日。`
            : "按年、月、日输入或粘贴 8 位数字。"}</FieldDescription>}
      </Field>
      <Button type="button" size="sm" className="justify-self-start" onClick={() => setInvalid(!complete)}>核对位数</Button>
    </section>
  );
}

export default function InputSpecimen({ state }: { state: string }) {
  if (state === "otp") return <SegmentedDate />;
  let content;
  switch (state) {
    case "disabled":
      content = (
        <Field disabled className={fieldSpacing}>
          <FieldLabel>考试名称</FieldLabel>
          <Input type="text" value={examName} disabled />
          <FieldDescription>考试进行中，名称修改已锁定。</FieldDescription>
        </Field>
      );
      break;
    case "readonly":
      content = <ExamNameReference />;
      break;
    case "sizes":
      content = <ExamNameSizes />;
      break;
    default:
      content = <ExamNameEditor key={state} startInvalid={state === "invalid"} />;
  }

  return (
    <section aria-label="考试名称示例" className="mx-auto w-full min-w-0 max-w-80"
      data-stage-specimen="" data-visual-scope="component">
      {content}
    </section>
  );
}
