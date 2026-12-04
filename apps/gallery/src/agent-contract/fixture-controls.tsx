import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "@ole/ui";

export function FixtureChoice<Value extends string>({ label, items, value, onChange }: {
  label: string; items: Record<Value, string>; value: Value; onChange: (value: Value) => void;
}) {
  return <Select<Value> items={items} value={value} onValueChange={(next) => { if (next !== null) onChange(next); }}>
    <SelectTrigger aria-label={label} size="sm" className="min-w-0 max-w-full"><SelectValue /></SelectTrigger>
    <SelectPopup alignItemWithTrigger={false}>
      {(Object.keys(items) as Value[]).map((key) => <SelectItem key={key} value={key}>{items[key]}</SelectItem>)}
    </SelectPopup>
  </Select>;
}
