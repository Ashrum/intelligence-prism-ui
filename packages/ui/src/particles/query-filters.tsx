import { useId, useRef, useState, type ReactElement } from "react";
import { Button } from "../coss/button.js";
import { Field, FieldLabel } from "../coss/field.js";
import { Input } from "../coss/input.js";
import { Popover, PopoverClose, PopoverPopup, PopoverTitle, PopoverTrigger } from "../coss/popover.js";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../coss/select.js";
import { DatePicker } from "../date-picker.js";
import { FilterBar, FilterBarChips, FilterChipShell } from "./filter-bar.js";

interface Choice { value: string; label: string }
export type QueryFilterField = { id: string; label: string } & (
  | { type: "text" | "number" | "date" }
  | { type: "select"; options: readonly Choice[] }
);
const operators = {
  text: { contains: "包含", eq: "等于" },
  select: { eq: "等于", neq: "不等于" },
  number: { eq: "等于", gte: "大于等于", lte: "小于等于" },
  date: { eq: "当天", gte: "当日及以后", lte: "当日及以前" },
} as const;
export interface QueryFilterRule {
  id: string;
  field: string;
  operator: "eq" | "neq" | "contains" | "gte" | "lte";
  value: string | number;
}
export interface QueryFiltersValue {
  conjunction: "and" | "or";
  rules: readonly QueryFilterRule[];
}
export interface QueryFiltersProps {
  fields: readonly QueryFilterField[];
  value: QueryFiltersValue;
  onChange: (next: QueryFiltersValue) => void;
  label?: string;
}

function calendarDay(day: Date) {
  return [String(day.getFullYear()).padStart(4, "0"), String(day.getMonth() + 1).padStart(2, "0"), String(day.getDate()).padStart(2, "0")].join("-");
}

function readDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T12:00:00`);
  return Number.isFinite(date.getTime()) && calendarDay(date) === value ? date : undefined;
}

function conditionValue(field: QueryFilterField, raw: string): QueryFilterRule["value"] | undefined {
  if (!raw.trim()) return undefined;
  switch (field.type) {
    case "text": return raw.trim();
    case "select": return field.options.find(({ value }) => value === raw)?.value;
    case "date": return readDay(raw) ? raw : undefined;
    case "number": return Number.isFinite(Number(raw)) ? Number(raw) : undefined;
  }
}

function QuerySelect({ label, items, value, onChange }: {
  label: string; items: readonly Choice[]; value: string | null; onChange: (value: string) => void;
}) {
  const id = useId();
  return <Field className="min-w-0">
    <FieldLabel htmlFor={id}>{label}</FieldLabel>
    <Select items={items} value={value} onValueChange={(next) => { if (next !== null) onChange(next); }}>
      <SelectTrigger id={id} className="w-full"><SelectValue placeholder="请选择" /></SelectTrigger>
      <SelectPopup alignItemWithTrigger={false}>{items.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectPopup>
    </Select>
  </Field>;
}

type RuleData = Omit<QueryFilterRule, "id">;

function RuleFields({ fields, rule, onApply }: {
  fields: readonly QueryFilterField[]; rule?: QueryFilterRule; onApply: (rule: RuleData) => void;
}) {
  const [fieldId, setFieldId] = useState(rule?.field ?? fields[0]?.id);
  const [operator, setOperator] = useState<string | undefined>(rule?.operator);
  const [raw, setRaw] = useState(String(rule?.value ?? ""));
  const field = fields.find(({ id }) => id === fieldId);
  const choices = field ? Object.entries(operators[field.type]).map(([value, label]) => ({ value, label })) : [];
  const selected = operator ?? choices[0]?.value;
  const validOperator = choices.find(({ value }) => value === selected)?.value as QueryFilterRule["operator"] | undefined;
  const parsedValue = field && conditionValue(field, raw);
  const inputId = useId();
  return <div className="grid min-w-0 gap-3">
    <PopoverTitle>{rule ? "编辑条件" : "添加条件"}</PopoverTitle>
    <QuerySelect label="字段" items={fields.map(({ id: value, label }) => ({ value, label }))} value={field?.id ?? null}
      onChange={(next) => { if (next !== fieldId) { setFieldId(next); setOperator(undefined); setRaw(""); } }} />
    {field && <>
      <QuerySelect label="操作符" items={choices} value={validOperator ?? null} onChange={setOperator} />
      {field.type === "select" && <QuerySelect label="条件值" items={field.options} value={field.options.some(({ value }) => value === raw) ? raw : null} onChange={setRaw} />}
      {field.type === "date" && <DatePicker label="条件日期" value={readDay(raw)} onValueChange={(day) => setRaw(day ? calendarDay(day) : "")} />}
      {(field.type === "text" || field.type === "number") && <Field className="min-w-0">
        <FieldLabel htmlFor={inputId}>条件值</FieldLabel>
        <Input id={inputId} type={field.type} step={field.type === "number" ? "any" : undefined} value={raw} onChange={(event) => setRaw(event.target.value)} />
      </Field>}
    </>}
    <div className="flex justify-end gap-2">
      <PopoverClose render={<Button size="sm" variant="outline" />}>取消</PopoverClose>
      <Button size="sm" type="button" disabled={!field || !validOperator || parsedValue === undefined}
        onClick={() => { if (field && validOperator && parsedValue !== undefined) onApply({ field: field.id, operator: validOperator, value: parsedValue }); }}>应用条件</Button>
    </div>
  </div>;
}

function RuleEditor({ fields, rule, trigger, onApply }: {
  fields: readonly QueryFilterField[]; rule?: QueryFilterRule; trigger: ReactElement; onApply: (rule: RuleData) => void;
}) {
  const [open, setOpen] = useState(false);
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger render={trigger} />
    <PopoverPopup align="start" className="w-68 max-w-(--available-width)" aria-label={rule ? "编辑条件" : "添加条件"}>
      {open && <RuleFields key={JSON.stringify(rule)} fields={fields} rule={rule} onApply={(next) => { onApply(next); setOpen(false); }} />}
    </PopoverPopup>
  </Popover>;
}

function ruleLabel(field: QueryFilterField | undefined, rule: QueryFilterRule) {
  if (!field) return `未知字段 · ${rule.value}`;
  const available = Object.entries(operators[field.type]).find(([operator]) => operator === rule.operator);
  const text = field.type === "select" ? field.options.find(({ value }) => value === rule.value)?.label ?? `已下架选项 ${rule.value}` : String(rule.value);
  return `${available?.[1] ?? "未知操作符"} ${text}`;
}

export function QueryFilters({ fields, value, onChange, label = "多条件筛选" }: QueryFiltersProps) {
  const addButton = useRef<HTMLButtonElement>(null);
  return <FilterBar aria-label={label} className="grid min-w-0 gap-2 p-3">
    <div className="flex flex-wrap items-end gap-2">
      <RuleEditor fields={fields} trigger={<Button ref={addButton} type="button" size="sm" variant="outline" disabled={fields.length === 0}>添加条件</Button>}
        onApply={(data) => onChange({ ...value, rules: [...value.rules, { ...data, id: crypto.randomUUID() }] })} />
      {value.rules.length > 1 && <QuerySelect label="条件关系" items={[{ value: "and", label: "全部满足" }, { value: "or", label: "任一满足" }]}
        value={value.conjunction} onChange={(next) => { if (next === "and" || next === "or") onChange({ ...value, conjunction: next }); }} />}
      {value.rules.length > 0 && <Button type="button" size="sm" variant="ghost" onClick={() => {
        addButton.current?.focus();
        onChange({ ...value, rules: [] });
      }}>清空条件</Button>}
    </div>
    {value.rules.length > 0 && <FilterBarChips aria-label="已应用条件" className="flex-wrap">
      {value.rules.map((rule) => {
        const field = fields.find(({ id }) => id === rule.field);
        const fieldName = field?.label ?? rule.field;
        const summary = ruleLabel(field, rule);
        const description = `${fieldName} ${summary}`;
        return <FilterChipShell key={rule.id} label={fieldName} className="max-w-full" removeLabel={`移除 ${description}`} onRemove={() => {
          addButton.current?.focus();
          onChange({ ...value, rules: value.rules.filter(({ id }) => id !== rule.id) });
        }}>
          <RuleEditor fields={fields} rule={rule} trigger={<Button type="button" size="xs" variant="outline" className="min-w-0 max-w-48" aria-label={`编辑 ${description}`}>
            <span className="truncate">{summary}</span>
          </Button>} onApply={(data) => onChange({ ...value, rules: value.rules.map((item) => item.id === rule.id ? { ...data, id: item.id } : item) })} />
        </FilterChipShell>;
      })}
    </FilterBarChips>}
  </FilterBar>;
}
