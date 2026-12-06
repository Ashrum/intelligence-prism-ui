import { Card, Field, FieldLabel, Input, ToggleGroup, ToggleGroupItem } from "@ole/ui";
import { useId, useLayoutEffect, useRef, useState } from "react";
import "./typography-specimen.css";

const typographyRoles = [
  { value: "page-title", label: "页面标题" },
  { value: "reading-body", label: "阅读正文" },
  { value: "metadata", label: "元数据" },
] as const;

const typographyMetrics = [
  { property: "fontSize", label: "字号" },
  { property: "lineHeight", label: "行高" },
  { property: "fontWeight", label: "字重" },
] as const;

type TypographyRole = (typeof typographyRoles)[number]["value"];
type TypographyMetrics = Pick<CSSStyleDeclaration, (typeof typographyMetrics)[number]["property"]>;

export default function TypographySpecimen({ state }: { state: string }) {
  const previewId = useId();
  const preview = useRef<HTMLParagraphElement>(null);
  const [text, setText] = useState("讲评建议：用 slope（斜率）解释图像每向右 1 格会上升多少。");
  const [role, setRole] = useState<TypographyRole>("page-title");
  const [metrics, setMetrics] = useState<TypographyMetrics>();

  useLayoutEffect(() => {
    if (!preview.current) return;

    const { fontSize, lineHeight, fontWeight } = getComputedStyle(preview.current);
    setMetrics({ fontSize, lineHeight, fontWeight });
  }, [role]);

  return <Card render={<section />} aria-label="讲评排版" className="typography-specimen" data-stage-specimen=""
    data-visual-scope="component" data-typography-specimen={state}>
    <Field name="reviewText" className="typography-editor">
      <FieldLabel>讲评文字</FieldLabel>
      <Input type="text" value={text} onValueChange={setText} placeholder="输入中英混排的讲评文字" />
    </Field>

    <ToggleGroup aria-label="排版角色" size="sm" className="max-w-full flex-wrap" multiple={false} value={[role]}
      onValueChange={([value]) => {
        const next = typographyRoles.find((option) => option.value === value);
        if (next) setRole(next.value);
      }}>
      {typographyRoles.map(({ value, label }) => <ToggleGroupItem key={value} value={value} aria-controls={previewId}>
        {label}
      </ToggleGroupItem>)}
    </ToggleGroup>

    <div className="typography-preview-panel">
      <p ref={preview} id={previewId} className="typography-preview" data-typography-preview="" data-typography-role={role}>
        {text}
      </p>
      <p className="typography-reference">资料编号 <code>MAT-08-Q02</code></p>
    </div>

    <dl aria-label="当前排版参数" aria-live="polite" aria-atomic="true" className="typography-metrics" data-typography-metrics="">
      {typographyMetrics.map(({ property, label }) => <div key={property}>
        <dt>{label}</dt>
        <dd>{metrics?.[property]}</dd>
      </div>)}
    </dl>
  </Card>;
}
