import {
  Badge, Combobox, ComboboxChip, ComboboxChips, ComboboxChipsInput, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxPopup, Field,
  FieldDescription, FieldLabel, NumberField,
  NumberFieldDecrement, NumberFieldGroup, NumberFieldIncrement, NumberFieldInput, Slider, SliderValue,
} from "@ole/ui";
import { Search } from "lucide-react";
import { useId, useState } from "react";
import { DemoSection } from "./demo-section";

const scoreStep = 5;
const scoreLabels = ["最低分", "最高分"] as const;

export function SliderDemo() {
  return <DemoSection id="sliders" title="滑块 · Slider、NumberField" lang="zh"><SliderStage /></DemoSection>;
}

function SliderStage() {
  const idPrefix = useId();
  const [speed, setSpeed] = useState(5);
  const [scores, setScores] = useState<[number, number]>([45, 80]);
  const speedRange = { min: 0, max: 20, step: 0.5 };

  return (
    <>
      <div className="grid max-w-xl gap-(--ole-section-gap)">
        <div className="grid gap-(--ole-inline-gap)">
          <h3 className="text-ui-action">匀速运动</h3>
          <Slider {...speedRange} value={speed}
            getAriaLabel={() => "速度"}
            getAriaValueText={(_, value) => `${value} 米每秒`}
            onValueChange={(value) => { if (typeof value === "number") setSpeed(value); }}>
            <div className="flex flex-wrap justify-between gap-2 text-ui-meta">
              <span>速度</span>
              <SliderValue>{() => `${speed} m/s`}</SliderValue>
            </div>
          </Slider>
          <NumberField {...speedRange} value={speed} className="max-w-44"
            onValueCommitted={(value) => {
              if (value !== null) setSpeed(Math.round(value / speedRange.step) * speedRange.step);
            }}>
            <NumberFieldGroup>
              <NumberFieldDecrement aria-label="降低速度" />
              <NumberFieldInput aria-label="速度数值，米每秒" />
              <NumberFieldIncrement aria-label="提高速度" />
            </NumberFieldGroup>
          </NumberField>
        </div>
        <div className="grid gap-(--ole-inline-gap)">
          <h3 className="text-ui-action">分数区间</h3>
          <Slider min={0} max={100} step={scoreStep} minStepsBetweenValues={1} thumbCollisionBehavior="none" value={scores}
            getAriaLabel={(index) => scoreLabels[index === 0 ? 0 : 1]}
            getAriaValueText={(_, value) => `${value} 分`}
            onValueChange={(value) => {
              if (typeof value !== "number" && value[0] !== undefined && value[1] !== undefined) {
                setScores([value[0], value[1]]);
              }
            }}>
            <SliderValue>{() => `${scores[0]}–${scores[1]} 分`}</SliderValue>
          </Slider>
          <div className="flex flex-wrap gap-(--ole-inline-gap)">
            {scoreLabels.map((label, index) => {
              const isLower = index === 0;
              const id = `${idPrefix}-${isLower ? "min" : "max"}`;
              const min = isLower ? 0 : scores[0] + scoreStep;
              const max = isLower ? scores[1] - scoreStep : 100;
              return (
                <Field key={id}>
                  <FieldLabel htmlFor={id}>{label}</FieldLabel>
                  <NumberField id={id} min={min} max={max} step={scoreStep} smallStep={scoreStep}
                  snapOnStep value={isLower ? scores[0] : scores[1]} className="w-40 max-w-full"
                  onValueChange={(value) => {
                    if (value === null) return;
                    const next = Math.max(min, Math.min(max, Math.round(value / scoreStep) * scoreStep));
                    setScores(isLower ? [next, scores[1]] : [scores[0], next]);
                  }}>
                    <NumberFieldGroup>
                      <NumberFieldDecrement aria-label={`降低${label}`} />
                      <NumberFieldInput />
                      <NumberFieldIncrement aria-label={`提高${label}`} />
                    </NumberFieldGroup>
                  </NumberField>
                </Field>
              );
            })}
          </div>
        </div>
        <div className="grid gap-(--ole-inline-gap)">
          <h3 className="text-ui-action">已锁定的评分参数</h3>
          <Slider defaultValue={75} disabled
            getAriaLabel={() => "已锁定的分数"}
            getAriaValueText={(_, value) => `${value} 分`}>
            <SliderValue>{() => "75 分"}</SliderValue>
          </Slider>
        </div>
      </div>
    </>
  );
}

