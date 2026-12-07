import { createElement, Fragment, useEffect, useLayoutEffect, useId, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { Plus } from "lucide-react";
import {
  Button, Checkbox, Combobox, ComboboxInput, ComboboxItem, ComboboxList, ComboboxPopup,
  Field, FieldDescription, FieldError, FieldItem, FieldLabel, Input, PaperStage, Popover, PopoverClose, PopoverDescription,
  PopoverPopup, PopoverTitle, PopoverTrigger,
  PortalScope, PrismRulerShell, Radio, RadioGroup, Select, SelectItem, SelectPopup, SelectTrigger, SelectValue,
  Switch, Textarea, Toggle, ToastPrimitive,
} from "@ole/ui";
import { DraftConfirmation } from "./draft-confirmation";
import { GallerySelect } from "./gallery-select";
import { galleryHref, specimenHref } from "./gallery-routes";
import { ShowcaseFrame } from "./showcase-frame";
import "./forms-paper-pilots.css";

const subjects = ["Mathematics", "Science", "Language arts"];
const subjectOptions = subjects.map((subject) => ({ label: subject, value: subject }));
const accents = [
  { role: "blue", label: "Blue", brandLabel: "曜蓝", swatch: "bg-prism-sky", token: "accent.blue.brandRaw", solid: "Run AI" },
  { role: "magenta", label: "Magenta", brandLabel: "曜紫红", swatch: "bg-prism-pink", token: "accent.magenta.brandRaw", solid: "Take over" },
  { role: "lime", label: "Lime", brandLabel: "青柠绿", swatch: "bg-prism-lime", token: "accent.lime.brandRaw", solid: "3 topics" },
] as const;

function SubjectSelect({ defaultValue = subjects[0], label }: { defaultValue?: string | null; label?: string }) {
  return (
    <Select items={subjectOptions} defaultValue={defaultValue}>
      <SelectTrigger aria-label={label} className="min-w-0"><SelectValue placeholder="Choose a subject" /></SelectTrigger>
      <SelectPopup alignItemWithTrigger={false}>
        {subjects.map((subject) => <SelectItem key={subject} value={subject}>{subject}</SelectItem>)}
      </SelectPopup>
    </Select>
  );
}

export function PaperPilotFrame({ kind, dark, portals, children }: {
  kind: "foundations" | "focus"; dark: boolean;
  portals?: { outside: RefObject<HTMLDivElement | null>; inside: RefObject<HTMLDivElement | null> };
  children: (paperPortal: RefObject<HTMLDivElement | null>) => ReactNode;
}) {
  const localOuterPortal = useRef<HTMLDivElement>(null);
  const localPaperPortal = useRef<HTMLDivElement>(null);
  const outerPortal = portals?.outside ?? localOuterPortal;
  const paperPortal = portals?.inside ?? localPaperPortal;
  return (
    <div className={kind === "foundations" ? "pilot-paper-frame foundation-paper" : "pilot-paper-frame focus-paper-pilot"}
      data-paper-backdrop={kind} data-ole-context={dark ? "dark" : undefined}>
      <PortalScope container={outerPortal} oleContext={dark ? "dark" : undefined}>
        {children(paperPortal)}
      </PortalScope>
      {!portals && <>
        <div ref={outerPortal} data-paper-portals="outside" data-paper-owner={kind} />
        <div ref={paperPortal} data-paper-portals="inside" data-paper-owner={kind} data-ole-context="paperForcedLight" />
      </>}
    </div>
  );
}

const paperReadingModes = { standard: "常规阅读", step: "逐项阅读" };

export function PaperReadingHelp({ label, title, description, triggerRef, preventInitialFocusScroll }: {
  label: string; title: string; description: string; triggerRef?: RefObject<HTMLButtonElement | null>;
  preventInitialFocusScroll?: boolean;
}) {
  const internalTrigger = useRef<HTMLButtonElement>(null);
  const openButton = triggerRef ?? internalTrigger;
  const modeButton = useRef<HTMLButtonElement>(null);
  const [mode, setMode] = useState<keyof typeof paperReadingModes>("standard");
  const initialFocus = preventInitialFocusScroll ? () => {
    modeButton.current?.focus({ preventScroll: true });
    return false;
  } : modeButton;
  return (
    <Popover>
      <PopoverTrigger ref={openButton} render={<Button variant="outline" size="sm" className="justify-self-start" />}>{label}</PopoverTrigger>
      <PopoverPopup initialFocus={initialFocus} finalFocus={openButton} className="paper-reading-popover">
        <div className="paper-reading-options">
          <PopoverTitle>{title}</PopoverTitle>
          <PopoverDescription>{description}</PopoverDescription>
          <GallerySelect label="阅读方式" options={paperReadingModes} value={mode} onValueChange={setMode} triggerRef={modeButton} />
          {mode === "step" && <p className="text-ui-hint">按标尺顺序定位题干与作答，再查看对应批注。</p>}
          <PopoverClose render={<Button variant="outline" size="sm" />}>关闭阅读选项</PopoverClose>
        </div>
      </PopoverPopup>
    </Popover>
  );
}

function PaperStageDemo({ dark }: { dark: boolean }) {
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
    <PaperPilotFrame kind="foundations" dark={dark}>{(paperPortal) => (
      <>
        <div className="pilot-paper-actions">
          <PaperReadingHelp label="纸外阅读选项" title="纸面工作区"
            description="在外框查看阅读选项，纸面继续使用固定浅色。" />
          <Button variant="link" size="sm" render={<a href={specimenHref("focus", "")} />}>纸面标尺夹具</Button>
        </div>
        <PortalScope container={paperPortal} oleContext="paperForcedLight">
          <PaperStage edgeToEdge>
            <article className="foundation-paper-content" data-ole-context="paperForcedLight" data-paper-body="">
              <h3 className="text-ui-title">PaperStage · Forced-light paper</h3>
              <p className="text-read-body">
                A ratio <span className="foundation-math foundation-math-inline">{inlineFormula}</span> can appear in running text.
              </p>
              <div className="foundation-math foundation-math-block" role="group" aria-label="Series formula" tabIndex={0}>
                {blockFormula}
              </div>
              <div className="foundation-paper-actions">
                <SubjectSelect label="Paper subject" />
                <PaperReadingHelp label="Paper formula guide" title="Formula guide" preventInitialFocusScroll
                  description="Scroll the series formula horizontally to read the remaining terms." />
              </div>
            </article>
          </PaperStage>
        </PortalScope>
      </>
    )}</PaperPilotFrame>
  );
}

