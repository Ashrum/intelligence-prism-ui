import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "@ole/ui";
import { useId } from "react";

interface GallerySelectProps<Value extends string> {
  label: string;
  showLabel?: boolean;
  options: Record<Value, string>;
  value?: NoInfer<Value>;
  defaultValue?: NoInfer<Value>;
  onValueChange?: (value: NoInfer<Value>) => void;
}

export function GallerySelect<Value extends string>({
  label, showLabel, options, value, defaultValue, onValueChange,
}: GallerySelectProps<Value>) {
  const id = useId();
  const select = (
    <Select<Value> items={options} value={value} defaultValue={defaultValue}
      onValueChange={(next) => { if (next !== null) onValueChange?.(next); }}>
      <SelectTrigger id={id} aria-label={label} className="w-fit min-w-0 max-w-full">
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
    <div className="flex min-w-0 items-center gap-2">
      <label className="text-ui-action" htmlFor={id}>{label}</label>
      {select}
    </div>
  );
}
