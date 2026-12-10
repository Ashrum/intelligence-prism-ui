"use client";

import { Check, ChevronDown, FileText, MessageSquareText, Mic, Paperclip, Plus, Square, Upload, Wrench, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode, type Ref } from "react";
import type { FileUploadPicker } from "../particles/file-upload.js";
import { cn } from "../cn.js";
import { Badge } from "../coss/badge.js";
import { Button } from "../coss/button.js";
import { Field, FieldLabel } from "../coss/field.js";
import { Label } from "../coss/label.js";
import { Menu, MenuCheckboxItem, MenuGroup, MenuGroupLabel, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "../coss/menu.js";
import { Popover, PopoverTitle, PopoverTrigger } from "../coss/popover.js";
import { Progress } from "../coss/progress.js";
import { RadioGroup, RadioPrimitive } from "../coss/radio-group.js";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../coss/select.js";
import { Spinner } from "../coss/spinner.js";
import { Switch } from "../coss/switch.js";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../coss/tooltip.js";
import {
  AgentComposerSettingsPopup, AgentComposerUsagePanel, formatCost, formatPercent, type AgentComposerUsage,
} from "./agent-composer-usage.js";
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
  description?: string;
  /** Optional compact document row; label remains the full accessible action name. */
  reference?: { title: string; version: string; typeLabel?: string };
  /** Decorative item icon. The action's label supplies its accessible name. */
  icon?: ReactNode;
  /** Keep the reason readable without offering the unavailable action. */
  unavailableReason?: string;
}

export type AgentComposerTool = AgentComposerSource;

export type AgentComposerVoiceControl =
  | { state: "idle"; label: string; onStart: () => void }
  | { state: "recording"; label: string; elapsedSeconds?: number; cancelLabel?: string; onStop: () => void; onCancel?: () => void }
  | { state: "processing"; label: string; cancelLabel?: string; onCancel?: () => void };

