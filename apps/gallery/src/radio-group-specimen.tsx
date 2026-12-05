import { Fieldset, FieldsetLegend, Label, Radio, RadioGroup } from "@ole/ui";
import { useId } from "react";

const submissionMethods = [
  { value: "text", label: "文字", description: "在作业页面直接填写答案。" },
  { value: "image", label: "图片", description: "拍照或上传手写作答的图片。" },
  { value: "document", label: "文档", description: "上传包含答案的 PDF 或 Word 文档。" },
];

const rowClassName = "grid w-full grid-cols-[auto_minmax(0,1fr)] items-start gap-3 px-1 py-2.5 text-ui-body leading-5 sm:text-ui-body";

export default function RadioGroupSpecimen({ state }: { state: string }) {
  const id = useId();
  const preset = state === "descriptions" || state === "disabled" ? state : "basic";
  const legendId = `${id}-legend`;

  return (
    <section
      data-stage-specimen=""
      data-visual-scope="component"
      className="mx-auto w-full min-w-0 max-w-sm rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground sm:px-5"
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