const rulerSections = ["Stem", "Rubric"] as const;
const rulerQuestions = [
  { label: "Q1", Stem: "Solve 2x + 3 = 11.", Rubric: "Award one point for isolating x and one for x = 4." },
  { label: "Q2", Stem: "Find the area of a 3 by 5 rectangle.", Rubric: "Award one point for 15 square units." },
] as const;
const rulerRows = rulerQuestions.map(({ label }) => label);

function StructuralRulerDemo() {
  const [shown, setShown] = useState(true);
  const [active, setActive] = useState<{ row: string; column: string }>({
    row: rulerQuestions[0].label, column: rulerSections[0],
  });
  const cells = <div className="foundation-ruler-grid">
    {rulerQuestions.map((question) => rulerSections.map((column) => {
      const row = question.label;
      const selectCell = () => setActive((current) => current.row === row && current.column === column ? current : { row, column });
      return (
        <Button variant="ghost" focusMode="inset" key={`${row}-${column}`} className="foundation-ruler-cell min-w-0 whitespace-normal rounded-none border-0"
          aria-current={(row === active.row && column === active.column) || undefined}
          onPointerMove={selectCell} onFocus={selectCell} onClick={selectCell}>
          <span className="text-ui-action">{row} · {column}</span>
          <span className="text-ui-body">{question[column]}</span>
        </Button>
      );
    }))}
  </div>;
  return (
    <section aria-labelledby="foundation-ruler-title">
      <div className="foundation-density structural-ruler-heading">
        <h3 id="foundation-ruler-title" className="text-ui-title">Structural ruler</h3>
        <Field><FieldLabel className="min-h-(--ole-interaction-min-hit-target)">
          <Switch checked={shown} onCheckedChange={setShown} /> 显示结构标尺
        </FieldLabel></Field>
      </div>
      {shown ? (
        <PrismRulerShell appearance="paper" columns={rulerSections} rows={rulerRows}
          activeRow={active.row} activeColumn={active.column}>{cells}</PrismRulerShell>
      ) : <div className="structural-ruler-unframed">{cells}</div>}
      <p className="text-ui-meta" data-structural-reading="">Row {active.row}, Column {active.column}</p>
    </section>
  );
}

