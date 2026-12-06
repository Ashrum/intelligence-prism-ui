"use client";

import { ArrowRight, ChevronDown, Lightbulb, Mic, Plus, Square, Wrench, X } from "lucide-react";
import { useId, useRef, type ReactNode, type Ref } from "react";
import type { FileUploadPicker } from "../particles/file-upload.js";
import { cn } from "../cn.js";
import { Badge } from "../coss/badge.js";
import { Button } from "../coss/button.js";
import { Field, FieldLabel } from "../coss/field.js";
import { Label } from "../coss/label.js";
import { Menu, MenuCheckboxItem, MenuGroup, MenuGroupLabel, MenuItem, MenuPopup, MenuTrigger } from "../coss/menu.js";
import { Popover, PopoverClose, PopoverPopup, PopoverTitle, PopoverTrigger } from "../coss/popover.js";
import { Progress } from "../coss/progress.js";
import { Radio, RadioGroup } from "../coss/radio-group.js";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../coss/select.js";
import { Spinner } from "../coss/spinner.js";
import { Switch } from "../coss/switch.js";
import { Toggle } from "../coss/toggle.js";
import { AgentComposerUsageSummary, type AgentComposerUsage } from "./agent-composer-usage.js";
import type { ComposerRequestOptions } from "./draft.js";

export interface AgentComposerOption {
  id: string;
  label: string;
}

export interface AgentComposerModel extends AgentComposerOption {
  tier?: string;
  description?: string;
  efforts?: readonly (AgentComposerOption & { description?: string })[];
  defaultEffort?: string;
  /** Whether this model accepts the separate Thinking mode. */
  supportsThinking?: boolean;
  /** An existing effort ID that delegates the effort decision to the host. */
  autoEffortId?: string;
}

export interface AgentComposerModelSelection {
  modelId: string;
  effortId?: string;
}

export interface AgentComposerSource extends AgentComposerOption {
  group?: string;
  /** Keep the reason readable without offering the unavailable action. */
  unavailableReason?: string;
}

export type AgentComposerTool = AgentComposerSource;

export type AgentComposerVoiceControl =
  | { state: "idle"; label: string; onStart: () => void }
  | { state: "recording"; label: string; cancelLabel?: string; onStop: () => void; onCancel: () => void }
  | { state: "processing"; label: string; cancelLabel?: string; onCancel?: () => void };

export interface AgentComposerControls {
  /** Optionally synchronize the model/settings popover with a host command. */
  replySettings?: { open: boolean; onOpenChange: (open: boolean) => void };
  /** The session-level Thinking preference, applied only to models that support it. */
  thinking?: { value: boolean; onChange: (enabled: boolean) => void };
  model?: {
    options: readonly AgentComposerModel[];
    value: string;
    effort?: string;
    onChange: (selection: AgentComposerModelSelection) => void;
  };
  tools?: {
    options: readonly AgentComposerTool[];
    value: readonly string[];
    onChange: (toolIds: readonly string[]) => void;
  };
  sources?: {
    options: readonly AgentComposerSource[];
    onAction: (id: string) => void;
  };
  responseStyle?: {
    options: readonly AgentComposerOption[];
    value: string;
    onChange: (id: string) => void;
  };
  /** Supply actual measured values in the same unit. */
  usage?: { used: number; limit: number; unit: string; label?: string };
  voice?: AgentComposerVoiceControl;
}

function selectEffort(model: AgentComposerModel, preferred?: string) {
  const { efforts, defaultEffort } = model;
  return efforts?.find(({ id }) => id === preferred)?.id
    ?? efforts?.find(({ id }) => id === defaultEffort)?.id
    ?? efforts?.[0]?.id;
}