const students = [
  { name: "林小雨", number: "0812", seat: "12" },
  { name: "陈子晴", number: "0826", seat: "26" },
  { name: "周亦宁", number: "0830", seat: "30" },
];
type DemoStudent = typeof students[number];
const subjects = ["语文", "数学", "物理", "化学"];

export function SearchablePickerDemo() {
  return <DemoSection id="searchable-picker" title="可搜索选择器 · Combobox" lang="zh"><SearchablePickerStage /></DemoSection>;
}

export function SearchablePickerStage() {
  const studentId = useId();
  const subjectId = useId();
  const [student, setStudent] = useState<DemoStudent | null>(null);
  const [filters, setFilters] = useState(["数学"]);
  return (
    <>
      <div className="grid gap-6 lg:grid-cols-2">
        <Field className="grid min-w-0 content-start gap-(--ole-inline-gap)">
          <FieldLabel htmlFor={studentId}>答卷对应的学生</FieldLabel>
          <Combobox items={students} value={student} onValueChange={(value, event) => {
            if (event.reason === "escape-key") event.cancel();
            else setStudent(value);
          }}
            itemToStringLabel={(item) => item.name} itemToStringValue={(item) => item.number}
            filter={(item, query) => [item.name, item.number, item.seat].some((value) => value.includes(query.trim()))}>
            <ComboboxInput id={studentId} className="w-full" variant="subtle" showClear placeholder="按姓名、学号或座号搜索" startAddon={<Search aria-hidden="true" />}
              clearProps={{ "aria-label": "清除已选学生" }} triggerProps={{ "aria-label": "展开学生列表" }} />
            <ComboboxPopup>
              <ComboboxEmpty>未找到学生，请核对姓名或学号。</ComboboxEmpty>
              <ComboboxList>
                {(item: DemoStudent) => (
                  <ComboboxItem key={item.number} value={item}>
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3">
                      <span className="wrap-anywhere">{item.name}</span>
                      <span className="whitespace-nowrap text-ui-meta text-muted-foreground tabular-nums">{item.number} · {item.seat} 号</span>
                    </div>
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxPopup>
          </Combobox>
          <FieldDescription>可使用姓名、学号或座号筛选。</FieldDescription>
          <div role="status" className="text-ui-meta text-muted-foreground">
            {student ? <Badge variant="outline">已选 {student.name} · {student.number}</Badge> : "尚未关联学生"}
          </div>
        </Field>
        <Field className="grid min-w-0 content-start gap-(--ole-inline-gap)">
          <FieldLabel htmlFor={subjectId}>范围学科</FieldLabel>
          <Combobox items={subjects} multiple value={filters} onValueChange={(value, event) => {
            if (event.reason === "escape-key") event.cancel();
            else setFilters(value);
          }}>
            <ComboboxChips startAddon={<Search aria-hidden="true" />}>
              {filters.map((value) => <ComboboxChip key={value} removeProps={{ "aria-label": `移除${value}` }}>{value}</ComboboxChip>)}
              <ComboboxChipsInput id={subjectId} placeholder={filters.length ? "添加学科" : "搜索学科"} />
            </ComboboxChips>
            <ComboboxPopup>
              <ComboboxEmpty>没有匹配的学科。</ComboboxEmpty>
              <ComboboxList>{(subject: string) => <ComboboxItem key={subject} value={subject}>{subject}</ComboboxItem>}</ComboboxList>
            </ComboboxPopup>
          </Combobox>
          <span className="text-ui-meta text-muted-foreground" role="status">{filters.length ? `已选 ${filters.length} 门学科` : "全部学科"}</span>
        </Field>
      </div>
    </>
  );
}
