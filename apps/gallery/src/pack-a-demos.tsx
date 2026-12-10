import { Fragment, useEffect, useLayoutEffect, useId, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { Plus } from "lucide-react";
import {
  Button, Checkbox, Combobox, ComboboxInput, ComboboxItem, ComboboxList, ComboboxPopup,
  Field, FieldDescription, FieldError, FieldItem, FieldLabel, Input, PaperStage, Popover, PopoverClose, PopoverDescription,
  PopoverPopup, PopoverTitle, PopoverTrigger,
  PortalScope, PrismRulerShell, Radio, RadioGroup, Select, SelectItem, SelectPopup, SelectTrigger, SelectValue,
  Switch, Tabs, TabsList, TabsTab, TabsPanel, Textarea, Toggle, ToastPrimitive,
} from "@ole/ui";
import { DraftConfirmation } from "./draft-confirmation";
import { GallerySelect } from "./gallery-select";
import { galleryHref, specimenHref } from "./gallery-routes";
import { ShowcaseFrame } from "./showcase-frame";
import { FoundationsMath } from "./foundations-math";
import { BrandValue, InkScale } from "./foundations-ink";
import "./forms-paper-pilots.css";
import "./typography-specimen.css";

const subjects = ["Mathematics", "Science", "Language arts"];
const subjectOptions = subjects.map((subject) => ({ label: subject, value: subject }));
const accents = [
  { role: "blue", label: "主蓝", brandLabel: "曜蓝", swatch: "bg-prism-sky", token: "accent.blue.brandRaw", solid: "主操作 · 运行 AI" },
  { role: "magenta", label: "曜紫红", brandLabel: "曜紫红", swatch: "bg-prism-pink", token: "accent.magenta.brandRaw", solid: "异常接管" },
  { role: "lime", label: "青柠绿", brandLabel: "青柠绿", swatch: "bg-prism-lime", token: "accent.lime.brandRaw", solid: "轻徽标 · 3 个知识点" },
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
  const [subject, setSubject] = useState<"math"|"seminar">("math");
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
              <h3>强制浅色纸面 · PaperStage</h3>
              <Tabs defaultValue="example" className="fd-paper-tabs">
                <TabsList variant="underline" size="sm" aria-label="纸面讲评内容">
                  <TabsTab value="example">例题讲评</TabsTab><TabsTab value="rubric">评分标准</TabsTab>
                </TabsList>
                <div className="fd-paper-panels">
                  <TabsPanel keepMounted value="example">从第一步保留整段的 <FoundationsMath name="half" /> 开始，依次对半取长。请说明前几段之和为什么逐渐接近一。</TabsPanel>
                  <TabsPanel keepMounted value="rubric">先说明每段是前一段的 <FoundationsMath name="half" />，再写出有限项之和。区分「趋近于一」与「等于一」。</TabsPanel>
                </div>
              </Tabs>
              <div className="foundation-math foundation-math-block" role="group" aria-label="有限等比级数公式">
                <FoundationsMath name="series" />
              </div>
              <div className="foundation-paper-actions">
                <GallerySelect label="讲评学科" options={{math:"数学",seminar:"数学教研"}} value={subject} onValueChange={setSubject} />
                <PaperReadingHelp label="纸面公式规范" title="纸面公式规范" preventInitialFocusScroll
                  description="分数线、上下标与求和符号采用独立数学字体；固定浅色只作用于卷面。" />
              </div>
            </article>
          </PaperStage>
        </PortalScope>
      </>
    )}</PaperPilotFrame>
  );
}

