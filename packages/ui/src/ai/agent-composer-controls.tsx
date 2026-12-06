"use client";

import { ChevronDown, Mic, Plus, Square, Wrench, X } from "lucide-react";
import { useId, useRef, type ReactNode } from "react";
import type { FileUploadPicker } from "../particles/file-upload.js";
import { Button } from "../coss/button.js";
import { Field, FieldLabel } from "../coss/field.js";
import { Menu, MenuCheckboxItem, MenuGroup, MenuGroupLabel, MenuItem, MenuPopup, MenuTrigger } from "../coss/menu.js";
import { Popover, PopoverPopup, PopoverTitle, PopoverTrigger } from "../coss/popover.js";
import { Progress } from "../coss/progress.js";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../coss/select.js";
import { Spinner } from "../coss/spinner.js";
import type { ComposerRequestOptions } from "./draft.js";

export interface AgentComposerOption {
  id: string;
  label: string;
}

export interface AgentComposerModel extends AgentComposerOption {
  efforts?: readonly AgentComposerOption[];
  defaultEffort?: string;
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
    <MenuTrigger disabled={disabled} aria-label="工具" title="工具"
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

function ReplySettings({ modelLabel, children }: { modelLabel?: string; children: ReactNode }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  return <Popover onOpenChange={(open, details) => {
    returnFocus.current = !open && details.reason === "escape-key";
  }}>
    <PopoverTrigger ref={trigger} aria-label="模型与回复设置" title={modelLabel ?? "模型与回复设置"}
      render={<Button type="button" variant="ghost" size="sm" className="min-w-0" />}>
      <span className="max-w-28 truncate">{modelLabel ?? "回复设置"}</span><ChevronDown aria-hidden="true" />
    </PopoverTrigger>
    <PopoverPopup align="end" side="top" className="w-64 max-w-(--available-width)"
      finalFocus={() => returnFocus.current ? trigger.current : false}>
      <PopoverTitle>模型与回复设置</PopoverTitle>
      <div className="mt-2 grid min-w-0 gap-(--ole-spacing-12)">{children}</div>
    </PopoverPopup>
  </Popover>;
}

export function configureAgentComposerControls(controls: AgentComposerControls | undefined, disabled: boolean) {
  const modelConfig = controls?.model;
  const model = modelConfig?.options.find(({ id }) => id === modelConfig.value) ?? modelConfig?.options[0];
  const effort = model && selectEffort(model, modelConfig?.effort);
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
    ...(effort !== undefined ? { effortId: effort } : {}),
    ...(toolIds ? { toolIds } : {}),
    ...(style ? { responseStyleId: style.id } : {}),
  } : undefined;

  const settings = model || style || usage ? <ReplySettings modelLabel={model?.label}>
    {modelConfig && model && <Choice label="模型" options={modelConfig.options} value={model.id} disabled={disabled}
      onChange={(modelId) => {
        const next = modelConfig.options.find(({ id }) => id === modelId);
        if (!next) return;
        const effortId = selectEffort(next, effort);
        modelConfig.onChange(effortId === undefined ? { modelId } : { modelId, effortId });
      }} />}
    {modelConfig && model?.efforts && effort !== undefined && <Choice label="推理档位" options={model.efforts}
      value={effort} disabled={disabled} onChange={(effortId) => modelConfig.onChange({ modelId: model.id, effortId })} />}
    {styleConfig && style && <Choice label="回答风格" options={styleConfig.options} value={style.id}
      disabled={disabled} onChange={styleConfig.onChange} />}
    {usage && <Usage {...usage} />}
  </ReplySettings> : undefined;

  return {
    selection,
    toolbar: tools && toolIds ? <ToolMenu config={tools} active={toolIds} disabled={disabled} /> : undefined,
    trailingTools: settings || voice ? <>{settings}{voice && <VoiceActions voice={voice} disabled={disabled} />}</> : undefined,
  };
}