function Choice({ label, options, value, disabled, onChange }: {
  label: string;
  options: readonly AgentComposerOption[];
  value: string;
  disabled: boolean;
  onChange: (id: string) => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  return <Field className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-(--ole-spacing-8)">
    <FieldLabel htmlFor={id}>{label}</FieldLabel>
    <Select<string> items={Object.fromEntries(options.map(({ id, label }) => [id, label]))}
      value={value} disabled={disabled} onValueChange={(id) => { if (id !== null) onChange(id); }}
      onOpenChange={(open, details) => {
        returnFocus.current = !open && (details.reason === "item-press" || details.reason === "escape-key");
      }}>
      <SelectTrigger id={id} ref={trigger} size="sm" className="min-w-0 max-w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectPopup alignItemWithTrigger={false} finalFocus={() => returnFocus.current ? trigger.current : false}
        className="max-w-(--available-width)">
        {options.map(({ id, label }) => <SelectItem key={id} value={id}>{label}</SelectItem>)}
      </SelectPopup>
    </Select>
  </Field>;
}

function groupedActions<T extends AgentComposerSource>(options: readonly T[]) {
  const groups = new Map<string | undefined, T[]>();
  for (const action of options) {
    const groupLabel = action.group || undefined;
    const group = groups.get(groupLabel);
    if (group) group.push(action);
    else groups.set(groupLabel, [action]);
  }
  return groups;
}

function ActionLabel({ label, unavailableReason }: Pick<AgentComposerSource, "label" | "unavailableReason">) {
  return <span className="min-w-0 wrap-anywhere">
    {label}
    {unavailableReason && <span className="block text-xs">{unavailableReason}</span>}
  </span>;
}

export function AgentComposerSourceMenu({ config, label, disabled, picker }: {
  config: NonNullable<AgentComposerControls["sources"]>;
  label: string;
  disabled: boolean;
  picker?: FileUploadPicker;
}) {
  return <Menu>
    <MenuTrigger ref={picker?.triggerRef} disabled={disabled} aria-describedby={picker?.describedBy}
      aria-label={label} title={label} render={<Button type="button" variant="ghost" size="icon-sm" />}>
      <Plus aria-hidden="true" />
    </MenuTrigger>
    <MenuPopup align="start" className="w-64 max-w-(--available-width)">
      {picker && <MenuItem onClick={picker.openFilePicker}>从设备选择</MenuItem>}
      {Array.from(groupedActions(config.options), ([group, options]) => <MenuGroup key={group ?? ""}>
        {group && <MenuGroupLabel>{group}</MenuGroupLabel>}
        {options.map((action) => <MenuItem key={action.id} label={action.label} disabled={Boolean(action.unavailableReason)}
          onClick={() => { if (!action.unavailableReason) config.onAction(action.id); }}>
          <ActionLabel {...action} />
        </MenuItem>)}
      </MenuGroup>)}
    </MenuPopup>
  </Menu>;
}

function ToolMenu({ config, active, disabled }: {
  config: NonNullable<AgentComposerControls["tools"]>;
  active: readonly string[];
  disabled: boolean;
}) {
  return <Menu>
    <MenuTrigger disabled={disabled} aria-label="工具" title="工具" data-slot="composer-tool-trigger"
      aria-description={active.length ? `已启用 ${active.length} 项` : undefined}
      render={<Button type="button" variant={active.length ? "secondary" : "ghost"} size="icon-sm" />}>
      <Wrench aria-hidden="true" />
    </MenuTrigger>
    <MenuPopup align="start" className="w-64 max-w-(--available-width)">
      {Array.from(groupedActions(config.options), ([group, options]) => <MenuGroup key={group ?? ""}>
        {group && <MenuGroupLabel>{group}</MenuGroupLabel>}
        {options.map(({ id, label, unavailableReason }) => <MenuCheckboxItem key={id}
          label={label} checked={active.includes(id)} disabled={Boolean(unavailableReason)}
          onCheckedChange={(checked) => config.onChange(checked ? [...active, id] : active.filter((value) => value !== id))}>
          <ActionLabel label={label} unavailableReason={unavailableReason} />
        </MenuCheckboxItem>)}
      </MenuGroup>)}
    </MenuPopup>
  </Menu>;
}

function SelectedTools({ config, active, disabled }: {
  config: NonNullable<AgentComposerControls["tools"]>;
  active: readonly string[];
  disabled: boolean;
}) {
  return <div role="group" aria-label="已启用工具" className="flex min-w-0 flex-wrap gap-(--ole-spacing-4)">
    {config.options.filter(({ id }) => active.includes(id)).map(({ id, label }) => (
      <Button key={id} variant="secondary" size="xs" className="max-w-full pointer-coarse:min-h-11"
        aria-label={`取消工具：${label}`} disabled={disabled} onClick={({ currentTarget: button }) => {
          const neighbor = button.nextElementSibling ?? button.previousElementSibling;
          const fallback = button.form?.querySelector<HTMLButtonElement>('[data-slot="composer-tool-trigger"]');
          (neighbor instanceof HTMLButtonElement ? neighbor : fallback)?.focus();
          config.onChange(active.filter((value) => value !== id));
        }}>
        <span className="truncate">{label}</span><X aria-hidden="true" />
      </Button>
    ))}
  </div>;
}

function Usage({ used, limit, unit, label = "上下文用量" }: NonNullable<AgentComposerControls["usage"]>) {
  const format = new Intl.NumberFormat();
  const usage = `${format.format(used)} / ${format.format(limit)} ${unit}`;
  return <div className="space-y-2 border-t border-border pt-(--ole-spacing-8)">
    <div aria-hidden="true" className="flex flex-wrap justify-between gap-(--ole-spacing-4) text-sm">
      <span>{label}</span><span className="wrap-anywhere tabular-nums">{usage}</span>
    </div>
    <Progress value={Math.min(used, limit)} max={limit} aria-label={label} aria-valuetext={usage} />
  </div>;
}

function VoiceActions({ voice, disabled }: { voice: AgentComposerVoiceControl; disabled: boolean }) {
  const VoiceIcon = voice.state === "idle" ? Mic : voice.state === "recording" ? Square : Spinner;
  const action = voice.state === "idle" ? voice.onStart : voice.state === "recording" ? voice.onStop : undefined;
  const cancel = voice.state === "idle" ? undefined : voice.onCancel;
  return <div className="flex min-w-0 max-w-full flex-wrap items-center gap-(--ole-spacing-4)">
    <Button type="button" variant={voice.state === "recording" ? "secondary" : "ghost"} size="icon-sm"
      aria-label={voice.label} title={voice.label}
      disabled={voice.state === "idle" && disabled} aria-disabled={voice.state === "processing" || undefined} onClick={action}>
      <VoiceIcon aria-hidden="true" />
    </Button>
    {voice.state === "processing" && <span className="sr-only" role="status">{voice.label}</span>}
    {voice.state !== "idle" && cancel && <Button type="button" variant="ghost" size="icon-sm"
      aria-label={voice.cancelLabel ?? "取消语音"} onClick={cancel}><X aria-hidden="true" /></Button>}
  </div>;
}

type ModelSettings = {
  config: NonNullable<AgentComposerControls["model"]>;
  model: AgentComposerModel;
  effort?: string;
};

function SettingRadio({ option, tier, selected, disabled, radioRef }: {
  option: AgentComposerOption & { description?: string };
  tier?: string;
  selected: boolean;
  disabled: boolean;
  radioRef?: Ref<HTMLSpanElement>;
}) {
  const id = useId();
  const descriptionId = [tier ? `${id}-tier` : null, option.description ? `${id}-brief` : null].filter(Boolean).join(" ");
  return <Label htmlFor={id} className={cn(
    "min-w-0 items-start gap-(--ole-spacing-8) rounded-md px-(--ole-spacing-8) py-(--ole-spacing-8) text-sm leading-5",
    selected && "bg-muted",
    disabled ? "cursor-not-allowed" : "cursor-pointer hover:bg-muted",
  )}>
    <Radio ref={radioRef} id={id} value={option.id} className="order-last mt-0.5"
      aria-labelledby={`${id}-label`} aria-describedby={descriptionId || undefined} />
    <span className="min-w-0 flex-1">
      <span className="flex min-w-0 flex-wrap items-center gap-(--ole-spacing-4)">
        <span id={`${id}-label`} className="wrap-anywhere">{option.label}</span>
        {tier && <Badge id={`${id}-tier`} size="sm" variant="secondary"
          className="h-auto max-w-full whitespace-normal wrap-anywhere">{tier}</Badge>}
      </span>
      {option.description && <span id={`${id}-brief`} className="block text-xs font-normal wrap-anywhere text-muted-foreground">
        {option.description}
      </span>}
    </span>
  </Label>;
}

function ModelChoices({ settings, disabled, selectedRef }: {
  settings: ModelSettings;
  disabled: boolean;
  selectedRef: Ref<HTMLSpanElement>;
}) {
  const { config, effort, model } = settings;
  const labelId = useId();
  return <div className="grid gap-(--ole-spacing-4)">
    <p id={labelId} className="text-sm font-medium">模型</p>
    <RadioGroup aria-labelledby={labelId} value={model.id} disabled={disabled} className="gap-(--ole-spacing-4)"
      onValueChange={(modelId) => {
        const next = config.options.find(({ id }) => id === modelId);
        if (!next || next.id === model.id) return;
        const effortId = selectEffort(next, effort);
        config.onChange(effortId === undefined ? { modelId } : { modelId, effortId });
      }}>
      {config.options.map((option) => <SettingRadio key={option.id} option={option} tier={option.tier}
        selected={model.id === option.id} disabled={disabled} radioRef={model.id === option.id ? selectedRef : undefined} />)}
    </RadioGroup>
  </div>;
}

function EffortSegment({ option, selected, isDefault }: {
  option: NonNullable<AgentComposerModel["efforts"]>[number];
  selected: boolean;
  isDefault: boolean;
}) {
  const id = useId();
  return <Label htmlFor={id} className={cn(
    "relative min-h-(--ole-interaction-min-hit-target) min-w-[min(4rem,100%)] max-w-full flex-1 justify-center rounded-sm border border-transparent px-(--ole-spacing-8) py-(--ole-spacing-4) text-xs leading-4",
    "has-[:focus-visible]:ring-[length:var(--ole-border-focus-ring-width)] has-[:focus-visible]:ring-ring",
    "has-[[aria-disabled=true]]:cursor-not-allowed has-[[aria-disabled=true]]:text-disabled-foreground",
    selected
      ? "border-[color:var(--ole-accent-blue-ui)] bg-[color:var(--ole-accent-blue-subtle-bg)] text-[color:var(--ole-accent-blue-subtle-fg)]"
      : "cursor-pointer hover:bg-accent",
  )}>
    <Radio id={id} value={option.id} aria-labelledby={`${id}-label`}
      aria-description={option.description ?? (isDefault ? "默认" : undefined)}
      className="absolute inset-0 size-full opacity-0 sm:size-full" />
    <span id={`${id}-label`} className="min-w-0 wrap-anywhere">{option.label}</span>
    {isDefault && <span className="text-xs font-normal">默认</span>}
  </Label>;
}

function EffortChoices({ settings, disabled, lastFixed }: {
  settings: ModelSettings;
  disabled: boolean;
  lastFixed: Map<string, string>;
}) {
  const { config, effort, model } = settings;
  const adaptiveLabelId = useId();
  if (!model.efforts?.length || effort === undefined) return null;
  const auto = model.efforts.find(({ id }) => id === model.autoEffortId);
  const fixed = model.efforts.filter(({ id }) => id !== auto?.id);
  const last = lastFixed.get(model.id);
  const firstFixed = fixed.find(({ id }) => id === last) ?? fixed.find(({ id }) => id === model.defaultEffort) ?? fixed[0];
  const isAdaptive = effort === auto?.id;
  const choices = auto && firstFixed ? fixed : model.efforts;

  function setEffort(effortId: string) {
    if (!model.efforts?.some(({ id }) => id === effortId) || effortId === effort) return;
    if (effortId !== auto?.id) lastFixed.set(model.id, effortId);
    else if (effort !== undefined && fixed.some(({ id }) => id === effort)) lastFixed.set(model.id, effort);
    config.onChange({ modelId: model.id, effortId });
  }

  return <div className="grid gap-(--ole-spacing-4) border-t border-border pt-(--ole-spacing-12)">
    {auto && firstFixed
      ? <Label htmlFor={adaptiveLabelId} className="min-h-(--ole-control-height-sm) justify-between text-sm">
        <span id={`${adaptiveLabelId}-caption`}>自适应思考</span>
        <Switch id={adaptiveLabelId} aria-labelledby={`${adaptiveLabelId}-caption`} checked={isAdaptive} disabled={disabled}
          onCheckedChange={(checked) => setEffort(checked ? auto.id : firstFixed.id)} />
      </Label>
      : <p className="text-sm font-medium">思考强度</p>}
    {(!isAdaptive || !firstFixed) && <RadioGroup aria-label="推理档位" value={effort} disabled={disabled}
      className="flex-row flex-wrap gap-(--ole-spacing-4) rounded-md bg-muted p-(--ole-spacing-4)" onValueChange={setEffort}>
      {choices.map((option) => <EffortSegment key={option.id} option={option}
        selected={effort === option.id} isDefault={option.id === model.defaultEffort} />)}
    </RadioGroup>}
  </div>;
}

function ReplySettings({ selection, thinking, disabled, config, usageLink, children }: {
  selection?: ModelSettings;
  thinking?: boolean;
  disabled: boolean;
  config?: AgentComposerControls["replySettings"];
  usageLink?: { usage: AgentComposerUsage; open: () => void };
  children: ReactNode;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const selected = useRef<HTMLSpanElement>(null);
  const returnFocus = useRef(false);
  const showUsage = useRef(false);
  const lastFixed = useRef(new Map<string, string>());
  const modelLabel = selection?.model.label;
  const effortLabel = thinking === false ? undefined
    : selection?.model.efforts?.find(({ id: effortId }) => effortId === selection.effort)?.label;
  const currentSelection = [modelLabel, effortLabel].filter(Boolean).join(" · ");
  return <Popover open={config?.open} triggerId={config ? id : undefined}
    onOpenChange={(open, { reason }) => {
      returnFocus.current = !open && !showUsage.current && (reason === "escape-key" || reason === "close-press");
      config?.onOpenChange(open);
    }}
    onOpenChangeComplete={(open) => {
      if (open || !showUsage.current) return;
      showUsage.current = false;
      usageLink?.open();
    }}>
    <PopoverTrigger id={id} ref={trigger} aria-label="模型与回复设置" aria-description={currentSelection || undefined}
      title={currentSelection || "模型与回复设置"} render={<Button type="button" variant="ghost" size="sm"
        className="min-w-0 max-w-full @max-sm/agent-actions:gap-(--ole-spacing-4) @max-sm/agent-actions:px-(--ole-spacing-4)" />}>
      <span className="max-w-28 truncate @max-sm/agent-actions:max-w-19">{modelLabel ?? "回复设置"}</span>
      {effortLabel && <Badge variant="secondary" size="sm" className="min-w-0 max-w-18">
        <span className="truncate">{effortLabel}</span>
      </Badge>}
      <ChevronDown aria-hidden="true" className="@max-sm/agent-actions:hidden" />
    </PopoverTrigger>
    <PopoverPopup align="end" side="top" className="w-88 max-w-(--available-width)"
      initialFocus={() => (!disabled ? selected.current : null) ?? close.current}
      finalFocus={() => returnFocus.current ? trigger.current : false}>
      <div className="flex items-center justify-between gap-(--ole-spacing-8)">
        <PopoverTitle className="text-base">模型与回复设置</PopoverTitle>
        <PopoverClose ref={close} aria-label="关闭模型与回复设置" render={<Button type="button" variant="ghost" size="icon-sm" />}>
          <X aria-hidden="true" />
        </PopoverClose>
      </div>
      <div className="mt-(--ole-spacing-8) grid min-w-0 gap-(--ole-spacing-12) text-sm">
        {selection && <>
          <ModelChoices settings={selection} disabled={disabled} selectedRef={selected} />
          {thinking !== false ? <EffortChoices settings={selection} disabled={disabled} lastFixed={lastFixed.current} />
            : selection.model.supportsThinking && selection.model.efforts?.length
              ? <p className="text-xs text-muted-foreground">开启 Thinking 后可调节推理档位。</p>
              : null}
        </>}
        {children}
        {usageLink && <>
          <AgentComposerUsageSummary usage={usageLink.usage} />
          <PopoverClose onClick={() => { showUsage.current = true; }}
            render={<Button type="button" variant="outline" size="sm" className="justify-self-start" />}>
            查看完整用量与费用 <ArrowRight aria-hidden="true" />
          </PopoverClose>
        </>}
      </div>
    </PopoverPopup>
  </Popover>;
}


export function configureAgentComposerControls(
  controls: AgentComposerControls | undefined,
  disabled: boolean,
  usageLink?: { usage: AgentComposerUsage; open: () => void },
) {
  const modelConfig = controls?.model;
  const model = modelConfig?.options.find(({ id }) => id === modelConfig.value) ?? modelConfig?.options[0];
  const effort = model && selectEffort(model, modelConfig?.effort);
  const thinkingConfig = controls?.thinking;
  const thinkingSupported = model?.supportsThinking === true;
  const thinking = thinkingConfig && (thinkingSupported && thinkingConfig.value);
  const tools = controls?.tools?.options.length ? controls.tools : undefined;
  const toolIds = tools && [...new Set(tools.value)].filter((id) =>
    tools.options.some((tool) => tool.id === id && !tool.unavailableReason));
  const styleConfig = controls?.responseStyle;
  const style = styleConfig?.options.find(({ id }) => id === styleConfig.value) ?? styleConfig?.options[0];
  const usageConfig = controls?.usage;
  const usage = usageConfig && Number.isFinite(usageConfig.used) && Number.isFinite(usageConfig.limit)
    && usageConfig.used >= 0 && usageConfig.limit > 0 && usageConfig.unit.trim() ? usageConfig : undefined;
  const voice = controls?.voice;

  const selection: ComposerRequestOptions | undefined = model || tools || style ? {
    ...(model ? { modelId: model.id } : {}),
    ...(thinking !== undefined ? { thinking } : {}),
    ...(thinking !== false && effort !== undefined ? { effortId: effort } : {}),
    ...(toolIds ? { toolIds } : {}),
    ...(style ? { responseStyleId: style.id } : {}),
  } : undefined;

  const modelSettings = modelConfig && model ? { config: modelConfig, model, effort } : undefined;
  const settings = model || style || usage ?
    <ReplySettings selection={modelSettings} thinking={thinking}
      disabled={disabled} config={controls?.replySettings} usageLink={usageLink}>
      {styleConfig && style && <Choice label="回答风格" options={styleConfig.options} value={style.id}
        disabled={disabled} onChange={styleConfig.onChange} />}
      {usage && !usageLink && <Usage {...usage} />}
    </ReplySettings> : undefined;

  const thinkingToggle = thinkingConfig && thinkingSupported ? <Toggle type="button" size="sm" aria-label="Thinking"
    data-slot="agent-thinking-toggle" pressed={thinking} disabled={disabled} onPressedChange={thinkingConfig.onChange}
    className="@max-sm/agent-actions:gap-(--ole-spacing-4) @max-sm/agent-actions:px-(--ole-spacing-4)">
    <Lightbulb aria-hidden="true" className="@max-[300px]/agent-actions:hidden" />Thinking
  </Toggle> : undefined;
  return {
    selection,
    toolbar: tools && toolIds ? <ToolMenu config={tools} active={toolIds} disabled={disabled} /> : undefined,
    selectedTools: tools && toolIds?.length ? <SelectedTools config={tools} active={toolIds} disabled={disabled} /> : undefined,
    trailingTools: thinkingToggle
      ? <div className="flex min-w-0 max-w-full items-center gap-(--ole-spacing-4)">{settings}{thinkingToggle}</div>
      : settings,
    submissionTools: voice ? <VoiceActions voice={voice} disabled={disabled} /> : undefined,
  };
}
