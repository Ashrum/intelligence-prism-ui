"use client";

import { ChevronDown } from "lucide-react";
import { cn } from "../../cn.js";
import { Button } from "../../coss/button.js";
import {
  Menu, MenuGroup, MenuGroupLabel, MenuPopup, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger,
} from "../../coss/menu.js";

export interface ModelSelectorOption {
  id: string;
  label: string;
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

export interface ModelSelectorProps extends Omit<ModelSelectorSetting, "options"> {
  groups: readonly ModelSelectorGroup[];
  effort?: ModelSelectorSetting;
  rules?: ModelSelectorSetting;
  className?: string;
}

function OptionMenu({ label, groups, value, onValueChange, disabled, model }: {
  label: string;
  groups: readonly ModelSelectorGroup[];
  model?: boolean;
} & Omit<ModelSelectorSetting, "options">) {
  const available = groups.filter(group => group.options.length);
  const options = available.flatMap(group => group.options);
  const current = options.find(option => option.id === value);
  const text = current?.label ?? "未选择";
  return <Menu>
    <MenuTrigger aria-label={`${label}，${text}`} disabled={disabled || !options.some(option => !option.disabled)}
      render={<Button type="button" variant="ghost" size="sm" className="max-w-full min-w-0 gap-1.5" />}>
      {!model && <span className="shrink-0 text-muted-foreground">{label}</span>}
      <span className="min-w-0 truncate">{text}</span>
      <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </MenuTrigger>
    <MenuPopup align="start" className={model ? "w-48" : "w-36"} aria-label={label}>
      <MenuRadioGroup value={value} onValueChange={id => {
        if (!disabled && id !== value && options.some(option => option.id === id && !option.disabled)) onValueChange(id);
      }}>
        {available.map((group, index) => <MenuGroup key={group.id}>
          {index > 0 && <MenuSeparator />}
          <MenuGroupLabel className="wrap-anywhere">{group.label}</MenuGroupLabel>
          {group.options.map(option => <MenuRadioItem key={option.id} value={option.id} closeOnClick
            disabled={disabled || option.disabled} className="wrap-anywhere">{option.label}</MenuRadioItem>)}
        </MenuGroup>)}
      </MenuRadioGroup>
    </MenuPopup>
  </Menu>;
}

/** All options and values come from the host. No discovery or inference requests. */
export function ModelSelector({ groups, value, onValueChange, disabled, effort, rules, className }: ModelSelectorProps) {
  return <div data-slot="ai-model-selector" role="group" aria-label="模型与档位"
    className={cn("flex min-w-0 flex-wrap items-center gap-1 text-foreground", className)}>
    <OptionMenu model label="模型" groups={groups} value={value} onValueChange={onValueChange} disabled={disabled} />
    {effort && <OptionMenu label="思考" {...effort} groups={[{ id: "effort", label: "思考", options: effort.options }]}
      disabled={disabled || effort.disabled} />}
    {rules && <OptionMenu label="规则" {...rules} groups={[{ id: "rules", label: "规则", options: rules.options }]}
      disabled={disabled || rules.disabled} />}
  </div>;
}
