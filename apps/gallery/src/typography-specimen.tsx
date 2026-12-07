import { Badge, Card, CodeId, Field, FieldLabel, Input, NumericText, Switch, ToggleGroup, ToggleGroupItem } from "@ole/ui";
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

const confusablePairs = [
  { glyph: "0O", label: "数字零 vs 字母 O", hint: "斜杠零清晰区分" },
  { glyph: "1lI", label: "数字 1 vs l / I", hint: "顶钩与衬线分明" },
  { glyph: "2Z", label: "数字 2 vs 字母 Z", hint: "弧度与折角分明" },
  { glyph: "5S", label: "数字 5 vs 字母 S", hint: "平顶折角不粘连" },
  { glyph: "8B", label: "数字 8 vs 字母 B", hint: "腰线对称度区分" },
] as const;

const educationCodes = [
  { label: "准考证号", value: "2026090801O2", tag: "考务" },
  { label: "试卷编号", value: "MAT-08-Q02I", tag: "题库" },
  { label: "班级邀请码", value: "OLE-01lI-8B5S", tag: "教务" },
  { label: "题号定位", value: "T04-02", tag: "批阅" },
] as const;

const scoreRows = [
  { name: "九(1)班", avg: "90.5", rate: "88.0", delta: "+4.2", tone: "positive" as const },
  { name: "九(2)班", avg: "81.0", rate: "70.5", delta: "+1.1", tone: "positive" as const },
  { name: "九(3)班", avg: "76.8", rate: "66.0", delta: "-0.8", tone: "negative" as const },
  { name: "九(4)班", avg: "100.0", rate: "94.4", delta: "+6.0", tone: "positive" as const },
] as const;