export function PrismBrandSamples() {
  return <Foundations brandOnly />;
}

export function FoundationsStage() {
  return <Foundations inCanvas />;
}

export function Foundations({ brandOnly = false, inCanvas = false }: { brandOnly?: boolean; inCanvas?: boolean } = {}) {
  const [darkPaper, setDarkPaper] = useState(false);
  const [generation, setGeneration] = useState(0);
  const backdropSwitch = useRef<HTMLElement>(null);
  const brandTitleId = useId();
  useLayoutEffect(() => {
    if (generation) backdropSwitch.current?.focus();
  }, [generation]);

  const colorSamples = <>
    <h3 id={brandOnly ? brandTitleId : "prism-colors"} className={brandOnly ? "text-ui-action font-semibold" : "text-ui-title"}>
      {brandOnly ? "品牌原色" : "Smart Prism accents"}
    </h3>
    <ul className="foundation-accents" aria-labelledby="prism-colors" {...(brandOnly ? { "aria-labelledby": brandTitleId } : {})}>
      {accents.map(({ role, label, brandLabel, swatch, token, solid }) => (
        <li key={role} data-accent={role} className="foundation-accent">
          <h4 className={brandOnly ? "text-ui-meta font-semibold" : "text-ui-action"}>{brandOnly ? brandLabel : label}</h4>
          <span className={brandOnly ? "prism-brand-sample" : "flex items-center gap-2"}>
            <i aria-hidden="true" className={`${brandOnly ? "prism-brand-swatch" : "size-4 shrink-0 rounded-xs"} ${swatch}`} />
            <code className={brandOnly ? "prism-brand-token" : "wrap-anywhere"}>{token}</code>
          </span>
          {!brandOnly && <>
            <span className="foundation-accent-text">Text</span>
            <span><span className="foundation-accent-ui" aria-hidden="true" /> UI</span>
            <span className="foundation-accent-subtle">Subtle</span>
            <span className="foundation-accent-solid">{role === "lime" ? "Badge" : "Solid"} · {solid}</span>
          </>}
        </li>
      ))}
    </ul>
  </>;

  if (brandOnly) return <section className="prism-brand-samples" aria-labelledby={brandTitleId}>{colorSamples}</section>;

  const backdropControl = <Field data-role="sandbox-control" lang="zh"><FieldLabel className="min-h-(--ole-interaction-min-hit-target)">
    <Switch ref={backdropSwitch} checked={darkPaper} onCheckedChange={setDarkPaper} /> 暗色纸面背板
  </FieldLabel></Field>;
  const content = <>
    <Fragment key={generation}>
      <PaperStageDemo dark={darkPaper} />
      <StructuralRulerDemo />
    </Fragment>
    <h3 className="text-ui-title">Surfaces</h3>
    <div className="pilot-surfaces">
      <div data-surface-layer="0"><code>surface.layer0</code> <span>Application shell</span>
        <div data-surface-layer="1"><code>surface.layer1</code> <span>Primary content</span>
          <div data-surface-layer="2"><code>surface.layer2</code> <span>Headers and summaries</span></div>
        </div>
      </div>
    </div>
    {colorSamples}
    <Button variant="link" size="sm" className="justify-self-start"
      render={<a href={specimenHref("chart-distribution", "")} />}>分布与柱状图</Button>
  </>;

  if (inCanvas) return <>{backdropControl}{content}</>;
  return <ShowcaseFrame id="foundations" title="Foundations" lang="en" token="surface.layer0 / paperForcedLight"
    onReset={() => {
      setDarkPaper(false);
      setGeneration((value) => value + 1);
    }} sandboxControls={backdropControl}>{content}</ShowcaseFrame>;
}

const controlStates = ["Default", "Disabled", "Invalid"] as const;

