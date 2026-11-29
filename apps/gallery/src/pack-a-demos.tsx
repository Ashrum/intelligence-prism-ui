import { createElement, useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import {
  Button, Checkbox, Combobox, ComboboxInput, ComboboxItem, ComboboxList, ComboboxPopup,
  Input, Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue, PaperStage, Popover, PopoverDescription,
  PopoverPopup, PopoverTitle, PopoverTrigger,
  PortalScope, PrismRulerShell, Radio, RadioGroup, Select, SelectItem, SelectPopup, SelectTrigger, SelectValue,
  Switch, Textarea, Toggle, ToastPrimitive, type OleDensity,
} from "@ole/ui";
import { DemoSection } from "./demo-section";
import { GallerySelect } from "./gallery-select";

const subjects = ["Mathematics", "Science", "Language arts"];
const subjectOptions = subjects.map((subject) => ({ label: subject, value: subject }));
const accents = [
  { role: "blue", label: "Blue", swatch: "bg-prism-sky", token: "accent.blue.brandRaw", solid: "Run AI" },
  { role: "magenta", label: "Magenta", swatch: "bg-prism-pink", token: "accent.magenta.brandRaw", solid: "Take over" },
  { role: "lime", label: "Lime", swatch: "bg-prism-lime", token: "accent.lime.brandRaw", solid: "3 topics" },
] as const;

function SubjectSelect({ disabled, defaultValue = subjects[0], ...triggerProps }: {
  disabled?: boolean;
  defaultValue?: string | null;
  "aria-label": string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  return (
    <Select items={subjectOptions} defaultValue={defaultValue} disabled={disabled}>
      <SelectTrigger className="min-w-0" {...triggerProps}><SelectValue placeholder="Choose a subject" /></SelectTrigger>
      <SelectPopup alignItemWithTrigger={false}>
        {subjects.map((subject) => <SelectItem key={subject} value={subject}>{subject}</SelectItem>)}
      </SelectPopup>
    </Select>
  );
}

function PaperStageDemo() {
  const inlineFormula = createElement("math", null,
    createElement("mfrac", null, createElement("mi", null, "a"), createElement("mi", null, "b")),
  );
  const blockFormula = createElement("math", { display: "block" },
    createElement("munderover", null,
      createElement("mo", null, "∑"),
      createElement("mrow", null, createElement("mi", null, "k"), createElement("mo", null, "="), createElement("mn", null, "1")),
      createElement("mi", null, "n"),
    ),
    createElement("mfrac", null,
      createElement("msup", null, createElement("mi", null, "x"), createElement("mi", null, "k")),
      createElement("msqrt", null, createElement("mi", null, "k")),
    ),
    createElement("mo", null, "="),
    createElement("mi", null, "x"),
    createElement("mo", null, "+"),
    ...[2, 3, 4, 5, 6].map((power) => createElement("mrow", { key: power },
      createElement("mfrac", null,
        createElement("msup", null, createElement("mi", null, "x"), createElement("mn", null, power)),
        createElement("msqrt", null, createElement("mn", null, power)),
      ),
      createElement("mo", null, "+"),
    )),
    createElement("mo", null, "⋯"),
  );

  return (
    <div data-ole-context="paperForcedLight" className="foundation-paper">
      <PortalScope oleContext="paperForcedLight">
        <PaperStage edgeToEdge>
          <article className="foundation-paper-content">
            <h3 className="text-ui-title">PaperStage · Forced-light paper</h3>
            <p className="text-read-body">
              A ratio <span className="foundation-math foundation-math-inline">{inlineFormula}</span> can appear in running text.
            </p>
            <div className="foundation-math foundation-math-block" role="group" aria-label="Series formula" tabIndex={0}>
              {blockFormula}
            </div>
            <div className="foundation-paper-actions">
              <SubjectSelect aria-label="Paper subject" />
              <Popover>
                <PopoverTrigger render={<Button variant="outline" />}>Paper formula guide</PopoverTrigger>
                <PopoverPopup className="w-64">
                  <PopoverTitle>Formula guide</PopoverTitle>
                  <PopoverDescription>Scroll the series formula horizontally to read the remaining terms.</PopoverDescription>
                </PopoverPopup>
              </Popover>
            </div>
          </article>
        </PaperStage>
      </PortalScope>
    </div>
  );
}

const rulerSections = ["Stem", "Rubric"] as const;
const rulerQuestions = [
  { label: "Q1", Stem: "Solve 2x + 3 = 11.", Rubric: "Award one point for isolating x and one for x = 4." },
  { label: "Q2", Stem: "Find the area of a 3 by 5 rectangle.", Rubric: "Award one point for 15 square units." },
] as const;
const rulerRows = rulerQuestions.map(({ label }) => label);

function StructuralRulerDemo() {
  const [active, setActive] = useState<{ row: string; column: string }>({
    row: rulerQuestions[0].label, column: rulerSections[0],
  });

  return (
    <section aria-labelledby="foundation-ruler-title">
      <h3 id="foundation-ruler-title" className="text-ui-title">Structural ruler</h3>
      <PrismRulerShell appearance="paper" columns={rulerSections} rows={rulerRows}
        activeRow={active.row} activeColumn={active.column}>
        <div className="foundation-ruler-grid">
          {rulerQuestions.map((question) => rulerSections.map((column) => {
            const row = question.label;
            const selectCell = () => setActive({ row, column });
            return (
              <Button variant="ghost" focusMode="inset" key={`${row}-${column}`} className="foundation-ruler-cell min-w-0 whitespace-normal rounded-none border-0"
                aria-current={(row === active.row && column === active.column) || undefined}
                onPointerEnter={selectCell} onFocus={selectCell} onClick={selectCell}>
                <span className="text-ui-action">{row} · {column}</span>
                <span className="text-ui-body">{question[column]}</span>
              </Button>
            );
          }))}
        </div>
      </PrismRulerShell>
    </section>
  );
}

const retestCounts = [
  { label: "已补回", count: 24, series: 1 },
  { label: "未补回", count: 6, series: 2 },
] as const;
const retestTotal = retestCounts.reduce((total, entry) => total + entry.count, 0);
const textureScenarios = { standard: "常规", nearlyDone: "接近完成", thin: "细轨道", compact: "紧凑" };

function DataTextureDemo() {
  const [hatched, setHatched] = useState(true);
  const [scenario, setScenario] = useState<keyof typeof textureScenarios>("standard");
  const marked = scenario === "nearlyDone" ? 99 : 72;
  const total = 100;
  return (
    <section id="data-textures" className="grid gap-4" aria-labelledby="texture-title" lang="zh-CN">
      <div className="foundation-density">
        <h3 id="texture-title" className="text-ui-title">进度与柱状图</h3>
        <div className="flex flex-wrap items-center gap-2">
          <GallerySelect label="样例场景" showLabel options={textureScenarios} value={scenario} onValueChange={setScenario} />
          <label className="flex items-center gap-2 text-ui-action">
            <Switch checked={hatched} onCheckedChange={setHatched} /> 显示斜纹
          </label>
        </div>
      </div>
      <div className="foundation-data-examples" data-scenario={scenario}>
        <div className="grid content-start gap-2">
          <Meter value={marked} max={total} role="progressbar"
            getAriaValueText={() => `已批阅 ${marked} 份，共 ${total} 份`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <MeterLabel>AI 批阅进度</MeterLabel><MeterValue />
            </div>
            <MeterTrack pattern={hatched ? "hatch" : "solid"} className="foundation-grading-track">
              <MeterIndicator className="bg-info-border" />
            </MeterTrack>
          </Meter>
          <p className="text-ui-hint text-muted-foreground">已批阅 {marked} 份 · 待批阅 {total - marked} 份</p>
        </div>
        <figure className="grid gap-2">
          <figcaption className="text-ui-action">再考结果 · {retestTotal} 项次</figcaption>
          <ul className="foundation-retest-bars">
            {retestCounts.map(({ label, count, series }) => {
              const patterned = hatched && series === 2;
              return (
                <li key={label}>
                  <div className="foundation-retest-plot" aria-hidden="true">
                    {count > 0 && (
                      <span data-series={series} className={patterned ? "prism-data-hatch" : undefined}
                        style={{ height: `${100 * count / retestTotal}%` }}>
                        {patterned && <span className="prism-hatch-ink" />}
                      </span>
                    )}
                  </div>
                  <span className="text-ui-hint">{label} <b className="tabular-nums">{count}</b></span>
                </li>
              );
            })}
          </ul>
        </figure>
      </div>
    </section>
  );
}

export function Foundations({ density, onDensityChange }: {
  density: OleDensity;
  onDensityChange: (value: OleDensity) => void;
}) {
  return (
    <DemoSection id="foundations" title="Foundations">
      <div className="foundation-density">
        <h3 className="text-ui-title">Surfaces</h3>
        <GallerySelect label="Density" showLabel options={{ default: "Default", compact: "Compact" }}
          value={density} onValueChange={onDensityChange} />
      </div>
      <ul className="foundation-surfaces">
        <li className="bg-background"><code>surface.layer0</code><span>Application shell</span></li>
        <li className="bg-card"><code>surface.layer1</code><span>Primary content</span></li>
        <li className="bg-secondary"><code>surface.layer2</code><span>Headers and summaries</span></li>
      </ul>
      <h3 id="prism-colors" className="text-ui-title">Smart Prism accents</h3>
      <ul className="foundation-accents" aria-labelledby="prism-colors">
        {accents.map(({ role, label, swatch, token, solid }) => (
          <li key={role} data-accent={role} className="foundation-accent">
            <h4 className="text-ui-action">{label}</h4>
            <span className="flex items-center gap-2">
              <i aria-hidden="true" className={`size-4 shrink-0 rounded-xs ${swatch}`} />
              <code className="wrap-anywhere">{token}</code>
            </span>
            <span className="foundation-accent-text">Text</span>
            <span><span className="foundation-accent-ui" aria-hidden="true" /> UI</span>
            <span className="foundation-accent-subtle">Subtle</span>
            <span className="foundation-accent-solid">{role === "lime" ? "Badge" : "Solid"} · {solid}</span>
          </li>
        ))}
      </ul>
      <DataTextureDemo />
      <StructuralRulerDemo />
      <PaperStageDemo />
    </DemoSection>
  );
}

const controlStates = ["Default", "Disabled", "Invalid"] as const;

export function BasicControlStates() {
  return (
    <div className="control-states">
      {controlStates.map((state) => {
        const disabled = state === "Disabled";
        const invalid = state === "Invalid" || undefined;
        const prefix = `controls-${state.toLowerCase()}`;
        const controlProps = { disabled, "aria-invalid": invalid };

        return (
          <section className="control-state" aria-labelledby={`${prefix}-title`} key={state}>
            <h3 id={`${prefix}-title`} className="text-ui-title">{state}</h3>
            <div className="control-sample">
              <span className="text-ui-action">Button</span>
              <Button disabled={disabled}>Save assignment</Button>
            </div>
            <div className="control-sample">
              <label className="text-ui-action" htmlFor={`${prefix}-title-input`}>Input</label>
              <Input {...controlProps} id={`${prefix}-title-input`} placeholder="Assignment title"
                defaultValue={invalid ? "" : "Linear equations"} aria-describedby={invalid && `${prefix}-input-error`} />
              {invalid && <p className="control-error" id={`${prefix}-input-error`}>Enter a title.</p>}
            </div>
            <div className="control-sample">
              <span className="text-ui-action">Select</span>
              <SubjectSelect {...controlProps} defaultValue={state === "Default" ? null : undefined}
                aria-label="Select subject" aria-describedby={invalid && `${prefix}-select-error`} />
              {invalid && <p className="control-error" id={`${prefix}-select-error`}>This subject is unavailable for the class.</p>}
            </div>
            <div className="control-sample">
              <label className="text-ui-action" htmlFor={`${prefix}-search`}>Combobox</label>
              <Combobox items={subjects} disabled={disabled} defaultInputValue={invalid ? "History" : ""}>
                <ComboboxInput id={`${prefix}-search`} aria-invalid={invalid}
                  aria-describedby={invalid && `${prefix}-combobox-error`} placeholder="Find a subject" />
                <ComboboxPopup>
                  <ComboboxList>{(subject: string) => <ComboboxItem key={subject} value={subject}>{subject}</ComboboxItem>}</ComboboxList>
                </ComboboxPopup>
              </Combobox>
              {invalid && <p className="control-error" id={`${prefix}-combobox-error`}>Choose a subject from the list.</p>}
            </div>
            <div className="control-sample">
              <label className="text-ui-action" htmlFor={`${prefix}-notes`}>Textarea</label>
              <Textarea {...controlProps} id={`${prefix}-notes`} placeholder="Assignment notes"
                aria-describedby={invalid && `${prefix}-textarea-error`} />
              {invalid && <p className="control-error" id={`${prefix}-textarea-error`}>Enter review instructions.</p>}
            </div>
            <div className="control-sample">
              <span className="text-ui-action">Toggle</span>
              <Toggle disabled={disabled} variant="outline" defaultPressed={state === "Default"}>Show hints</Toggle>
            </div>
            <div className="control-sample">
              <span className="text-ui-action">Checkbox</span>
              <label className="control-option">
                <Checkbox {...controlProps} defaultChecked={state === "Default"} aria-describedby={invalid && `${prefix}-checkbox-error`} /> Include practice
              </label>
              {invalid && <p className="control-error" id={`${prefix}-checkbox-error`}>Include at least one practice activity.</p>}
            </div>
            <div className="control-sample">
              <span className="text-ui-action">RadioGroup</span>
              <RadioGroup {...controlProps} aria-label="Submission mode" defaultValue={invalid ? null : "draft"}
                aria-describedby={invalid && `${prefix}-radio-error`}>
                <label className="control-option"><Radio value="draft" /> Draft</label>
                <label className="control-option"><Radio value="ready" /> Ready to review</label>
              </RadioGroup>
              {invalid && <p className="control-error" id={`${prefix}-radio-error`}>Choose a submission mode.</p>}
            </div>
            <div className="control-sample">
              <span className="text-ui-action">Switch</span>
              <label className="control-option">
                <Switch {...controlProps} aria-describedby={invalid && `${prefix}-switch-error`} /> Allow revisions
              </label>
              {invalid && <p className="control-error" id={`${prefix}-switch-error`}>Enable revisions for peer review.</p>}
            </div>
          </section>
        );
      })}
      <section className="control-state control-readonly" aria-labelledby="controls-readonly-title">
        <h3 id="controls-readonly-title" className="text-ui-title">只读</h3>
        <label className="control-sample">试卷名称<Input readOnly value="Linear equations" /></label>
        <label className="control-sample">已保存批注<Textarea readOnly value="Reviewed by the mathematics team." /></label>
      </section>
    </div>
  );
}

export function ButtonExamples() {
  const toast = ToastPrimitive.useToastManager();
  const [submissions, setSubmissions] = useState(0);
  const [loading, setLoading] = useState(false);
  const pending = useRef<number | null>(null);

  useEffect(() => () => {
    if (pending.current !== null) window.clearTimeout(pending.current);
  }, []);

  function runAi() {
    if (pending.current !== null) return;
    pending.current = window.setTimeout(() => {
      pending.current = null;
      setLoading(false);
    }, 500);
    setLoading(true);
    setSubmissions((count) => count + 1);
  }

  function showResult(title: string) {
    toast.add({ id: title, title });
  }

  return (
    <div className="button-audit grid gap-(--ole-spacing-16)">
      <div className="button-examples" aria-label="按钮变体">
      <Button onClick={() => toast.add({
        title: "Draft saved", description: "Your assignment is ready to edit.", type: "success",
      })}>Save draft</Button>
      <Button variant="ai" loading={loading} onClick={runAi} aria-label="Run AI">Run AI</Button>
      <Button variant="destructive" onClick={() => showResult("Draft deleted")}>Delete draft</Button>
      <Button variant="destructive-outline" render={<a href="#overlays" />}>View discard confirmation</Button>
      <Button variant="magenta" onClick={() => showResult("Review taken over")}>Take over review</Button>
      <Button variant="outline" onClick={() => toast.add({ title: "Share link generated", type: "info" })}>Generate link</Button>
      <Button variant="secondary" onClick={() => showResult("Draft duplicated")}>Duplicate draft</Button>
      <Button variant="ghost" onClick={() => showResult("Draft kept")}>Keep draft</Button>
      <Button variant="link" render={<a href="#foundations" />}>View foundations</Button>
      <Button variant="ai" loading>Analyzing</Button>
      <Button variant="magenta" disabled>Takeover unavailable</Button>
      <Button variant="ai" focusMode="inset" onClick={runAi}>Run AI · Inset focus</Button>
      </div>
      <div className="button-examples" aria-label="文字按钮尺寸">
        {(["xs", "sm", "default", "lg", "xl"] as const).map((size) =>
          <Button key={size} variant="outline" size={size} onClick={() => showResult(`Text button ${size}`)}>{size}</Button>)}
      </div>
      <div className="button-examples" aria-label="图标按钮尺寸">
        {(["icon-xs", "icon-sm", "icon", "icon-lg", "icon-xl"] as const).map((size) =>
          <Button key={size} variant="outline" size={size} aria-label={`Add · ${size}`} onClick={() => showResult(`Icon button ${size}`)}><Plus aria-hidden="true" /></Button>)}
      </div>
      <p className="button-submissions text-ui-hint" role="status">AI submissions: {submissions}</p>
    </div>
  );
}
