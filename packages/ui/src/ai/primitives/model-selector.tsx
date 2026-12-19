"use client";

import { useId, useRef, type ReactNode, type Ref } from "react";
import { Badge } from "../../coss/badge.js";
import { Label } from "../../coss/label.js";
import { RadioGroup, RadioPrimitive } from "../../coss/radio-group.js";
import { Switch } from "../../coss/switch.js";
import { ToolbarPanel } from "./toolbar-panel.js";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "../../cn.js";
import { Button } from "../../coss/button.js";
import {
  Menu, MenuGroup, MenuGroupLabel, MenuPopup, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger,
} from "../../coss/menu.js";

export interface ModelSelectorOption {
  id: string;
  label: string;
  tier?: string;
  description?: string;
  disabled?: boolean;
}

export interface ModelSelectorGroup {
  id: string;
  label: string;
  options: readonly ModelSelectorOption[];
}

export interface ModelSelectorSetting {
  value: string;
  options: readonly ModelSelectorOption[];
  onValueChange: (id: string) => void;
  disabled?: boolean;
}

export interface ModelSelectorModels extends Omit<ModelSelectorSetting, "options"> {
  groups: readonly ModelSelectorGroup[];
}

type Levels = ModelSelectorSetting & { defaultId?: string; autoId?: string };

export type ModelSelectorProps = {
  variant?: "inline" | "compact";
  disabledReason?: string;
  thinkingLevels?: Levels;
  ruleProfiles?: ModelSelectorSetting;
  disabled?: boolean;
  className?: string;
  /** Compact-mode controls for hosts with a command, a separate toggle or a response-style slot. */
  panel?: { open: boolean; onOpenChange: (open: boolean) => void };
  thinkingToggle?: { value: boolean; onChange: (enabled: boolean) => void };
  children?: ReactNode;
  /** Compatibility with the initial standalone selector. */
  effort?: ModelSelectorSetting;
  rules?: ModelSelectorSetting;
} & ({ models?: ModelSelectorModels; groups?: never } | (ModelSelectorModels & { models?: never }));

type Dimension = ModelSelectorModels & { label: string; kind: "model" | "thinking" | "rules" };

function currentChoice(dimension: Dimension) {
  return dimension.groups.flatMap(group => group.options).find(option => option.id === dimension.value);
}

function choose(dimension: Dimension, id: string) {
  if (!dimension.disabled && dimension.value !== id && dimension.groups.some(group =>
    group.options.some(option => option.id === id && !option.disabled))) dimension.onValueChange(id);
}

function OptionMenu({ dimension }: { dimension: Dimension }) {
  const { label, groups, value, disabled, kind } = dimension;
  const model = kind === "model";
  const text = currentChoice(dimension)?.label ?? "未选择";
  return <Menu>
    <MenuTrigger aria-label={`${label}，${text}`} disabled={disabled}
      render={<Button type="button" variant="ghost" size="sm" className="max-w-full min-w-0 gap-1.5" />}>
      {!model && <span className="shrink-0 text-muted-foreground">{label}</span>}
      <span className="min-w-0 truncate">{text}</span>
      <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </MenuTrigger>
    <MenuPopup align="start" className={model ? "w-48" : "w-36"} aria-label={label}>
      <MenuRadioGroup value={value} onValueChange={id => choose(dimension, id)}>
        {groups.map((group, index) => <MenuGroup key={group.id}>
          {index > 0 && <MenuSeparator />}
          <MenuGroupLabel className="wrap-anywhere">{group.label}</MenuGroupLabel>
          {group.options.map(option => <MenuRadioItem key={option.id} value={option.id} closeOnClick
            disabled={disabled || option.disabled} className="wrap-anywhere">{option.label}</MenuRadioItem>)}
        </MenuGroup>)}
      </MenuRadioGroup>
    </MenuPopup>
  </Menu>;
}

