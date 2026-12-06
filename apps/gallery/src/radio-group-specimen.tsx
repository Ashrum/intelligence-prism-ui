import { Fieldset, FieldsetLegend, Label, Radio, RadioGroup } from "@ole/ui";
import { useId, useState } from "react";

const submissionMethods = [
  { value: "text", label: "文字", description: "在作业页面直接填写答案。" },
  { value: "image", label: "图片", description: "拍照或上传手写作答的图片。" },
  { value: "document", label: "文档", description: "上传包含答案的 PDF 或 Word 文档。" },
];

const reviewScopes = [
  { value: "all", label: "全卷讲评", description: "按原卷顺序讲评这份练习的全部题目。" },
  { value: "incorrect", label: "只讲错题", description: "只讲评这次练习中答错的题目。" },
] as const;

type ReviewScope = (typeof reviewScopes)[number]["value"];

const exerciseQuestions = [
  { number: 1, incorrect: false },
  { number: 2, incorrect: true },
  { number: 3, incorrect: false },
  { number: 4, incorrect: false },
  { number: 5, incorrect: true },
  { number: 6, incorrect: false },
];

const specimenClassName = "mx-auto w-full min-w-0 max-w-sm rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground sm:px-5";
const rowClassName = "grid w-full grid-cols-[auto_minmax(0,1fr)] items-start gap-3 px-1 py-2.5 text-ui-body leading-5 sm:text-ui-body";

function ReviewScopeSpecimen() {
  const id = useId();
  const [scope, setScope] = useState<ReviewScope>("all");
  const questions = scope === "all" ? exerciseQuestions : exerciseQuestions.filter((question) => question.incorrect);

  return (
    <section data-stage-specimen="" data-visual-scope="component" className={specimenClassName}>
      <Fieldset className="min-w-0">
        <FieldsetLegend id={`${id}-legend`} className="mb-2 text-ui-action">讲评范围</FieldsetLegend>
        <RadioGroup
          aria-labelledby={`${id}-legend`}
          name={`${id}-review-scope`}
          value={scope}
          onValueChange={setScope}
          className="gap-2"
        >
          {reviewScopes.map((option) => {
            const optionId = `${id}-${option.value}`;
            const labelId = `${optionId}-label`;
            const descriptionId = `${optionId}-description`;

            return (
              <Label
                key={option.value}
                htmlFor={optionId}
                className="grid w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-lg border border-border p-3 text-ui-body leading-5 hover:bg-accent has-data-checked:border-[color:var(--ole-accent-blue-subtle-fg)] has-data-checked:bg-[color:var(--ole-accent-blue-subtle-bg)] sm:text-ui-body"
              >
                <Radio
                  id={optionId}
                  value={option.value}
                  aria-labelledby={labelId}
                  aria-describedby={descriptionId}
                  className="mt-0.5"
                />
                <span className="grid min-w-0 gap-1">
                  <span id={labelId}>{option.label}</span>
                  <span id={descriptionId} className="text-ui-meta font-normal text-muted-foreground">{option.description}</span>
                </span>
              </Label>
            );
          })}
        </RadioGroup>
      </Fieldset>
      <div aria-live="polite" aria-atomic="true" className="mt-4 grid gap-2 border-t border-border pt-3">
        <p className="text-ui-meta text-muted-foreground tabular-nums">讲评题目 · 共 {questions.length} 题</p>
        <ul role="list" className="flex flex-wrap gap-x-3 gap-y-1 text-ui-body tabular-nums">
          {questions.map(({ number }) => (
            <li key={number} className="whitespace-nowrap">第 {number} 题</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function RadioGroupSpecimen({ state }: { state: string }) {
  const id = useId();
  const preset = state === "descriptions" || state === "disabled" ? state : "basic";
  const legendId = `${id}-legend`;

  if (state === "scope") return <ReviewScopeSpecimen />;

  return (
    <section
      data-stage-specimen=""
      data-visual-scope="component"
      className={specimenClassName}
    >
      <Fieldset className="min-w-0">
        <FieldsetLegend id={legendId} className="mb-2 text-ui-action">作业提交方式</FieldsetLegend>
        <RadioGroup key={preset} aria-labelledby={legendId} name={`${id}-submission-method`} defaultValue="text" className="gap-0">
          {submissionMethods.map((method) => {
            const optionId = `${id}-${method.value}`;
            const labelId = `${optionId}-label`;
            const descriptionId = `${optionId}-description`;
            const disabled = preset === "disabled" && method.value === "image";
            const description = disabled
              ? "本次作业需要提交可复制的文字，暂不接收图片。"
              : preset === "descriptions" ? method.description : undefined;

            return (
              <Label
                key={method.value}
                htmlFor={optionId}
                className={`${rowClassName} ${preset === "basic" ? "" : "border-b border-border last:border-b-0"} ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}
              >
                <Radio
                  id={optionId}
                  value={method.value}
                  disabled={disabled}
                  aria-labelledby={labelId}
                  aria-describedby={description ? descriptionId : undefined}
                  className="mt-0.5"
                />
                <span className="grid min-w-0 gap-1">
                  <span id={labelId} className={disabled ? "text-disabled-foreground" : undefined}>{method.label}</span>
                  {description && <span id={descriptionId} className="text-ui-meta text-muted-foreground">{description}</span>}
                </span>
              </Label>
            );
          })}
        </RadioGroup>
      </Fieldset>
    </section>
  );
}