function ControlStatePanel({ state }: { state: (typeof controlStates)[number] }) {
  const prefix = useId();
  const titleInput = useRef<HTMLInputElement>(null);
  const [titleMissing, setTitleMissing] = useState(false);
  const [feedback, setFeedback] = useState("");
  const disabled = state === "Disabled";
  const invalid = state === "Invalid";
  const fieldState = { disabled, invalid };

  function saveAssignment() {
    const title = titleInput.current?.value.trim();
    if (invalid || !title) {
      setTitleMissing(!title);
      setFeedback("Review the highlighted fields before saving.");
      titleInput.current?.focus();
      return;
    }
    setFeedback(`Saved ${title}.`);
  }

  const rows = [
    <h3 key="heading" id={`${prefix}-title`} className="text-ui-title">{state}</h3>,
    <div key="button" className="control-sample">
      <span className="text-ui-action">Button</span>
      <Button disabled={disabled} onClick={saveAssignment}>Save assignment</Button>
      <p className="control-save-feedback text-ui-meta" aria-live="polite" aria-atomic="true">{feedback}</p>
    </div>,
    <Field key="title" className="control-sample" {...fieldState} invalid={invalid || titleMissing}>
      <FieldLabel>Assignment title</FieldLabel>
      <Input ref={titleInput} placeholder="Assignment title" defaultValue={invalid ? "" : "Linear equations"}
        onChange={() => { setTitleMissing(false); setFeedback(""); }} />
      <FieldDescription>Shown on the assignment page.</FieldDescription>
      {(invalid || titleMissing) && <FieldError match>Enter a title.</FieldError>}
    </Field>,
    <Field key="subject" className="control-sample" {...fieldState}>
      <FieldLabel>Select subject</FieldLabel>
      <SubjectSelect defaultValue={state === "Default" ? null : undefined} />
      {invalid && <FieldError match>This subject is unavailable for the class.</FieldError>}
    </Field>,
    <Field key="search" className="control-sample" {...fieldState}>
      <FieldLabel htmlFor={`${prefix}-search`}>Search subjects</FieldLabel>
      <Combobox items={subjects} disabled={disabled} defaultInputValue={invalid ? "History" : ""}>
        <ComboboxInput id={`${prefix}-search`} placeholder="Find a subject" />
        <ComboboxPopup>
          <ComboboxList>{(subject: string) => <ComboboxItem key={subject} value={subject}>{subject}</ComboboxItem>}</ComboboxList>
        </ComboboxPopup>
      </Combobox>
      {invalid && <FieldError match>Choose a subject from the list.</FieldError>}
    </Field>,
    <Field key="notes" className="control-sample" {...fieldState}>
      <FieldLabel>Assignment notes</FieldLabel>
      <Textarea placeholder="Assignment notes" />
      {invalid && <FieldError match>Enter review instructions.</FieldError>}
    </Field>,
    <div key="toggle" className="control-sample">
      <span className="text-ui-action">Toggle</span>
      <Toggle disabled={disabled} variant="outline" defaultPressed={state === "Default"}>Show hints</Toggle>
    </div>,
    <Field key="practice" className="control-sample" {...fieldState}>
      <FieldLabel className="min-h-(--ole-interaction-min-hit-target)"><Checkbox defaultChecked={state === "Default"} /> Include practice</FieldLabel>
      {invalid && <FieldError match>Include at least one practice activity.</FieldError>}
    </Field>,
    <Field key="mode" className="control-sample" {...fieldState}>
      <FieldLabel id={`${prefix}-mode`} render={<span />} nativeLabel={false}>Submission mode</FieldLabel>
      <RadioGroup aria-labelledby={`${prefix}-mode`} defaultValue={invalid ? null : "draft"}>
        <FieldItem><FieldLabel><Radio value="draft" /> Draft</FieldLabel></FieldItem>
        <FieldItem><FieldLabel><Radio value="ready" /> Ready to review</FieldLabel></FieldItem>
      </RadioGroup>
      {invalid && <FieldError match>Choose a submission mode.</FieldError>}
    </Field>,
    <Field key="revisions" className="control-sample" {...fieldState}>
      <FieldLabel className="min-h-(--ole-interaction-min-hit-target)"><Switch /> Allow revisions</FieldLabel>
      {invalid && <FieldError match>Enable revisions for peer review.</FieldError>}
    </Field>,
  ];

  return (
    <section className="control-state" data-control-state={state.toLowerCase()} aria-labelledby={`${prefix}-title`}
      style={{ "--controls-comparison-rows": rows.length } as CSSProperties}>
      {rows}
    </section>
  );
}

