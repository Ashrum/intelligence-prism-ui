import { Button, Card, Field, FieldDescription, FieldError, FieldLabel, Input, Textarea } from "@ole/ui";
import { useId, useRef, useState, type FormEvent, type MouseEvent } from "react";

const exampleName = "一次函数读图练习";
const exampleNotes = "请在讲评课前完成前两题，并在图上标出截距。";
const nameDescription = "学生会在教学资料列表中看到此名称。";

function FieldPublication({ preset }: { preset: "publish" | "invalid" | "readonly" }) {
  const titleId = useId();
  const nameInput = useRef<HTMLInputElement>(null);
  const alreadyPublished = preset === "readonly";
  const [name, setName] = useState(alreadyPublished ? exampleName : "");
  const [notes, setNotes] = useState(preset === "publish" ? "" : exampleNotes);
  const [showNameError, setShowNameError] = useState(preset === "invalid");
  const [published, setPublished] = useState(false);
  const readOnly = alreadyPublished || published;

  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly) return;

    const nextName = name.trim();
    if (!nextName) {
      setShowNameError(true);
      nameInput.current?.focus();
      return;
    }

    setName(nextName);
    setNotes(notes.trim());
    setPublished(true);
  }

  function startAnother(event: MouseEvent<HTMLButtonElement>) {
    // This click can finish after React has changed the button back to type="submit".
    event.preventDefault();
    setName("");
    setNotes("");
    setShowNameError(false);
    setPublished(false);
    nameInput.current?.focus();
  }

  return (
    <Card render={<section />} aria-labelledby={titleId}
      className="mx-auto w-full min-w-0 max-w-md gap-5 rounded-(--ole-radius-floating) border-border p-4 sm:p-6"
      data-stage-specimen="" data-visual-scope="component">
      <h3 id={titleId} className="text-ui-title font-semibold">
        {readOnly ? "已发布的教学资料" : "发布教学资料"}
      </h3>
      <form className="grid gap-4" noValidate onSubmit={publish}>
        <Field name="materialName" invalid={showNameError} readOnly={readOnly} className="gap-1.5">
          <FieldLabel>
            资料名称 <span aria-hidden="true" className="text-ui-meta font-normal text-muted-foreground">必填</span>
          </FieldLabel>
          <Input ref={nameInput} type="text" required readOnly={readOnly} placeholder={exampleName} value={name}
            onValueChange={(value) => {
              setName(value);
              if (value.trim()) setShowNameError(false);
            }} />
          <FieldDescription>{nameDescription}</FieldDescription>
          {showNameError && (
            <FieldError match role="alert" className="text-error-foreground">请输入资料名称。</FieldError>
          )}
        </Field>
        <Field name="materialNotes" readOnly={readOnly} className="gap-1.5">
          <FieldLabel>
            使用说明 <span aria-hidden="true" className="text-ui-meta font-normal text-muted-foreground">可选</span>
          </FieldLabel>
          <Textarea value={notes} readOnly={readOnly} onChange={(event) => setNotes(event.currentTarget.value)} />
          <FieldDescription>
            {readOnly && !notes ? "未填写使用说明。" : "说明资料的使用时机或课堂安排。"}
          </FieldDescription>
        </Field>
        {!alreadyPublished && (
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
            <Button size="sm" type={published ? "button" : "submit"} variant={published ? "outline" : "default"}
              onClick={published ? startAnother : undefined}>
              {published ? "发布另一份" : "发布资料"}
            </Button>
            <p role="status" aria-atomic="true" className="text-ui-meta text-muted-foreground">
              {published ? "资料已发布（模拟）。" : ""}
            </p>
          </div>
        )}
      </form>
    </Card>
  );
}

function getPublicationCodeError(code: string) {
  const value = code.trim();
  if (!value) return "请输入发布编号。";
  if (!/^ZL-[0-9]{4}-[0-9]{3}$/.test(value)) return "请按 ZL-四位年份-三位序号填写发布编号。";
  return null;
}

function FieldPublicationCode() {
  const titleId = useId();
  const codeInput = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [showError, setShowError] = useState(false);
  const [publishedCode, setPublishedCode] = useState("");
  const error = showError ? getPublicationCodeError(code) : null;

  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextCode = code.trim();
    if (getPublicationCodeError(nextCode)) {
      setShowError(true);
      codeInput.current?.focus();
      return;
    }

    setCode(nextCode);
    setPublishedCode(nextCode);
  }

  return (
    <Card render={<section />} aria-labelledby={titleId}
      className="mx-auto w-full min-w-0 max-w-md gap-5 rounded-(--ole-radius-floating) border-border p-4 sm:p-6"
      data-stage-specimen="" data-visual-scope="component">
      <h3 id={titleId} className="text-ui-title font-semibold">资料发布编号校验</h3>
      <form className="grid gap-4" noValidate onSubmit={publish}>
        <Field name="publicationCode" invalid={error !== null} className="gap-1.5">
          <FieldLabel>
            发布编号 <span aria-hidden="true" className="text-ui-meta font-normal text-muted-foreground">必填</span>
          </FieldLabel>
          <Input ref={codeInput} type="text" required autoComplete="off" spellCheck={false} value={code}
            onValueChange={(value) => {
              setCode(value);
              if (publishedCode && value.trim() !== publishedCode) setPublishedCode("");
              if (showError && !getPublicationCodeError(value)) setShowError(false);
            }} />
          <FieldDescription>格式为 ZL-四位年份-三位序号，例如 ZL-2026-001。</FieldDescription>
          {error && <FieldError match role="alert" className="text-error-foreground">{error}</FieldError>}
        </Field>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
          <Button size="sm" type="submit">发布资料</Button>
          <p role="status" aria-atomic="true" className="text-ui-meta text-muted-foreground">
            {publishedCode ? `已提交编号 ${publishedCode}（模拟发布）。` : ""}
          </p>
        </div>
      </form>
    </Card>
  );
}

export function FieldMiniature() {
  return (
    <Card className="w-full max-w-60 rounded-(--ole-radius-floating) border-border p-3 text-start" aria-hidden="true">
      <Field className="gap-1.5">
        <FieldLabel nativeLabel={false} render={<span />} className="text-ui-meta">
          资料名称 <span className="font-normal text-muted-foreground">必填</span>
        </FieldLabel>
        <Input size="sm" readOnly render={({ className }) => (
          <span className={`${className} block truncate`}>{exampleName}</span>
        )} />
        <FieldDescription>{nameDescription}</FieldDescription>
      </Field>
    </Card>
  );
}

export default function FieldSpecimen({ state }: { state: string }) {
  if (state === "publication-code") return <FieldPublicationCode />;
  const preset = state === "invalid" || state === "readonly" ? state : "publish";
  return <FieldPublication key={preset} preset={preset} />;
}