export interface AgentComposerControls {
  /** Optionally synchronize the model and Thinking popover with a host command. */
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

function ActionLabel({ label, description, icon }: { label: string; description?: string; icon: ReactNode }) {
  return <span className="flex min-w-0 items-start gap-(--ole-spacing-8)">
    <span aria-hidden="true" className="flex h-5 shrink-0 items-center [&>svg]:size-4">{icon}</span>
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="truncate text-sm font-medium leading-5">{label}</span>
      {description && <span className="truncate text-xs text-muted-foreground">{description}</span>}
    </span>
  </span>;
}

export function AgentComposerAddMenu({ sources, tools, activeTools, label, disabled, picker }: {
  sources?: AgentComposerControls["sources"];
  tools?: AgentComposerControls["tools"];
  activeTools: readonly string[];
  label: string;
  disabled: boolean;
  picker?: FileUploadPicker;
}) {
  const attachments = sources?.options.filter(source => !source.reference) ?? [];
  const references = sources?.options.filter(source => source.reference) ?? [];
  const hasAttachmentGroup = Boolean(picker || attachments.length);
  const hasSources = hasAttachmentGroup || references.length > 0;
  const name = hasSources ? (tools ? "添加" : label) : "工具";
  return <Menu>
    <MenuTrigger ref={picker?.triggerRef} disabled={disabled} aria-describedby={picker?.describedBy}
      aria-label={name} title={name} data-agent-composer-add-trigger=""
      aria-description={activeTools.length ? `已启用 ${activeTools.length} 项工具` : undefined}
      render={<Button type="button" variant={activeTools.length ? "secondary" : "ghost"} size="icon-sm" />}>
      <Plus aria-hidden="true" />
    </MenuTrigger>
    <MenuPopup align="start" side="top" className={cn(
      "w-80 max-w-[min(var(--available-width,100dvw),calc(100dvw-var(--ole-spacing-24)))]",
      "[&>div]:max-h-[min(var(--available-height),24rem,52dvh)] [&>div]:overscroll-y-contain",
    )}>
      {hasAttachmentGroup && <MenuGroup>
        <MenuGroupLabel>添加附件</MenuGroupLabel>
        {picker && <MenuItem label="从设备选择" aria-label="从设备选择" onClick={picker.openFilePicker}>
          <ActionLabel label="从设备选择" description="上传本地文件" icon={<Upload />} />
        </MenuItem>}
        {attachments.map(({ id, label, description, icon, unavailableReason }) => <MenuItem key={id}
          label={label} aria-label={label} aria-description={unavailableReason ?? description}
          disabled={Boolean(unavailableReason)} onClick={() => { if (!unavailableReason) sources?.onAction(id); }}>
          <ActionLabel label={label} description={unavailableReason ?? description} icon={icon ?? <Paperclip />} />
        </MenuItem>)}
      </MenuGroup>}
      {hasAttachmentGroup && references.length > 0 && <MenuSeparator />}
      {references.length > 0 && <MenuGroup>
        <MenuGroupLabel>引用材料</MenuGroupLabel>
        {references.map(({ id, label, reference, unavailableReason }) => reference && <MenuItem key={id}
          label={label} aria-label={label} aria-description={unavailableReason ?? reference.typeLabel}
          disabled={Boolean(unavailableReason)} onClick={() => { if (!unavailableReason) sources?.onAction(id); }}>
          <FileText aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate" title={unavailableReason ?? label}>{reference.title}</span>
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{[reference.version, reference.typeLabel].filter(Boolean).join(" · ")}</span>
        </MenuItem>)}
      </MenuGroup>}
      {hasSources && tools && <MenuSeparator />}
      {tools && <MenuGroup>
        <MenuGroupLabel>工具</MenuGroupLabel>
        {tools.options.map(({ id, label, description, icon, unavailableReason }) => <MenuCheckboxItem key={id}
          label={label} aria-label={label} aria-description={unavailableReason ?? description}
          checked={activeTools.includes(id)} disabled={Boolean(unavailableReason)} closeOnClick={false}
          className="grid-cols-[minmax(0,1fr)_1rem] pe-2"
          onCheckedChange={(checked) => tools.onChange(checked ? [...activeTools, id] : activeTools.filter((value) => value !== id))}
          render={(props, { checked }) => <div {...props}>
            <ActionLabel label={label} description={unavailableReason ?? description} icon={icon ?? <Wrench />} />
            {checked && <Check aria-hidden="true" className="size-4 text-[color:var(--ole-accent-blue-text)]" />}
          </div>} />)}
      </MenuGroup>}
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
          const fallback = button.form?.querySelector<HTMLButtonElement>('[data-agent-composer-add-trigger]');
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
  return <div className="space-y-2">
    <div aria-hidden="true" className="flex flex-wrap justify-between gap-(--ole-spacing-4) text-sm">
      <span>{label}</span><span className="wrap-anywhere tabular-nums">{usage}</span>
    </div>
    <Progress value={Math.min(used, limit)} max={limit} aria-label={label} aria-valuetext={usage} />
  </div>;
}

const voiceEqualizerColumns = [
  { dots: 2, delayMs: 0 },
  { dots: 4, delayMs: 130 },
  { dots: 3, delayMs: 260 },
  { dots: 4, delayMs: 90 },
  { dots: 2, delayMs: 210 },
] as const;

function formatVoiceDuration(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = String(Math.floor(safe / 60)).padStart(2, "0");
  const seconds = String(safe % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function VoiceDotEqualizer() {
  return <span data-slot="composer-voice-equalizer" aria-hidden="true"
    className="inline-flex h-4 items-end gap-[2.5px]">
    {voiceEqualizerColumns.map((column, colIndex) => (
      <span key={colIndex} className="flex flex-col-reverse gap-[2px]">
        {Array.from({ length: column.dots }, (_, dotIndex) => (
          <i key={dotIndex} className="block size-[2.5px] rounded-full bg-magenta-solid"
            style={{ animationDelay: `${column.delayMs + dotIndex * 85}ms` }} />
        ))}
      </span>
    ))}
  </span>;
}

function VoiceActions({ voice, disabled }: { voice: AgentComposerVoiceControl; disabled: boolean }) {
  const [internalSeconds, setInternalSeconds] = useState(0);
  const isRecording = voice.state === "recording";
  const controlledSeconds = isRecording ? voice.elapsedSeconds : undefined;

  useEffect(() => {
    if (!isRecording || controlledSeconds !== undefined) {
      setInternalSeconds(0);
      return;
    }
    setInternalSeconds(0);
    const timer = window.setInterval(() => {
      setInternalSeconds((previous) => previous + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecording, controlledSeconds]);

  if (voice.state === "recording") {
    const duration = formatVoiceDuration(controlledSeconds ?? internalSeconds);
    return <div data-slot="composer-voice-listening"
      className="inline-flex min-w-0 items-center gap-(--ole-spacing-8) rounded-full bg-muted py-0.5 ps-2.5 pe-0.5">
      <VoiceDotEqualizer />
      <span className="text-xs font-medium text-muted-foreground tabular-nums" aria-hidden="true">{duration}</span>
      <span className="sr-only" role="status">正在语音听写</span>
      <Button type="button" variant="magenta" size="icon-sm" className="size-7 rounded-full"
        aria-label={voice.label} title={voice.label} onClick={voice.onStop}>
        <Square aria-hidden="true" className="size-2.5 fill-current" />
      </Button>
    </div>;
  }

  const VoiceIcon = voice.state === "idle" ? Mic : Spinner;
  const action = voice.state === "idle" ? voice.onStart : voice.onCancel;
  return <div className="flex min-w-0 max-w-full flex-wrap items-center gap-(--ole-spacing-4)">
    <Button type="button" variant="ghost" size="icon-sm" className="rounded-full"
      aria-label={voice.label} title={voice.label}
      disabled={voice.state === "idle" && disabled}
      aria-disabled={(voice.state === "processing" && !action) || undefined}
      onClick={action}>
      <VoiceIcon aria-hidden="true" />
    </Button>
    {voice.state === "processing" && <span className="sr-only" role="status">{voice.label}</span>}
  </div>;
}

type ModelSettings = {
  config: NonNullable<AgentComposerControls["model"]>;
  model: AgentComposerModel;
  effort?: string;
};

function changeModel({ config, model, effort }: ModelSettings, modelId: string | null) {
  const next = config.options.find(({ id }) => id === modelId);
  if (!next || next.id === model.id) return;
  const effortId = selectEffort(next, effort);
  config.onChange(effortId === undefined ? { modelId: next.id } : { modelId: next.id, effortId });
}

function ModelRow({ option, selected, radioRef, onSelect }: {
  option: AgentComposerModel;
  selected: boolean;
  radioRef?: Ref<HTMLSpanElement>;
  onSelect: () => void;
}) {
  const id = useId();
  const details = [option.tier ? `${id}-tier` : undefined, option.description ? `${id}-brief` : undefined].filter(Boolean).join(" ");
  return <RadioPrimitive.Root ref={radioRef} value={option.id} aria-labelledby={`${id}-name`} aria-describedby={details || undefined}
    onClick={onSelect}
    className={cn(
      "grid min-w-0 grid-cols-[minmax(0,1fr)_var(--ole-spacing-16)] items-center gap-(--ole-spacing-8) rounded-lg px-2.5 py-2 outline-none pointer-coarse:min-h-10",
      "data-checked:bg-muted not-data-disabled:cursor-pointer not-data-disabled:hover:bg-accent data-disabled:text-disabled-foreground",
      "focus-visible:ring-[length:var(--ole-border-focus-ring-width)] focus-visible:ring-inset focus-visible:ring-ring",
    )}>
    <span className="min-w-0">
      <span className="flex flex-wrap items-center gap-(--ole-spacing-4)">
        <span id={`${id}-name`} className="text-sm font-medium wrap-anywhere">{option.label}</span>
        {option.tier && <Badge id={`${id}-tier`} size="sm" variant="secondary"
          className={cn("h-auto max-w-full whitespace-normal wrap-anywhere", selected && "border-input bg-card text-foreground")}>{option.tier}</Badge>}
      </span>
      {option.description && <span id={`${id}-brief`} className="block text-xs font-normal wrap-anywhere text-muted-foreground">
        {option.description}
      </span>}
    </span>
    {selected && <Check aria-hidden="true" className="size-4 text-[color:var(--ole-accent-blue-ui)]" />}
  </RadioPrimitive.Root>;
}

function EffortChoices({ settings, disabled }: {
  settings: ModelSettings;
  disabled: boolean;
}) {
  const { config, effort, model } = settings;
  const hintId = useId();
  const efforts = model.efforts;
  const activeOption = efforts?.find(({ id }) => id === effort);
  if (!efforts || !activeOption) return null;
  const adaptive = efforts.find(({ id }) => id === model.autoEffortId);
  const choices = adaptive ? [adaptive, ...efforts.filter(({ id }) => id !== adaptive.id)] : efforts;
  const hint = activeOption.description ?? (activeOption.id === adaptive?.id
    ? "根据任务自动选择推理强度。" : `每次请求使用「${activeOption.label}」档位。`);

  function setEffort(effortId: string) {
    if (!efforts?.some(({ id }) => id === effortId) || effortId === effort) return;
    config.onChange({ modelId: model.id, effortId });
  }

  return <div data-slot="agent-composer-effort-content" className="min-w-0">
    <RadioGroup aria-label="推理档位" aria-describedby={hintId} value={effort} disabled={disabled}
      className="grid w-full auto-cols-fr grid-flow-col gap-0.5 rounded-lg bg-muted p-1" onValueChange={setEffort}>
      {choices.map((option) => <RadioPrimitive.Root key={option.id} value={option.id}
        aria-description={option.description ?? (option.id === model.defaultEffort ? "默认" : undefined)}
        className={cn(
          "flex min-h-(--ole-interaction-min-hit-target) min-w-0 items-center justify-center rounded-md px-2 py-1 text-xs font-medium text-muted-foreground outline-none",
          "data-checked:bg-card data-checked:text-foreground data-checked:shadow-xs not-data-disabled:cursor-pointer not-data-disabled:hover:text-foreground",
          "data-disabled:text-disabled-foreground focus-visible:ring-[length:var(--ole-border-focus-ring-width)] focus-visible:ring-inset focus-visible:ring-ring",
        )}>
        <span className="truncate" title={option.label}>{option.label}</span>
      </RadioPrimitive.Root>)}
    </RadioGroup>
    <p id={hintId} title={hint} className="truncate px-2.5 pt-1 text-xs text-muted-foreground">{hint}</p>
  </div>;
}

function contextPercent(usage: AgentComposerUsage | undefined) {
  const used = usage?.context?.usedTokens;
  const capacity = usage?.context?.capacityTokens;
  return typeof used === "number" && Number.isFinite(used) && used >= 0 &&
    typeof capacity === "number" && Number.isFinite(capacity) && capacity > 0 ? used / capacity * 100 : undefined;
}

function ContextRing({ percent }: { percent?: number }) {
  const radius = 10;
  const circumference = 2 * Math.PI * radius;
  const known = percent !== undefined && Number.isFinite(percent);
  // Keep nonzero use visible at icon size. The tooltip reports the measured percentage.
  const arc = known && percent > 0 ? Math.max(2, circumference * Math.min(percent, 100) / 100) : 0;
  return <svg viewBox="0 0 24 24" aria-hidden="true" data-slot="agent-composer-usage-ring" className="size-5 shrink-0 -rotate-90">
    <circle cx="12" cy="12" r={radius} fill="none" strokeWidth="2"
      strokeDasharray={known ? undefined : "2 2"} className="stroke-input" />
    {arc > 0 && <circle cx="12" cy="12" r={radius} fill="none" strokeWidth="3" strokeLinecap="round"
      strokeDasharray={circumference} strokeDashoffset={circumference - arc} className="stroke-[color:var(--ole-accent-blue-ui)]" />}
  </svg>;
}

function ToolbarPanel({ label, description, icon, triggerText, effortText, initialFocus, state, children }: {
  label: string;
  description?: string;
  icon?: ReactNode;
  triggerText?: string;
  effortText?: string;
  initialFocus?: () => HTMLElement | null;
  state?: AgentComposerControls["replySettings"];
  children: ReactNode | ((closeSelection: () => void) => ReactNode);
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const [open, setOpen] = useState(false);
  const active = state?.open ?? open;

  function updateOpen(next: boolean, restoreFocus: boolean) {
    returnFocus.current = restoreFocus;
    if (state) state.onOpenChange(next);
    else setOpen(next);
  }

  return <Popover open={active} triggerId={state ? id : undefined}
    onOpenChange={(next, details) => updateOpen(next, !next && details.reason === "escape-key")}>
    <Tooltip disabled={active}>
      <TooltipTrigger render={<PopoverTrigger id={id} ref={trigger} aria-label={label} aria-description={description}
        render={<Button type="button" variant="ghost" size={triggerText ? "sm" : "icon-sm"}
          className={triggerText ? "min-w-0 max-w-full shrink rounded-full @max-sm/agent-actions:gap-(--ole-spacing-4) @max-sm/agent-actions:px-(--ole-spacing-4)" : undefined} />} />}>
        {icon}
        {triggerText && <>
          <span className="min-w-0 max-w-28 truncate @max-sm/agent-actions:max-w-19">{triggerText}</span>
          {effortText && <>
            <span aria-hidden="true" className="shrink-0 text-muted-foreground">·</span>
            <span className="max-w-20 shrink-0 truncate text-muted-foreground @max-sm/agent-actions:max-w-12">{effortText}</span>
          </>}
          <ChevronDown aria-hidden="true" className="size-3 shrink-0 @max-sm/agent-actions:hidden" />
        </>}
      </TooltipTrigger>
      <TooltipPopup>{description ?? label}</TooltipPopup>
    </Tooltip>
    <AgentComposerSettingsPopup initialFocus={initialFocus}
      finalFocus={() => returnFocus.current ? trigger.current : false}>
      <PopoverTitle className="sr-only">{label}</PopoverTitle>
      <div className="space-y-(--ole-spacing-8)">{typeof children === "function" ? children(() => updateOpen(false, true)) : children}</div>
    </AgentComposerSettingsPopup>
  </Popover>;
}

function ModelThinkingPanel({ settings, thinking, thinkingControl, state, disabled, children }: {
  settings: ModelSettings;
  thinking?: boolean;
  thinkingControl?: AgentComposerControls["thinking"];
  state?: AgentComposerControls["replySettings"];
  disabled: boolean;
  children?: ReactNode;
}) {
  const { model, config, effort } = settings;
  const selectedModel = useRef<HTMLSpanElement>(null);
  const modelLabelId = useId();
  const thinkingId = useId();
  const thinkingToggle = model.supportsThinking ? thinkingControl : undefined;
  const showEffort = thinking !== false && effort !== undefined;
  const activeEffort = model.efforts?.find(({ id }) => id === effort)?.label;
  const effortText = thinking === false ? undefined : activeEffort ?? (thinking ? "深度思考" : undefined);
  const description = `${model.label} · ${effortText ?? "普通模式"}`;
  return <ToolbarPanel label="模型与思考" triggerText={model.label} effortText={effortText} description={description} state={state}
    initialFocus={() => disabled ? null : selectedModel.current}>
    {(closeSelection) => <>
      <div>
        <p id={modelLabelId} className="px-2.5 pt-0.5 pb-1 text-xs font-medium text-muted-foreground">模型</p>
        <RadioGroup aria-labelledby={modelLabelId} value={model.id} disabled={disabled}
          className={cn("min-w-0 gap-0.5", config.options.length > 4 && "max-h-40 overflow-y-auto overscroll-y-contain")}
          onValueChange={(modelId: string) => changeModel(settings, modelId)}>
          {config.options.map((option) => {
            const selected = option.id === model.id;
            return <ModelRow key={option.id} option={option} selected={selected} radioRef={selected ? selectedModel : undefined}
              onSelect={() => { if (!disabled) closeSelection(); }} />;
          })}
        </RadioGroup>
      </div>
      {(thinkingToggle || showEffort) && <div className="border-t border-border pt-1">
        {thinkingToggle && <Label htmlFor={thinkingId} className="flex w-full items-center justify-between px-2.5 py-1.5 text-sm">
          <span id={`${thinkingId}-caption`}>深度思考</span>
          <Switch id={thinkingId} aria-labelledby={`${thinkingId}-caption`} checked={thinking === true} disabled={disabled}
            className="data-checked:not-data-disabled:bg-[color:var(--ole-accent-blue-ui)] data-checked:not-data-disabled:hover:bg-[color:var(--ole-accent-blue-ui)]"
            onCheckedChange={thinkingToggle.onChange} />
        </Label>}
        {showEffort && <EffortChoices settings={settings} disabled={disabled} />}
      </div>}
      {children}
    </>}
  </ToolbarPanel>;
}


export function configureAgentComposerControls(
  controls: AgentComposerControls | undefined,
  disabled: boolean,
  usage?: AgentComposerUsage,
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
  const legacyUsage = usageConfig && Number.isFinite(usageConfig.used) && Number.isFinite(usageConfig.limit)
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
  const fallbackSettings = modelSettings ? undefined : controls?.replySettings;
  const responseChoice = styleConfig && style ? <Choice label="回答风格" options={styleConfig.options} value={style.id}
    disabled={disabled} onChange={styleConfig.onChange} /> : undefined;
  const responseSettings = !modelSettings && responseChoice ? <ToolbarPanel label="回复设置" state={fallbackSettings}
    icon={<MessageSquareText aria-hidden="true" />}>{responseChoice}</ToolbarPanel> : undefined;
  const modelPanel = modelSettings ? <ModelThinkingPanel settings={modelSettings} thinking={thinking}
    thinkingControl={thinkingConfig} disabled={disabled} state={controls?.replySettings}>{responseChoice}</ModelThinkingPanel> : undefined;
  const percent = usage ? contextPercent(usage) : legacyUsage && legacyUsage.used / legacyUsage.limit * 100;
  const contextText = percent !== undefined && Number.isFinite(percent)
    ? `${(!usage && legacyUsage?.label) || "上下文占用"} ${formatPercent(percent)}`
    : usage?.context?.capacityTokens === null ? "上下文无上限" : "上下文占用暂无数据";
  const usageDescription = usage?.cost ? `${contextText} · ${formatCost(usage.cost)}` : contextText;
  const metrics = usage || legacyUsage ? <ToolbarPanel label={usage ? "用量与额度" : "用量与费用"}
    description={usageDescription} state={responseSettings ? undefined : fallbackSettings}
    icon={<ContextRing percent={percent} />}>
    {usage ? <AgentComposerUsagePanel usage={usage} model={model} /> : legacyUsage && <Usage {...legacyUsage} />}
  </ToolbarPanel> : undefined;
  const settingsPanel = modelPanel ?? responseSettings;

  return {
    selection,
    toolbar: undefined,
    selectedTools: tools && toolIds?.length ? <SelectedTools config={tools} active={toolIds} disabled={disabled} /> : undefined,
    trailingTools: settingsPanel || metrics ? <>{settingsPanel}{metrics}</> : undefined,
    submissionTools: voice ? <VoiceActions voice={voice} disabled={disabled} /> : undefined,
  };
}