const rulerSections = ["题干", "评分标准"] as const;
const rulerQuestions = [
  { label: "第 1 题", 题干: "说明相邻两段长度的关系。", 评分标准: "说清公比与取值依据。" },
  { label: "第 2 题", 题干: "求前四段长度之和。", 评分标准: "列式与化简各计一分。" },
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
    <section className="fd-section fd-ruler" aria-labelledby="foundation-ruler-title">
      <div className="foundation-density structural-ruler-heading">
        <h3 id="foundation-ruler-title" className="text-ui-title">结构标尺 · RulerSheet</h3>
        <Field><FieldLabel className="min-h-(--ole-interaction-min-hit-target)">
          <Switch checked={shown} onCheckedChange={setShown} /> 显示结构标尺
        </FieldLabel></Field>
      </div>
      {shown ? (
        <PrismRulerShell appearance="paper" columns={rulerSections} rows={rulerRows}
          activeRow={active.row} activeColumn={active.column} formatReadout={(row,col)=>[row,col].filter(Boolean).join(" · ")}>{cells}</PrismRulerShell>
      ) : <div className="structural-ruler-unframed">{cells}</div>}
      <p className="text-ui-meta" data-structural-reading="">当前焦点：{active.row} · {active.column}</p>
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
      {brandOnly ? "品牌原色" : "智能曜彩语义色阶"}
    </h3>
    <ul className="foundation-accents" aria-labelledby="prism-colors" {...(brandOnly ? { "aria-labelledby": brandTitleId } : {})}>
      {accents.map(({ role, label, brandLabel, swatch, token, solid }) => (
        <li key={role} data-accent={role} className="foundation-accent">
          <h4 className={brandOnly ? "text-ui-meta font-semibold" : "text-ui-action"}>{brandOnly ? brandLabel : <>{label} <BrandValue /></>}</h4>
          <span className={brandOnly ? "prism-brand-sample" : "flex items-center gap-2"}>
            <i aria-hidden="true" className={`${brandOnly ? "prism-brand-swatch" : "size-4 shrink-0 rounded-xs"} ${swatch}`} />
            <code className={brandOnly ? "prism-brand-token" : "wrap-anywhere"}>{token}</code>
          </span>
          {!brandOnly && <>
            <span className="foundation-accent-text">文字 · 标记要点</span>
            <span><span className="foundation-accent-ui" aria-hidden="true" /> 界面 · 定位提示</span>
            <span className="foundation-accent-subtle">弱底 · 提醒</span>
            <span className="foundation-accent-solid">{solid}</span>
          </>}
        </li>
      ))}
    </ul>
  </>;

  if (brandOnly) return <section className="prism-brand-samples" aria-labelledby={brandTitleId}>{colorSamples}</section>;

  const backdropControl = <Field data-role="sandbox-control" lang="zh"><FieldLabel className="min-h-(--ole-interaction-min-hit-target)">
    <Switch ref={backdropSwitch} checked={darkPaper} onCheckedChange={setDarkPaper} /> 暗色纸面背板
  </FieldLabel></Field>;
  const content = <div className="fd-specimen fd-paper" data-typography-specimen="examples" lang="zh-CN">
    <Fragment key={generation}><PaperStageDemo dark={darkPaper} /><StructuralRulerDemo /></Fragment>
    <section className="fd-section"><header><h3>纸面层级 · Surfaces</h3><p>画布承托讲评纸面，页眉与摘要再低一层。</p></header>
      <div className="pilot-surfaces"><div data-surface-layer="0"><code>layer0</code> 应用画布
        <div data-surface-layer="1"><code>layer1</code> 主内容纸面
          <div data-surface-layer="2"><code>layer2</code> 页眉与摘要托盘</div>
        </div></div></div>
    </section>
    <InkScale />
    <section className="fd-section fd-palette">{colorSamples}</section>
    <footer className="fd-controls fd-debug"><span>画廊调试</span>{backdropControl}</footer>
  </div>;

  if (inCanvas) return content;
  return <ShowcaseFrame id="foundations" title="字体与数字排版" lang="zh-CN" token="surface.layer0 / paperForcedLight"
    onReset={() => {
      setDarkPaper(false);
      setGeneration((value) => value + 1);
    }}>{content}</ShowcaseFrame>;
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