function ModelRow({ option, selected, radioRef, onSelect }: {
  option: ModelSelectorOption;
  selected: boolean;
  radioRef?: Ref<HTMLSpanElement>;
  onSelect: () => void;
}) {
  const id = useId();
  const details = [option.tier ? `${id}-tier` : undefined, option.description ? `${id}-brief` : undefined].filter(Boolean).join(" ");
  return <RadioPrimitive.Root ref={radioRef} value={option.id} disabled={option.disabled} aria-labelledby={`${id}-name`} aria-describedby={details || undefined}
    onClick={option.disabled ? undefined : onSelect}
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

function LevelsRow({ dimension, settings }: { dimension: Dimension; settings: Levels }) {
  const hintId = useId();
  const { options, autoId, defaultId } = settings;
  const active = currentChoice(dimension);
  const adaptive = options.find(option => option.id === autoId);
  const choices = adaptive ? [adaptive, ...options.filter(option => option !== adaptive)] : options;
  const effort = dimension.kind === "thinking";
  const hint = active?.description ?? (active && effort
    ? active === adaptive ? "根据任务自动选择推理强度。" : `每次请求使用「${active.label}」档位。` : undefined);

  return <div data-slot={effort ? "agent-composer-effort-content" : "model-selector-rules"} className="min-w-0">
    <p className="px-2.5 pt-0.5 pb-1 text-xs font-medium text-muted-foreground">{dimension.label}</p>
    <RadioGroup aria-label={effort ? "推理档位" : dimension.label} aria-describedby={hint ? hintId : undefined}
      value={dimension.value} disabled={dimension.disabled} onValueChange={(id: string) => choose(dimension, id)}
      className={cn("grid w-full gap-0.5 rounded-lg bg-muted p-1",
        choices.length <= 4 ? "auto-cols-fr grid-flow-col" : "grid-cols-2")}>
      {choices.map(option => <RadioPrimitive.Root key={option.id} value={option.id} disabled={option.disabled}
        aria-description={option.description ?? (option.id === defaultId ? "默认" : undefined)}
        className={cn(
          "flex min-h-(--ole-interaction-min-hit-target) min-w-0 items-center justify-center rounded-md px-2 py-1 text-xs font-medium text-muted-foreground outline-none",
          "data-checked:bg-card data-checked:text-foreground data-checked:shadow-xs not-data-disabled:cursor-pointer not-data-disabled:hover:text-foreground",
          "data-disabled:text-disabled-foreground focus-visible:ring-[length:var(--ole-border-focus-ring-width)] focus-visible:ring-inset focus-visible:ring-ring",
        )}>
        <span className="truncate" title={option.label}>{option.label}</span>
      </RadioPrimitive.Root>)}
    </RadioGroup>
    {hint && <p id={hintId} title={hint} className="truncate px-2.5 pt-1 text-xs text-muted-foreground">{hint}</p>}
  </div>;
}

function CompactSelector({ dimensions, levels, rules, toggle, panel, disabled, disabledReason, children }: {
  dimensions: Dimension[];
  levels?: Levels;
  rules?: ModelSelectorSetting;
  toggle?: ModelSelectorProps["thinkingToggle"];
} & Pick<ModelSelectorProps, "panel" | "disabled" | "disabledReason" | "children">) {
  const selected = useRef<HTMLSpanElement>(null);
  const toggleId = useId();
  const models = dimensions.find(item => item.kind === "model");
  const thinking = dimensions.find(item => item.kind === "thinking");
  const profiles = dimensions.find(item => item.kind === "rules");
  const label = toggle && !profiles && models ? "模型与思考" : [
    models && "模型", (thinking || toggle) && "思考", profiles && "规则",
  ].filter(Boolean).join("与");
  const summary = dimensions.map(item => currentChoice(item)?.label ?? "未选择");
  if (toggle?.value && !thinking) summary.push("深度思考");
  return <ToolbarPanel label={label} disabled={disabled} disabledReason={disabledReason} triggerText={summary[0]} effortText={summary.slice(1).join(" · ")}
    description={summary.join(" · ")} state={panel}
    initialFocus={() => selected.current ?? true}>
    {close => <>
      {models && <RadioGroup aria-label="模型" value={models.value} disabled={models.disabled}
        className="min-w-0 gap-0.5" onValueChange={(id: string) => choose(models, id)}>
        {models.groups.map(group => <div key={group.id} className="grid min-w-0 gap-0.5">
          <p className="wrap-anywhere px-2.5 pt-0.5 pb-1 text-xs font-medium text-muted-foreground">{group.label}</p>
          <div className={cn("grid min-w-0 gap-0.5", group.options.length > 4 && "max-h-40 overflow-y-auto overscroll-y-contain")}>
            {group.options.map(option => <ModelRow key={option.id} option={option} selected={option.id === models.value}
              radioRef={option.id === models.value && !models.disabled && !option.disabled ? selected : undefined}
              onSelect={() => { if (!models.disabled) close(); }} />)}
          </div>
        </div>)}
      </RadioGroup>}
      {(thinking || toggle) && <div className={models ? "border-t border-border pt-1" : undefined}>
        {toggle && <Label htmlFor={toggleId} className="flex w-full items-center justify-between px-2.5 py-1.5 text-sm">
          <span id={`${toggleId}-caption`}>深度思考</span>
          <Switch id={toggleId} aria-labelledby={`${toggleId}-caption`} checked={toggle.value} disabled={disabled}
            className="data-checked:not-data-disabled:bg-[color:var(--ole-accent-blue-ui)] data-checked:not-data-disabled:hover:bg-[color:var(--ole-accent-blue-ui)]"
            onCheckedChange={toggle.onChange} />
        </Label>}
        {thinking && levels && <LevelsRow dimension={thinking} settings={levels} />}
      </div>}
      {profiles && rules && <LevelsRow dimension={profiles} settings={rules} />}
      {children}
    </>}
  </ToolbarPanel>;
}

/** A dimension exists only when the host supplies it. Never discover models or infer a selection. */
export function ModelSelector(props: ModelSelectorProps) {
  const { variant = "inline", disabled, className, panel, children } = props;
  const models = props.models ?? (props.groups ? props : undefined);
  const levels = props.thinkingLevels ?? props.effort;
  const rules = props.ruleProfiles ?? props.rules;
  const toggle = variant === "compact" && models ? props.thinkingToggle : undefined;
  const dimensions: Dimension[] = [];
  function add(kind: Dimension["kind"], label: string, setting: ModelSelectorModels) {
    const groups = setting.groups.filter(group => group.options.length);
    dimensions.push({ ...setting, groups, kind, label, disabled: disabled || setting.disabled ||
      !groups.some(group => group.options.some(option => !option.disabled)) });
  }
  if (models && (models.groups.some(group => group.options.length) || props.groups)) add("model", "模型", models);
  if (levels?.options.length && toggle?.value !== false)
    add("thinking", "思考", { ...levels, groups: [{ id: "thinking", label: "思考", options: levels.options }] });
  if (rules?.options.length)
    add("rules", "规则", { ...rules, groups: [{ id: "rules", label: "规则", options: rules.options }] });
  if (!dimensions.length) return null;

  return <div data-slot="ai-model-selector" data-variant={variant} role={variant === "inline" ? "group" : undefined}
    aria-label={variant === "inline" ? dimensions.map(item => item.label).join("与") : undefined}
    className={cn("flex min-w-0 items-center text-foreground",
      variant === "compact" ? "max-w-full shrink" : "flex-wrap gap-1", className)}>
    {variant === "compact"
      ? <CompactSelector dimensions={dimensions} levels={levels} rules={rules} toggle={toggle}
          disabled={disabled} disabledReason={props.disabledReason} panel={panel}>{children}</CompactSelector>
      : dimensions.map(item => <OptionMenu key={item.kind} dimension={item} />)}
  </div>;
}
