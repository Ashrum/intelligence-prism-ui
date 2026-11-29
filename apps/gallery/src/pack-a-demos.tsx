import { createElement } from "react";
import {
  Button, Checkbox, Combobox, ComboboxInput, ComboboxItem, ComboboxList, ComboboxPopup,
  Input, PaperStage, Popover, PopoverDescription, PopoverPopup, PopoverTitle, PopoverTrigger,
  PortalScope, Radio, RadioGroup, Select, SelectItem, SelectPopup, SelectTrigger, SelectValue,
  Switch, Textarea, Toggle, ToastPrimitive, type OleDensity,
} from "@ole/ui";
import { DemoSection } from "./demo-section";

const subjects = ["Mathematics", "Science", "Language arts"];
const subjectOptions = subjects.map((subject) => ({ label: subject, value: subject }));
const accents = [
  { role: "blue", label: "Blue", solid: "Run AI" },
  { role: "magenta", label: "Magenta", solid: "Take over" },
  { role: "lime", label: "Lime", solid: "3 topics" },
] as const;

function SubjectSelect({ disabled, ...triggerProps }: {
  disabled?: boolean;
  "aria-label": string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  return (
    <Select items={subjectOptions} defaultValue={subjects[0]} disabled={disabled}>
      <SelectTrigger className="min-w-0" {...triggerProps}><SelectValue /></SelectTrigger>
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

export function Foundations({ density, onDensityChange }: {
  density: OleDensity;
  onDensityChange: (value: OleDensity) => void;
}) {
  return (
    <DemoSection id="foundations" title="Foundations">
      <div className="foundation-density">
        <h3 className="text-ui-title">Surfaces</h3>
        <label className="flex items-center gap-2 text-ui-action">
          Density
          <select className="rounded-md border border-input bg-card px-2 py-1 text-card-foreground"
            value={density} onChange={(event) => onDensityChange(event.target.value === "compact" ? "compact" : "default")}>
            <option value="default">Default</option>
            <option value="compact">Compact</option>
          </select>
        </label>
      </div>
      <ul className="foundation-surfaces">
        <li className="bg-background"><code>surface.layer0</code><span>Application shell</span></li>
        <li className="bg-card"><code>surface.layer1</code><span>Primary content</span></li>
        <li className="bg-secondary"><code>surface.layer2</code><span>Rulers and summaries</span></li>
      </ul>
      <h3 className="text-ui-title">Semantic accents</h3>
      <ul className="foundation-accents">
        {accents.map(({ role, label, solid }) => (
          <li key={role} data-accent={role} className="foundation-accent">
            <h4 className="text-ui-action">{label}</h4>
            <span className="foundation-accent-text">Text</span>
            <span><span className="foundation-accent-ui" aria-hidden="true" /> UI</span>
            <span className="foundation-accent-subtle">Subtle</span>
            <span className="foundation-accent-solid">{role === "lime" ? "Badge" : "Solid"} · {solid}</span>
          </li>
        ))}
      </ul>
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
              <Button {...controlProps} aria-describedby={invalid && `${prefix}-button-error`}>Save assignment</Button>
              {invalid && <p className="control-error" id={`${prefix}-button-error`}>Enter an assignment title before saving.</p>}
            </div>
            <div className="control-sample">
              <label className="text-ui-action" htmlFor={`${prefix}-title-input`}>Input</label>
              <Input {...controlProps} id={`${prefix}-title-input`} placeholder="Assignment title"
                defaultValue={invalid ? "" : "Linear equations"} aria-describedby={invalid && `${prefix}-input-error`} />
              {invalid && <p className="control-error" id={`${prefix}-input-error`}>Enter a title.</p>}
            </div>
            <div className="control-sample">
              <span className="text-ui-action">Select</span>
              <SubjectSelect {...controlProps} aria-label="Select subject" aria-describedby={invalid && `${prefix}-select-error`} />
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
              <Toggle {...controlProps} variant="outline" aria-describedby={invalid && `${prefix}-toggle-error`}>Show hints</Toggle>
              {invalid && <p className="control-error" id={`${prefix}-toggle-error`}>Hints are required for this activity.</p>}
            </div>
            <div className="control-sample">
              <span className="text-ui-action">Checkbox</span>
              <label className="control-option">
                <Checkbox {...controlProps} aria-describedby={invalid && `${prefix}-checkbox-error`} /> Include practice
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
    </div>
  );
}

export function ButtonExamples() {
  const toast = ToastPrimitive.useToastManager();
  return (
    <div className="button-examples button-audit">
      <Button onClick={() => toast.add({
        title: "Draft saved", description: "Your assignment is ready to edit.", type: "success",
      })}>Save draft</Button>
      <Button variant="ai">Run AI</Button>
      <Button variant="destructive">Delete draft</Button>
      <Button variant="magenta">Take over review</Button>
      <Button variant="outline" onClick={() => toast.add({ title: "Share link generated", type: "info" })}>Generate link</Button>
      <Button variant="ai" loading>Analyzing</Button>
      <Button variant="magenta" disabled>Takeover unavailable</Button>
      <Button variant="ai" focusMode="inset">Run AI · Inset focus</Button>
    </div>
  );
}
