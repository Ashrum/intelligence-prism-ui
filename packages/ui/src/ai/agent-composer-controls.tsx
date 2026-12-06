"use client";

import { ChevronDown, ChevronLeft, ChevronRight, Lightbulb, MessageSquareText, Mic, Paperclip, Plus, Square, Upload, Wrench, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import type { FileUploadPicker } from "../particles/file-upload.js";
import { cn } from "../cn.js";
import { Badge } from "../coss/badge.js";
import { Button } from "../coss/button.js";
import { Field, FieldLabel } from "../coss/field.js";
import { Label } from "../coss/label.js";
import { Menu, MenuCheckboxItem, MenuGroup, MenuGroupLabel, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "../coss/menu.js";
import { Popover, PopoverClose, PopoverPopup, PopoverTitle, PopoverTrigger } from "../coss/popover.js";
import { Progress } from "../coss/progress.js";
import { Radio, RadioGroup } from "../coss/radio-group.js";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../coss/select.js";
import { Spinner } from "../coss/spinner.js";
import { Switch } from "../coss/switch.js";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../coss/tooltip.js";
import { AgentComposerLimitsTab, AgentComposerSettingsPopup, AgentComposerUsageTab, type AgentComposerUsage } from "./agent-composer-usage.js";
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
  /** Decorative item icon. The action's label supplies its accessible name. */
  icon?: ReactNode;
  /** Keep the reason readable without offering the unavailable action. */
  unavailableReason?: string;
}

export type AgentComposerTool = AgentComposerSource;

export type AgentComposerVoiceControl =
  | { state: "idle"; label: string; onStart: () => void }
  | { state: "recording"; label: string; cancelLabel?: string; onStop: () => void; onCancel: () => void }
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
    <span className="flex min-w-0 flex-wrap items-baseline gap-x-(--ole-spacing-8) gap-y-0.5">
      <span className="font-medium wrap-anywhere">{label}</span>
      {description && <span className="min-w-0 wrap-anywhere text-xs text-muted-foreground">{description}</span>}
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
  const hasSources = Boolean(picker || sources?.options.length);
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
      {hasSources && <MenuGroup>
        <MenuGroupLabel>添加内容</MenuGroupLabel>
        {picker && <MenuItem label="从设备选择" aria-label="从设备选择" onClick={picker.openFilePicker}>
          <ActionLabel label="从设备选择" description="上传本地文件" icon={<Upload />} />
        </MenuItem>}
        {sources?.options.map(({ id, label, description, icon, unavailableReason }) => <MenuItem key={id}
          label={label} aria-label={label} aria-description={unavailableReason ?? description}
          disabled={Boolean(unavailableReason)} onClick={() => { if (!unavailableReason) sources.onAction(id); }}>
          <ActionLabel label={label} description={unavailableReason ?? description} icon={icon ?? <Paperclip />} />
        </MenuItem>)}
      </MenuGroup>}
      {hasSources && tools && <MenuSeparator />}
      {tools && <MenuGroup>
        <MenuGroupLabel>工具</MenuGroupLabel>
        {tools.options.map(({ id, label, description, icon, unavailableReason }) => <MenuCheckboxItem key={id}
          label={label} aria-label={label} aria-description={unavailableReason ?? description}
          checked={activeTools.includes(id)} disabled={Boolean(unavailableReason)} closeOnClick={false}
          onCheckedChange={(checked) => tools.onChange(checked ? [...activeTools, id] : activeTools.filter((value) => value !== id))}>
          <ActionLabel label={label} description={unavailableReason ?? description} icon={icon ?? <Wrench />} />
        </MenuCheckboxItem>)}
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

function changeModel({ config, model, effort }: ModelSettings, modelId: string | null) {
  const next = config.options.find(({ id }) => id === modelId);
  if (!next || next.id === model.id) return;
  const effortId = selectEffort(next, effort);
  config.onChange(effortId === undefined ? { modelId: next.id } : { modelId: next.id, effortId });
}

function ModelRow({ option, selected, disabled, radioRef }: {
  option: AgentComposerModel;
  selected: boolean;
  disabled: boolean;
  radioRef?: Ref<HTMLSpanElement>;
}) {
  const id = useId();
  const details = [option.tier ? `${id}-tier` : undefined, option.description ? `${id}-brief` : undefined].filter(Boolean).join(" ");
  return <Label htmlFor={id} className={cn(
    "grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-(--ole-spacing-8) rounded-md px-(--ole-spacing-8) py-1.5 text-sm leading-4 pointer-coarse:min-h-10",
    selected && "bg-muted",
    disabled ? "cursor-not-allowed text-disabled-foreground" : "cursor-pointer hover:bg-muted",
  )}>
    <span className="min-w-0">
      <span className="flex flex-wrap items-center gap-(--ole-spacing-4)">
        <span id={`${id}-name`} className="wrap-anywhere">{option.label}</span>
        {option.tier && <Badge id={`${id}-tier`} size="sm" variant="secondary"
          className="h-auto max-w-full whitespace-normal wrap-anywhere">{option.tier}</Badge>}
      </span>
      {option.description && <span id={`${id}-brief`} className="block text-xs font-normal wrap-anywhere text-muted-foreground">
        {option.description}
      </span>}
    </span>
    <Radio ref={radioRef} id={id} value={option.id} aria-labelledby={`${id}-name`} aria-describedby={details || undefined} />
  </Label>;
}


function RadioSegment({ option, selected, isDefault = false }: {
  option: AgentComposerOption & { description?: string };
  selected: boolean;
  isDefault?: boolean;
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

  return <div className="grid gap-(--ole-spacing-4)">
    {auto && firstFixed
      ? <Label htmlFor={adaptiveLabelId} className="min-h-(--ole-control-height-sm) justify-between text-sm">
        <span id={`${adaptiveLabelId}-caption`}>自适应思考</span>
        <Switch id={adaptiveLabelId} aria-labelledby={`${adaptiveLabelId}-caption`} checked={isAdaptive} disabled={disabled}
          onCheckedChange={(checked) => setEffort(checked ? auto.id : firstFixed.id)} />
      </Label>
      : <p className="text-sm font-medium">思考强度</p>}
    {(!isAdaptive || !firstFixed) && <RadioGroup aria-label="推理档位" value={effort} disabled={disabled}
      className="flex-row flex-wrap gap-(--ole-spacing-4) rounded-md bg-muted p-(--ole-spacing-4)" onValueChange={setEffort}>
      {choices.map((option) => <RadioSegment key={option.id} option={option}
        selected={effort === option.id} isDefault={option.id === model.defaultEffort} />)}
    </RadioGroup>}
  </div>;
}

const percentFormat = new Intl.NumberFormat("zh-CN", { style: "percent", maximumFractionDigits: 2 });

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
  const strokeOffset = known ? circumference * (1 - Math.min(percent, 100) / 100) : circumference;
  return <svg viewBox="0 0 24 24" aria-hidden="true" data-slot="agent-composer-usage-ring" className="size-4 shrink-0 -rotate-90">
    <circle cx="12" cy="12" r={radius} fill="none" strokeWidth="2.5"
      strokeDasharray={known ? undefined : "2 2"} className="stroke-input" />
    {known && <circle cx="12" cy="12" r={radius} fill="none" strokeWidth="2.5"
      strokeDasharray={circumference} strokeDashoffset={strokeOffset} className="stroke-[color:var(--ole-accent-blue-ui)]" />}
  </svg>;
}

type SecondaryPlacement = "inline" | "left" | "right";

interface SecondaryPanel {
  label: string;
  value?: string;
  identity?: string;
  triggerSlot?: string;
  children: ReactNode;
}

function secondaryPlacement(popup: HTMLElement | null): SecondaryPlacement {
  if (!popup) return "inline";
  const view = popup.ownerDocument.defaultView;
  if (!view || view.matchMedia("(max-width: 599px)").matches) return "inline";
  const viewport = view.visualViewport;
  if (viewport && viewport.width <= 599) return "inline";
  const viewLeft = viewport?.offsetLeft ?? 0;
  const viewRight = viewLeft + (viewport?.width ?? popup.ownerDocument.documentElement.clientWidth);
  const rem = Number.parseFloat(view.getComputedStyle(popup.ownerDocument.documentElement).fontSize);
  const requiredWidth = (Number.isFinite(rem) ? rem : 16) * 16 + 8 + 12;
  const { left, right } = popup.getBoundingClientRect();
  if (viewRight - right >= requiredWidth) return "right";
  if (left - viewLeft >= requiredWidth) return "left";
  return "inline";
}

function ToolbarPanel({ label, description, tooltip, icon, triggerText, initialFocus, state, children, secondary }: {
  label: string;
  description?: string;
  tooltip?: string;
  icon: ReactNode;
  triggerText?: string;
  initialFocus?: () => HTMLElement | null;
  state?: AgentComposerControls["replySettings"];
  children: ReactNode;
  secondary?: SecondaryPanel;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const secondaryTrigger = useRef<HTMLButtonElement>(null);
  const secondaryClose = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLElement>(null);
  const returnFocus = useRef(false);
  const returnSecondaryFocus = useRef(false);
  const returnInlineFocus = useRef(false);
  const savedScroll = useRef(0);
  const lastSide = useRef<"left" | "right">("right");
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<SecondaryPlacement | null>(null);
  const active = state?.open ?? open;
  const inline = !!secondary && placement === "inline";
  const side = placement === "inline" ? null : placement;
  const secondaryIdentity = secondary?.identity ?? secondary?.label;

  useLayoutEffect(() => {
    setPlacement(null);
    returnInlineFocus.current = false;
  }, [active, secondaryIdentity]);

  useLayoutEffect(() => {
    if (!active) return;
    const viewport = popup.current?.querySelector<HTMLElement>('[data-slot="popover-viewport"]');
    if (inline) {
      if (viewport) viewport.scrollTop = 0;
      back.current?.focus({ preventScroll: true });
    } else if (returnInlineFocus.current) {
      returnInlineFocus.current = false;
      if (viewport) viewport.scrollTop = savedScroll.current;
      secondaryTrigger.current?.focus({ preventScroll: true });
    }
  }, [active, inline]);

  useEffect(() => {
    if (!active || !side) return;
    const view = popup.current?.ownerDocument.defaultView;
    if (!view) return;
    function fitSecondary() {
      const next = secondaryPlacement(popup.current);
      if (next === "inline") {
        savedScroll.current = popup.current?.querySelector<HTMLElement>('[data-slot="popover-viewport"]')?.scrollTop ?? 0;
      } else lastSide.current = next;
      setPlacement(next);
    }
    view.addEventListener("resize", fitSecondary);
    view.visualViewport?.addEventListener("resize", fitSecondary);
    return () => {
      view.removeEventListener("resize", fitSecondary);
      view.visualViewport?.removeEventListener("resize", fitSecondary);
    };
  }, [active, side]);

  function goBack() {
    returnInlineFocus.current = true;
    setPlacement(null);
  }

  return <Popover open={active} triggerId={state ? id : undefined} onOpenChange={(next, details) => {
    const { reason } = details;
    if (!next && reason === "escape-key" && inline) {
      details.cancel();
      goBack();
      return;
    }
    returnFocus.current = !next && (reason === "escape-key" || reason === "close-press");
    if (state) state.onOpenChange(next);
    else setOpen(next);
  }}>
    <Tooltip disabled={active}>
      <TooltipTrigger render={<PopoverTrigger id={id} ref={trigger} aria-label={label} aria-description={description}
        render={<Button type="button" variant="ghost" size={triggerText ? "sm" : "icon-sm"}
          className={triggerText ? "min-w-0 max-w-full @max-sm/agent-actions:gap-(--ole-spacing-4) @max-sm/agent-actions:px-(--ole-spacing-4)" : undefined} />} />}>
        {icon}
        {triggerText && <>
          <span className="min-w-0 max-w-28 truncate @max-sm/agent-actions:max-w-19">{triggerText}</span>
          <ChevronDown aria-hidden="true" className="size-3 shrink-0" />
        </>}
      </TooltipTrigger>
      <TooltipPopup>{tooltip ?? label}</TooltipPopup>
    </Tooltip>
    <AgentComposerSettingsPopup initialFocus={() => initialFocus?.() ?? close.current}
      finalFocus={() => returnFocus.current ? trigger.current : false}>
      <div className="space-y-(--ole-spacing-8)">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-(--ole-spacing-4) bg-popover">
          {inline && <Button ref={back} type="button" variant="ghost" size="icon-sm" aria-label={`返回${label}`} onClick={goBack}>
            <ChevronLeft aria-hidden="true" />
          </Button>}
          <PopoverTitle className="flex-1 text-sm">{inline ? secondary.label : label}</PopoverTitle>
          {!inline && <PopoverClose ref={close} aria-label={`关闭${label}`} render={<Button type="button" variant="ghost" size="icon-sm" />}>
            <X aria-hidden="true" />
          </PopoverClose>}
        </div>
        {inline ? secondary.children : <>
          {children}
          {secondary && <Popover open={side !== null} onOpenChange={(next, details) => {
            if (!next) {
              returnSecondaryFocus.current = details.reason === "escape-key" || details.reason === "close-press";
              setPlacement(null);
              return;
            }
            popup.current = secondaryTrigger.current?.closest<HTMLElement>('[data-slot="popover-popup"]') ?? null;
            const target = secondaryPlacement(popup.current);
            if (target === "inline") {
              details.cancel();
              savedScroll.current = popup.current?.querySelector<HTMLElement>('[data-slot="popover-viewport"]')?.scrollTop ?? 0;
            } else lastSide.current = target;
            returnSecondaryFocus.current = false;
            setPlacement(target);
          }}>
            <PopoverTrigger ref={secondaryTrigger} aria-label={secondary.label} aria-description={secondary.value}
              data-slot={secondary.triggerSlot}
              render={<Button type="button" variant="ghost" size="sm" className="w-full min-w-0 justify-start" />}>
              <span className="min-w-0 flex-1 truncate text-start">{secondary.label}</span>
              {secondary.value && <span className="min-w-0 max-w-28 truncate text-muted-foreground">{secondary.value}</span>}
              <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
            </PopoverTrigger>
            <PopoverPopup anchor={popup} side={side ?? lastSide.current} align="start" sideOffset={8} collisionPadding={12}
              collisionAvoidance={{ side: "flip", align: "shift", fallbackAxisSide: "none" }}
              positionerClassName="w-64 max-w-[min(var(--available-width,100dvw),calc(100dvw-var(--ole-spacing-24)))]"
              viewportClassName="max-h-[min(var(--available-height,100dvh),52dvh,21rem)] overscroll-y-contain"
              className="w-full min-w-0" initialFocus={secondaryClose}
              finalFocus={() => returnSecondaryFocus.current ? secondaryTrigger.current : false}>
              <div className="space-y-(--ole-spacing-8)">
                <div className="sticky top-0 z-10 flex items-center justify-between gap-(--ole-spacing-4) bg-popover">
                  <PopoverTitle className="text-sm">{secondary.label}</PopoverTitle>
                  <PopoverClose ref={secondaryClose} aria-label={`关闭${secondary.label}`}
                    render={<Button type="button" variant="ghost" size="icon-sm" />}>
                    <X aria-hidden="true" />
                  </PopoverClose>
                </div>
                {secondary.children}
              </div>
            </PopoverPopup>
          </Popover>}
        </>}
      </div>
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
  const lastFixed = useRef(new Map<string, string>());
  const thinkingId = useId();
  const activeEffort = model.efforts?.find(({ id }) => id === effort)?.label;
  const modeLabel = thinking ? "Thinking" : thinking === undefined && activeEffort ? `推理档位 ${activeEffort}` : "普通模式";
  const description = `${model.label} · ${modeLabel}`;
  return <ToolbarPanel label="模型与思考" triggerText={model.label} description={description} tooltip={description} state={state}
    initialFocus={() => disabled ? null : selectedModel.current}
    secondary={thinking !== false && effort !== undefined ? {
      label: "推理档位",
      value: activeEffort,
      identity: model.id,
      triggerSlot: "agent-composer-effort-trigger",
      children: <div data-slot="agent-composer-effort-content">
        <EffortChoices settings={settings} disabled={disabled} lastFixed={lastFixed.current} />
      </div>,
    } : undefined}
    icon={thinking ? <Lightbulb aria-hidden="true" className="size-4 text-[color:var(--ole-accent-blue-subtle-fg)]" />
      : <MessageSquareText aria-hidden="true" className="size-4" />}>
    <RadioGroup aria-label="模型" value={model.id} disabled={disabled}
      className={cn("min-w-0 gap-(--ole-spacing-4)",
        config.options.length > 4 && "max-h-40 overflow-y-auto overscroll-y-contain p-1")}
      onValueChange={(modelId: string) => changeModel(settings, modelId)}>
      {config.options.map((option) => {
        const selected = option.id === model.id;
        return <ModelRow key={option.id} option={option} selected={selected} disabled={disabled}
          radioRef={selected ? selectedModel : undefined} />;
      })}
    </RadioGroup>
    {thinkingControl && model.supportsThinking && <Label htmlFor={thinkingId}
      className="min-h-(--ole-control-height-sm) justify-between border-t border-border pt-(--ole-spacing-8) text-sm">
      <span id={`${thinkingId}-caption`}>Thinking</span>
      <Switch id={thinkingId} aria-labelledby={`${thinkingId}-caption`} checked={thinking === true} disabled={disabled}
        onCheckedChange={thinkingControl.onChange} />
    </Label>}
    {children}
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
    ? `${(!usage && legacyUsage?.label) || "上下文占用"} ${percentFormat.format(percent / 100)}`
    : usage?.context?.capacityTokens === null ? "上下文无上限" : "上下文占用暂无数据";
  const metrics = usage || legacyUsage ? <ToolbarPanel label={usage ? "用量与额度" : "用量与费用"}
    description={contextText} state={responseSettings ? undefined : fallbackSettings}
    icon={<ContextRing percent={percent} />}
    secondary={usage ? {
      label: "模型额度",
      triggerSlot: "agent-composer-limits-trigger",
      children: <AgentComposerLimitsTab usage={usage} />,
    } : undefined}>
    {usage ? <AgentComposerUsageTab usage={usage} /> : legacyUsage && <Usage {...legacyUsage} />}
  </ToolbarPanel> : undefined;

  return {
    selection,
    toolbar: metrics,
    selectedTools: tools && toolIds?.length ? <SelectedTools config={tools} active={toolIds} disabled={disabled} /> : undefined,
    trailingTools: modelPanel ?? responseSettings,
    submissionTools: voice ? <VoiceActions voice={voice} disabled={disabled} /> : undefined,
  };
}
