import { Field, FieldLabel, Select, SelectItem, SelectPopup, SelectTrigger, SelectValue, cn } from "@ole/ui";
import { useId, type ComponentProps, type Ref } from "react";

interface GallerySelectProps<Value extends string> {
  label: string;
  showLabel?: boolean;
  size?: ComponentProps<typeof SelectTrigger>["size"];
  options: Record<Value, string>;
  value?: NoInfer<Value>;
  defaultValue?: NoInfer<Value>;
  onValueChange?: (value: NoInfer<Value>) => void;
  triggerRef?: Ref<HTMLButtonElement>;
  triggerClassName?: string;
}

export function GallerySelect<Value extends string>({
  label, showLabel, size, options, value, defaultValue, onValueChange, triggerRef, triggerClassName,
}: GallerySelectProps<Value>) {
  const id = useId();
  const select = (
    <Select<Value> items={options} value={value} defaultValue={defaultValue}
      onValueChange={(next) => { if (next !== null) onValueChange?.(next); }}>
      <SelectTrigger id={id} ref={triggerRef} size={size} aria-label={showLabel ? undefined : label}
        className={cn("w-fit min-w-0 max-w-full", triggerClassName)}>
        <SelectValue />
      </SelectTrigger>
      <SelectPopup alignItemWithTrigger={false}>
        {(Object.keys(options) as Value[]).map((key) => (
          <SelectItem key={key} value={key}>{options[key]}</SelectItem>
        ))}
      </SelectPopup>
    </Select>
  );
  if (!showLabel) return select;
  return (
    <Field className="min-w-0 flex-row items-center">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {select}
    </Field>
  );
}
