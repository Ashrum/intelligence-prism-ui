import {
  Field, FieldDescription, FieldLabel, Select, SelectGroup, SelectGroupLabel,
  SelectItem, SelectPopup, SelectSeparator, SelectTrigger, SelectValue,
} from "@ole/ui";
import { Fragment, useId, useState } from "react";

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
const groupedClassOptions: ClassOption[] = [allClasses, ...classGroups.flatMap(({ options }) => options)];
const classLabels = new Map(groupedClassOptions.map(({ value, label }) => [value, label]));
const classOptions = groupedClassOptions.filter(({ disabledReason }) => !disabledReason);

const tasks = [
  { id: "linear-functions", title: "一次函数单元测验", classId: "grade-8-2", remaining: 8 },
  { id: "rational-numbers", title: "有理数运算周测", classId: "grade-7-1", remaining: 6 },
  { id: "polynomials", title: "整式乘法随堂练习", classId: "grade-8-2", remaining: 4 },
];

function renderClassOption({ value, label, disabledReason }: ClassOption) {
  return (
    <SelectItem key={value} value={value} label={label} disabled={Boolean(disabledReason)}>
      {label}
      {disabledReason && <span className="block text-ui-meta">{disabledReason}</span>}
    </SelectItem>
  );
}

type SelectPreset = "filter" | "grouped" | "disabled";

const initialClass: Record<SelectPreset, string | null> = {
  filter: null,
  grouped: allClasses.value,
  disabled: "grade-8-2",
};

function GradingClassFilter({ preset }: { preset: SelectPreset }) {
  const titleId = useId();
  const [classId, setClassId] = useState(initialClass[preset]);
  const grouped = preset === "grouped";
  const disabled = preset === "disabled";
  const results = classId === null || classId === allClasses.value
    ? tasks
    : tasks.filter((task) => task.classId === classId);

  return (
    <section
      aria-labelledby={titleId}
      data-select-specimen={preset}
      data-stage-specimen=""
      className="mx-auto grid w-full min-w-0 max-w-lg gap-3 rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid min-w-0 gap-1">
          <h2 id={titleId} className="text-ui-action font-semibold">待批阅任务</h2>
          <p role="status" className="text-ui-meta text-muted-foreground tabular-nums">
            {(classId === null ? undefined : classLabels.get(classId)) ?? allClasses.label}
            {" · "}{results.length} 项
          </p>
        </div>
        <Field disabled={disabled} className="w-48 min-w-0 max-w-full gap-1.5">
          <FieldLabel>班级筛选</FieldLabel>
          <Select<string> items={grouped ? groupedClassOptions : classOptions} value={classId}
            onValueChange={setClassId}>
            <SelectTrigger size="sm" className="min-w-0">
              <SelectValue placeholder="选择班级" />
            </SelectTrigger>
            <SelectPopup alignItemWithTrigger={false}>
              {grouped ? (
                <>
                  {renderClassOption(allClasses)}
                  {classGroups.map(({ label, options }) => (
                    <Fragment key={label}>
                      <SelectSeparator />
                      <SelectGroup>
                        <SelectGroupLabel>{label}</SelectGroupLabel>
                        {options.map(renderClassOption)}
                      </SelectGroup>
                    </Fragment>
                  ))}
                </>
              ) : classOptions.map(renderClassOption)}
            </SelectPopup>
          </Select>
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
      ) : <p className="border-t border-border pt-3 text-ui-body text-muted-foreground">该班暂无待批阅任务。</p>}
    </section>
  );
}

export default function SelectSpecimen({ state }: { state: string }) {
  const preset = state === "grouped" || state === "disabled" ? state : "filter";
  return <GradingClassFilter key={preset} preset={preset} />;
}