export default function TypographySpecimen({ state }: { state: string }) {
  const previewId = useId();
  const preview = useRef<HTMLParagraphElement>(null);
  const [text, setText] = useState("讲评建议：用 slope（斜率）解释图像每向右 1 格会上升多少，对比 0 与 O 的写法。");
  const [role, setRole] = useState<TypographyRole>("page-title");
  const [metrics, setMetrics] = useState<TypographyMetrics>();
  const [useGeistMono, setUseGeistMono] = useState(true);
  const [useTabular, setUseTabular] = useState(true);
  const [useSlashedZero, setUseSlashedZero] = useState(true);

  useLayoutEffect(() => {
    if (!preview.current) return;
    const { fontSize, lineHeight, fontWeight } = getComputedStyle(preview.current);
    setMetrics({ fontSize, lineHeight, fontWeight });
  }, [role, state]);

  if (state === "scale") {
    return (
      <div className="mx-auto grid w-full min-w-0 max-w-4xl gap-5" data-stage-specimen="" data-visual-scope="component" data-typography-specimen={state}>
        <Card render={<section />} aria-label="中英混排字阶实测" className="typography-specimen">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">中英数混排与字阶阶梯</h3>
              <p className="text-xs text-muted-foreground">
                英文字体 <CodeId variant="subtle" size="xs">Geist</CodeId> 自动匹配中文系统无衬线字体，保持基线与字重均衡。
              </p>
            </div>
            <Badge variant="outline">Geist + PingFang SC / Noto Sans SC</Badge>
          </div>

          <Field name="reviewText" className="typography-editor">
            <FieldLabel>讲评文字</FieldLabel>
            <Input type="text" value={text} onValueChange={setText} placeholder="输入中英混排的讲评文字" />
          </Field>

          <ToggleGroup
            aria-label="排版角色"
            size="sm"
            className="max-w-full flex-wrap"
            multiple={false}
            value={[role]}
            onValueChange={([value]) => {
              const next = typographyRoles.find((option) => option.value === value);
              if (next) setRole(next.value);
            }}
          >
            {typographyRoles.map(({ value, label }) => (
              <ToggleGroupItem key={value} value={value} aria-controls={previewId}>
                {label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          <div className="typography-preview-panel">
            <p ref={preview} id={previewId} className="typography-preview" data-typography-preview="" data-typography-role={role}>
              {text}
            </p>
            <p className="typography-reference flex items-center gap-2">
              <span>资料编号</span>
              <CodeId copyable>MAT-08-Q02</CodeId>
            </p>
          </div>

          <dl aria-label="当前排版参数" aria-live="polite" aria-atomic="true" className="typography-metrics" data-typography-metrics="">
            {typographyMetrics.map(({ property, label }) => (
              <div key={property}>
                <dt>{label}</dt>
                <dd><NumericText mono>{metrics?.[property] ?? "—"}</NumericText></dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card render={<section />} aria-label="数学公式字体规范" className="grid gap-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">数学公式专用字体</h3>
              <p className="text-xs text-muted-foreground">
                通过 <CodeId variant="subtle" size="xs">--ole-typography-font-family-math</CodeId> 隔离数学斜体变量与正文，避免 <CodeId variant="plain" size="xs">x</CodeId> 与乘号混淆。
              </p>
            </div>
            <Badge variant="outline">Latin Modern Math / STIX Two Math</Badge>
          </div>
          <div className="grid gap-3 rounded-xl border border-border/70 bg-muted/30 p-4 sm:grid-cols-2">
            <div className="grid gap-1">
              <span className="text-xs text-muted-foreground">一元二次方程求根公式</span>
              <p
                className="text-lg tracking-wide text-foreground"
                style={{ fontFamily: "var(--ole-typography-font-family-math)" }}
              >
                x = (−b ± √(b² − 4ac)) / 2a
              </p>
            </div>
            <div className="grid gap-1">
              <span className="text-xs text-muted-foreground">函数单调性与区间表示</span>
              <p
                className="text-lg tracking-wide text-foreground"
                style={{ fontFamily: "var(--ole-typography-font-family-math)" }}
              >
                f(x) = ax² + bx + c,  x ∈ [0, +∞)
              </p>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full min-w-0 max-w-4xl gap-5" data-stage-specimen="" data-visual-scope="component" data-typography-specimen={state}>
      {/* Section 1: Anti-confusable CodeId & Slashed Zero */}
      <Card render={<section />} aria-label="防混淆编码与带斜杠零" className="grid gap-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid gap-1">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-foreground">防混淆编码 · CodeId（Geist Mono 带斜杠 0）</h3>
              <Badge variant="secondary">内置 @ole/ui/styles/fonts.css</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              专为考号、学号、试卷编号与邀请码设计，彻底区分 <CodeId variant="plain" size="xs">0/O</CodeId>、<CodeId variant="plain" size="xs">1/l/I</CodeId>、<CodeId variant="plain" size="xs">2/Z</CodeId>、<CodeId variant="plain" size="xs">5/S</CodeId>。
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
            <Switch checked={useGeistMono} onCheckedChange={setUseGeistMono} aria-label="启用 Geist Mono 带斜杠零" />
            <span>{useGeistMono ? "Geist Mono（带 / 零）" : "系统默认无衬线"}</span>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {confusablePairs.map(({ glyph, label, hint }) => (
            <div key={glyph} className="grid gap-1.5 rounded-xl border border-border/70 bg-muted/25 p-3">
              <div
                className={useGeistMono
                  ? "font-mono ole-slashed-zero text-2xl font-semibold tracking-wider text-foreground"
                  : "text-2xl font-semibold tracking-wider text-foreground"}
                style={useGeistMono
                  ? { fontVariantNumeric: "tabular-nums slashed-zero", fontFeatureSettings: '"tnum" 1, "zero" 1' }
                  : { fontFamily: "system-ui, -apple-system, sans-serif", fontVariantNumeric: "normal" }}
              >
                {glyph}
              </div>
              <div className="text-xs font-medium text-foreground">{label}</div>
              <div className="text-[11px] text-muted-foreground">{hint}</div>
            </div>
          ))}
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {educationCodes.map(({ label, value, tag }) => (
            <div key={label} className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/60 px-3 py-2">
              <div className="flex items-center gap-2">
                <Badge variant="outline">{tag}</Badge>
                <span className="text-xs text-muted-foreground">{label}</span>
              </div>
              {useGeistMono ? (
                <CodeId variant="pill" size="sm" copyable>{value}</CodeId>
              ) : (
                <span
                  className="rounded-full border border-border bg-card px-2.5 py-0.5 text-xs text-foreground"
                  style={{ fontFamily: "system-ui, -apple-system, sans-serif" }}
                >
                  {value}
                </span>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Section 2: Tabular NumericText */}
      <Card render={<section />} aria-label="等宽表格数字与纵向对齐" className="grid gap-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid gap-1">
            <h3 className="text-sm font-semibold text-foreground">等宽数字对齐 · NumericText（tabular-nums）</h3>
            <p className="text-xs text-muted-foreground">
              用于成绩表、KPI 指标与实时倒计时，保证所有数字列宽一致、小数点严格垂直对齐、刷新不抖动。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <Switch checked={useTabular} onCheckedChange={setUseTabular} aria-label="开启等宽数字" />
              <span>等宽对齐</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <Switch checked={useSlashedZero} onCheckedChange={setUseSlashedZero} aria-label="开启带斜杠零" />
              <span>带 / 零（Mono）</span>
            </label>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-border/70">
          <div className="grid grid-cols-4 border-b border-border/60 bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground">
            <span>班级</span>
            <span className="text-right">平均分</span>
            <span className="text-right">达标率</span>
            <span className="text-right">较上次变化</span>
          </div>
          {scoreRows.map((row) => (
            <div key={row.name} className="grid grid-cols-4 items-center border-b border-border/40 px-4 py-2.5 text-sm last:border-b-0">
              <span className="font-medium text-foreground">{row.name}</span>
              <span className="text-right">
                {useTabular ? (
                  <NumericText mono={useSlashedZero} slashedZero={useSlashedZero} unit="分" className="font-semibold">
                    {row.avg}
                  </NumericText>
                ) : (
                  <span style={{ fontVariantNumeric: "proportional-nums" }} className="font-semibold text-foreground">
                    {row.avg} <span className="text-xs font-normal text-muted-foreground">分</span>
                  </span>
                )}
              </span>
              <span className="text-right">
                {useTabular ? (
                  <NumericText mono={useSlashedZero} slashedZero={useSlashedZero} unit="%">
                    {row.rate}
                  </NumericText>
                ) : (
                  <span style={{ fontVariantNumeric: "proportional-nums" }} className="text-foreground">
                    {row.rate}<span className="text-xs text-muted-foreground">%</span>
                  </span>
                )}
              </span>
              <span className="text-right">
                {useTabular ? (
                  <NumericText mono={useSlashedZero} slashedZero={useSlashedZero} tone={row.tone} unit="分" className="font-medium">
                    {row.delta}
                  </NumericText>
                ) : (
                  <span style={{ fontVariantNumeric: "proportional-nums" }} className="font-medium text-foreground">
                    {row.delta} 分
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