export function BasicControlStates() {
  const readonlyHeading = useId();
  return (
    <div className="control-states controls-comparison">
      {controlStates.map((state) => <ControlStatePanel key={state} state={state} />)}
      <section className="control-state control-readonly" aria-labelledby={readonlyHeading}>
        <h3 id={readonlyHeading} className="text-ui-title">只读</h3>
        <Field className="control-sample"><FieldLabel>试卷名称</FieldLabel><Input readOnly value="Linear equations" /></Field>
        <Field className="control-sample"><FieldLabel>已保存批注</FieldLabel><Textarea readOnly value="Reviewed by the mathematics team." /></Field>
      </section>
    </div>
  );
}

export function ButtonExamples() {
  const toast = ToastPrimitive.useToastManager();
  const [submissions, setSubmissions] = useState(0);
  const [loading, setLoading] = useState<"outer" | "inset" | null>(null);
  const [hasDraft, setHasDraft] = useState(true);
  const saveButton = useRef<HTMLButtonElement>(null);
  const pending = useRef<number | null>(null);

  useEffect(() => () => {
    if (pending.current !== null) {
      window.clearTimeout(pending.current);
      pending.current = null;
    }
  }, []);

  function runAi(mode: "outer" | "inset") {
    if (pending.current !== null) return;
    const attempt = window.setTimeout(() => {
      if (pending.current !== attempt) return;
      pending.current = null;
      setLoading(null);
    }, 850);
    pending.current = attempt;
    setLoading(mode);
    setSubmissions((count) => count + 1);
  }

  function showResult(title: string) {
    toast.add({ id: title, title });
  }

  return (
    <div className="button-audit grid gap-(--ole-spacing-16)">
      <div className="button-examples" role="group" aria-label="按钮变体">
        <Button ref={saveButton} onClick={() => { setHasDraft(true); showResult("Draft saved"); }}>Save draft</Button>
        <Button variant="ai" loading={loading === "outer"} disabled={loading === "inset"} onClick={() => runAi("outer")}>Run AI</Button>
        <DraftConfirmation action="Delete" disabled={!hasDraft} confirmFocus={saveButton} onConfirm={() => {
          setHasDraft(false);
          showResult("Draft deleted");
        }} />
        <Button variant="magenta" onClick={() => showResult("Review taken over")}>Take over review</Button>
        <Button variant="outline" onClick={() => toast.add({ title: "Share link generated", type: "info" })}>Generate link</Button>
        <Button variant="secondary" disabled={!hasDraft} onClick={() => showResult("Draft duplicated")}>Duplicate draft</Button>
        <Button variant="ghost" render={<a href={galleryHref("#overlays")} />}>View confirmation examples</Button>
        <Button variant="link" render={<a href={galleryHref("#foundations")} />}>View foundations</Button>
        <Button variant="ai" loading>Analyzing</Button>
        <Button variant="magenta" disabled>Takeover unavailable</Button>
        <Button variant="link" disabled render={<a href="#data" />}>Review report unavailable</Button>
        <Button variant="ai" focusMode="inset" loading={loading === "inset"} disabled={loading === "outer"} onClick={() => runAi("inset")}>Run AI · Inset focus</Button>
      </div>
      <div className="button-examples" role="group" aria-label="文字按钮尺寸">
        {(["xs", "sm", "default", "lg", "xl"] as const).map((size) =>
          <Button key={size} variant="outline" size={size} onClick={() => showResult(`Text button ${size}`)}>{size}</Button>)}
      </div>
      <div className="button-examples button-icon-sizes" role="group" aria-label="图标按钮尺寸">
        {(["icon-xs", "icon-sm", "icon", "icon-lg", "icon-xl"] as const).map((size) =>
          <Button key={size} variant="outline" size={size} aria-label={`Add · ${size}`} onClick={() => showResult(`Icon button ${size}`)}><Plus aria-hidden="true" /></Button>)}
      </div>
      <p className="button-submissions text-ui-hint" role="status">AI submissions: {submissions}</p>
    </div>
  );
}
