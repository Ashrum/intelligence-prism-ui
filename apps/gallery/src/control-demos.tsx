import {
  Badge, Combobox, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxPopup, NumberField,
  NumberFieldDecrement, NumberFieldGroup, NumberFieldIncrement, NumberFieldInput, Slider, SliderValue,
} from "@ole/ui";
import { useState } from "react";
import { DemoSection } from "./demo-section";

export function SliderDemo() {
  const [speed, setSpeed] = useState(5);
  const [scores, setScores] = useState<readonly number[]>([45, 80]);
  const speedRange = { min: 0, max: 20, step: 0.5 };

  return (
    <DemoSection id="sliders" title="滑块 · Slider、NumberField" lang="zh">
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
          <Slider min={0} max={100} step={5} minStepsBetweenValues={1} value={scores}
            getAriaLabel={(index) => index === 0 ? "最低分" : "最高分"}
            getAriaValueText={(_, value) => `${value} 分`}
            onValueChange={(value) => { if (typeof value !== "number") setScores(value); }}>
            <SliderValue>{() => `${scores[0]}–${scores[1]} 分`}</SliderValue>
          </Slider>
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
    </DemoSection>
  );
}

const students = [
  { name: "林小雨", number: "0812", seat: "12" },
  { name: "陈子晴", number: "0826", seat: "26" },
  { name: "周亦宁", number: "0830", seat: "30" },
];
type DemoStudent = typeof students[number];

export function SearchablePickerDemo() {
  const [student, setStudent] = useState<DemoStudent | null>(null);
  return (
    <DemoSection id="searchable-picker" title="可搜索选择器 · Combobox" lang="zh">
      <div className="grid max-w-sm gap-(--ole-inline-gap)">
        <label htmlFor="gallery-student-search" className="text-ui-action">答卷对应的学生</label>
        <Combobox items={students} value={student} onValueChange={setStudent}
          itemToStringLabel={(item) => item.name} itemToStringValue={(item) => item.number}
          filter={(item, query) => [item.name, item.number, item.seat].some((value) => value.includes(query.trim()))}>
          <ComboboxInput id="gallery-student-search" className="w-full" showClear placeholder="按姓名、学号或座号搜索"
            clearProps={{ "aria-label": "清除已选学生" }} triggerProps={{ "aria-label": "展开学生列表" }} />
          <ComboboxPopup>
            <ComboboxEmpty>未找到学生，请核对姓名或学号。</ComboboxEmpty>
            <ComboboxList>
              {(item: DemoStudent) => (
                <ComboboxItem key={item.number} value={item}>
                  <span>{item.name}</span>
                  <span className="ms-auto text-ui-meta text-muted-foreground tabular-nums">{item.number} · {item.seat} 号</span>
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxPopup>
        </Combobox>
        <div role="status" className="text-ui-meta text-muted-foreground">
          {student ? <Badge variant="outline">已选 {student.name} · {student.number}</Badge> : "尚未关联学生"}
        </div>
      </div>
    </DemoSection>
  );
}
