import {
  Button, Field, FieldDescription, FieldLabel, Select, SelectGroup, SelectGroupLabel,
  SelectItem, SelectPopup, SelectSeparator, SelectTrigger, SelectValue,
} from "@ole/ui";
import { Fragment, useId, useRef, useState } from "react";

interface ClassOption {
  value: string;
  label: string;
  disabledReason?: string;
}

const allClasses = { value: "all", label: "全部班级" };
const classGroups: { label: string; options: ClassOption[] }[] = [
  {
    label: "七年级",
    options: [
      { value: "grade-7-1", label: "七年级（1）班" },
      { value: "grade-7-2", label: "七年级（2）班" },
    ],
  },
  {
    label: "八年级",
    options: [
      { value: "grade-8-1", label: "八年级（1）班", disabledReason: "班级已归档" },
      { value: "grade-8-2", label: "八年级（2）班" },
    ],
  },
];
const multiClassOptions = classGroups.flatMap(({ options }) => options);
const groupedClassOptions: ClassOption[] = [allClasses, ...multiClassOptions];
const classLabels = new Map(groupedClassOptions.map(({ value, label }) => [value, label]));
const classOptions = groupedClassOptions.filter(({ disabledReason }) => !disabledReason);

const tasks = [
  { id: "linear-functions", title: "一次函数单元测验", classId: "grade-8-2", remaining: 8 },
  { id: "rational-numbers", title: "有理数运算周测", classId: "grade-7-1", remaining: 6 },
  { id: "polynomials", title: "整式乘法随堂练习", classId: "grade-8-2", remaining: 4 },
];
const multiTasks = [
  ...tasks,
  { id: "parallel-lines", title: "平行线性质随堂练习", classId: "grade-7-2", remaining: 5 },
];

function renderClassOption({ value, label, disabledReason }: ClassOption) {
  return (
    <SelectItem key={value} value={value} label={label} disabled={Boolean(disabledReason)}>
      {label}
      {disabledReason && <span className="block text-ui-meta">{disabledReason}</span>}
    </SelectItem>
  );
}

type SelectPreset = "filter" | "grouped" | "disabled" | "multi";

const initialClass: Record<SelectPreset, string | null> = {
  filter: null,
  grouped: allClasses.value,
  disabled: "grade-8-2",
  multi: null,
};

function GradingClassFilter({ preset }: { preset: SelectPreset }) {
  const titleId = useId();
  const [classId, setClassId] = useState(initialClass[preset]);
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const multiTriggerRef = useRef<HTMLButtonElement>(null);
  const grouped = preset === "grouped";
  const disabled = preset === "disabled";
  const multi = preset === "multi";
  const activeClasses = multi ? selectedClasses : classId && classId !== allClasses.value ? [classId] : [];
  const activeClassLabel = activeClasses.map((value) => classLabels.get(value)).join("、") || allClasses.label;
  const availableTasks = multi ? multiTasks : tasks;
  const results = activeClasses.length === 0
    ? availableTasks
    : availableTasks.filter((task) => activeClasses.includes(task.classId));
  const groupedOptions = classGroups.map(({ label, options }, index) => (
    <Fragment key={label}>
      {(grouped || index > 0) && <SelectSeparator />}
      <SelectGroup>
        <SelectGroupLabel>{label}</SelectGroupLabel>
        {options.map(renderClassOption)}
      </SelectGroup>
    </Fragment>
  ));

  function clearClasses() {
    multiTriggerRef.current?.focus();
    setSelectedClasses([]);
  }

  return (
    <section
      aria-labelledby={titleId}
      data-select-specimen={preset}
      data-stage-specimen=""
      className="@container mx-auto grid w-full min-w-0 max-w-lg gap-3 rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground"
    >
      <div className={multi
        ? "grid items-start gap-3 @xs:grid-cols-[minmax(0,1fr)_12rem]"
        : "flex flex-wrap items-start justify-between gap-3"}>
        <div className="grid min-w-0 gap-1">
          <h2 id={titleId} className="text-ui-action font-semibold">待批阅任务</h2>
          <p role="status" className="text-ui-meta text-muted-foreground tabular-nums">
            {multi ? "共 " : `${activeClassLabel} · `}{results.length} 项
          </p>
        </div>
        <Field disabled={disabled} className={multi ? "min-w-0 gap-1.5" : "w-48 min-w-0 max-w-full gap-1.5"}>
          {multi ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <FieldLabel>班级筛选</FieldLabel>
                <Button size="sm" variant="ghost" disabled={selectedClasses.length === 0} onClick={clearClasses}>
                  清空筛选
                </Button>
              </div>
              <Select<string, true> items={multiClassOptions} multiple value={selectedClasses} onValueChange={setSelectedClasses}>
                <SelectTrigger ref={multiTriggerRef} size="sm" className="min-w-0">
                  <SelectValue placeholder={allClasses.label}>
                    {selectedClasses.length > 1 ? `已选 ${selectedClasses.length} 个班级` : activeClassLabel}
                  </SelectValue>
                </SelectTrigger>
                <SelectPopup alignItemWithTrigger={false}>{groupedOptions}</SelectPopup>
              </Select>
            </>
          ) : (
            <>
              <FieldLabel>班级筛选</FieldLabel>
              <Select<string> items={grouped ? groupedClassOptions : classOptions} value={classId} onValueChange={setClassId}>
                <SelectTrigger size="sm" className="min-w-0">
                  <SelectValue placeholder="选择班级" />
                </SelectTrigger>
                <SelectPopup alignItemWithTrigger={false}>
                  {grouped ? <>{renderClassOption(allClasses)}{groupedOptions}</> : classOptions.map(renderClassOption)}
                </SelectPopup>
              </Select>
            </>
          )}
          {disabled && <FieldDescription>批阅进行中，班级范围已锁定。</FieldDescription>}
        </Field>
      </div>
      {results.length > 0 ? (
        <ul aria-label="筛选结果" className="divide-y divide-border border-t border-border">
          {results.map(({ id, title, classId, remaining }) => (
            <li key={id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
              <div className="grid min-w-0 gap-0.5">
                <p className="wrap-anywhere text-ui-body font-medium">{title}</p>
                <p className="text-ui-meta text-muted-foreground">{classLabels.get(classId)}</p>
              </div>
              <p className="text-ui-meta text-muted-foreground tabular-nums">{remaining} 份待批</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t border-border pt-3 text-ui-body text-muted-foreground">
          {multi ? "所选班级暂无待批阅任务。" : "该班暂无待批阅任务。"}
        </p>
      )}
    </section>
  );
}

export default function SelectSpecimen({ state }: { state: string }) {
  const preset = state === "grouped" || state === "disabled" || state === "multi" ? state : "filter";
  return <GradingClassFilter key={preset} preset={preset} />;
}
