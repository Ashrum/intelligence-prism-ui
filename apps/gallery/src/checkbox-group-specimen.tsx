import { Checkbox, CheckboxGroup, Label } from "@ole/ui";
import { useId, useState } from "react";

const classes = [
  { id: "class-1", label: "八年级 1 班", students: 42 },
  { id: "class-2", label: "八年级 2 班", students: 41 },
  { id: "class-3", label: "八年级 3 班", students: 40 },
];
const classIds = classes.map(({ id }) => id);
const lockedClassId = "class-3";
const rowClassName = "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 px-1 py-2.5 text-ui-body font-normal sm:text-ui-body";

type Preset = "basic" | "disabled" | "parent";

function ExamClasses({ preset }: { preset: Preset }) {
  const id = useId();
  const hasParent = preset === "parent";
  const [selected, setSelected] = useState(preset === "disabled" ? ["class-1", lockedClassId] : ["class-1"]);
  const studentCount = classes.reduce((count, item) => selected.includes(item.id) ? count + item.students : count, 0);

  return (
    <section aria-labelledby={`${id}-title`} data-stage-specimen="" data-visual-scope="component"
      data-checkbox-group-specimen={preset}
      className="mx-auto w-full min-w-0 max-w-md rounded-(--ole-radius-floating) border border-border bg-card px-4 text-card-foreground sm:px-5">
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border pt-4 pb-3">
        <h3 id={`${id}-title`} className="text-ui-action font-semibold">考试班级</h3>
        <p className="text-ui-meta text-muted-foreground">八年级数学 · 一次函数单元测验</p>
      </header>
      <CheckboxGroup aria-labelledby={`${id}-title`} className="w-full gap-0 py-1"
        value={selected} onValueChange={setSelected} allValues={hasParent ? classIds : undefined}>
        {hasParent && (
          <Label className={`${rowClassName} cursor-pointer border-b border-border`}>
            <Checkbox parent aria-labelledby={`${id}-select-all`} />
            <span id={`${id}-select-all`} className="font-medium">全选班级</span>
          </Label>
        )}
        {classes.map((item) => {
          const locked = preset === "disabled" && item.id === lockedClassId;
          const labelId = `${id}-${item.id}-label`;
          const descriptionId = `${id}-${item.id}-details`;

          return (
            <Label key={item.id} className={`${rowClassName} ${locked ? "cursor-not-allowed" : "cursor-pointer"}`}>
              <Checkbox value={item.id} disabled={locked} aria-labelledby={labelId} aria-describedby={descriptionId} />
              <span id={labelId}>{item.label}</span>
              <span id={descriptionId} className="text-right text-ui-meta text-muted-foreground tabular-nums">
                {item.students} 人{locked && " · 名单已锁定"}
              </span>
            </Label>
          );
        })}
      </CheckboxGroup>
      <p role="status" className="border-t border-border py-3 text-ui-meta text-muted-foreground tabular-nums">
        已选 {selected.length} 个班级 · 共 {studentCount} 人
      </p>
    </section>
  );
}

export default function CheckboxGroupSpecimen({ state }: { state: string }) {
  const preset = state === "disabled" || state === "parent" ? state : "basic";
  return <ExamClasses key={preset} preset={preset} />;
}
