import {
  Field,
  FieldLabel,
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  Slider,
  SliderValue,
} from "@ole/ui";
import { useState, type ComponentProps } from "react";

type NumericLimits = { min: number; max: number; step: number };
type SliderPreset = "speed" | "range" | "locked" | "projection";
type ScoreRange = readonly [lower: number, upper: number];

const speedLimits = { min: 0, max: 20, step: 0.5 };
const scoreLimits = { min: 0, max: 100, step: 5 };
const scoreLabels = ["最低分", "最高分"] as const;
const lockedScore = 75;
const projectionLabel = "投影文字缩放";
const projectionMarks = [100, 125, 150] as const;
const [originalSize, mediumSize, largestSize] = projectionMarks;
const projectionStep = mediumSize - originalSize;
const locale = "zh-CN";

function SliderSetting({ label, unit, min, max, step, value, endpoints, disabled, onValueChange }: NumericLimits & {
  label: string;
  unit: "m/s" | "分";
  value: number | ScoreRange;
  endpoints?: typeof scoreLabels;
  disabled?: boolean;
  onValueChange?: ComponentProps<typeof Slider>["onValueChange"];
}) {
  return (
    <Field disabled={disabled} className="min-w-0 gap-0">
      <Slider
        disabled={disabled}
        getAriaLabel={endpoints && ((index) => endpoints[index === 0 ? 0 : 1])}
        getAriaValueText={(formatted) => `${formatted} ${unit === "m/s" ? "米每秒" : unit}`}
        locale={locale}
        min={min}
        max={max}
        step={step}
        minStepsBetweenValues={endpoints ? 1 : undefined}
        thumbCollisionBehavior="none"
        value={value}
        onValueChange={onValueChange}
      >
        <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <FieldLabel className="text-ui-action font-semibold">{label}</FieldLabel>
          <SliderValue className="text-ui-action font-semibold tabular-nums">
            {(formatted) => `${formatted.join("–")} ${unit}`}
          </SliderValue>
        </div>
      </Slider>
      <div aria-hidden="true" className="flex w-full justify-between gap-x-4 text-ui-meta text-muted-foreground tabular-nums">
        <span>{min} {unit}</span>
        <span>{max} {unit}</span>
      </div>
    </Field>
  );
}

function ExactNumber({ label, min, max, step, value, disabled, onChange }: NumericLimits & {
  label: string;
  value: number;
  disabled?: boolean;
  onChange?: (value: number) => void;
}) {
  return (
    <Field disabled={disabled} className="w-40 min-w-0 max-w-full gap-1.5">
      <FieldLabel>{label}</FieldLabel>
      <NumberField
        disabled={disabled}
        locale={locale}
        min={min}
        max={max}
        step={step}
        smallStep={step}
        snapOnStep
        value={value}
        onValueChange={(next) => {
          if (next !== null) onChange?.(Math.min(max, Math.max(min, Math.round(next / step) * step)));
        }}
      >
        <NumberFieldGroup>
          <NumberFieldDecrement aria-label={`降低${label}`} />
          <NumberFieldInput />
          <NumberFieldIncrement aria-label={`提高${label}`} />
        </NumberFieldGroup>
      </NumberField>
    </Field>
  );
}

const panelClassName = "mx-auto grid w-full min-w-0 max-w-md gap-3 rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground sm:p-5";
const detailClassName = "flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-t border-border pt-3";
const noteClassName = "text-ui-meta text-muted-foreground tabular-nums";

function SpeedSpecimen() {
  const [speed, setSpeed] = useState(5);

  return (
    <>
      <SliderSetting {...speedLimits} label="课堂演示速度" unit="m/s" value={speed}
        onValueChange={(value) => { if (typeof value === "number") setSpeed(value); }} />
      <div className={detailClassName}>
        <ExactNumber {...speedLimits} label="精确速度（m/s）" value={speed} onChange={setSpeed} />
        <p className={noteClassName}>步进 {speedLimits.step} m/s</p>
      </div>
    </>
  );
}

function RangeSpecimen() {
  const [scores, setScores] = useState<ScoreRange>([45, 80]);

  return (
    <>
      <SliderSetting {...scoreLimits} label="分数区间" unit="分" value={scores} endpoints={scoreLabels}
        onValueChange={(value) => {
          if (typeof value !== "number" && value[0] !== undefined && value[1] !== undefined) {
            setScores([value[0], value[1]]);
          }
        }} />
      <div className="grid gap-2 border-t border-border pt-3">
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <ExactNumber {...scoreLimits} max={scores[1] - scoreLimits.step} label={scoreLabels[0]} value={scores[0]}
            onChange={(lower) => setScores(([, upper]) => [lower, upper])} />
          <ExactNumber {...scoreLimits} min={scores[0] + scoreLimits.step} label={scoreLabels[1]} value={scores[1]}
            onChange={(upper) => setScores(([lower]) => [lower, upper])} />
        </div>
        <p className={noteClassName}>步进 {scoreLimits.step} 分，两端至少相隔 {scoreLimits.step} 分。</p>
      </div>
    </>
  );
}

function LockedSpecimen() {
  return (
    <>
      <SliderSetting {...scoreLimits} label="评分参数" unit="分" value={lockedScore} disabled />
      <div className={detailClassName}>
        <ExactNumber {...scoreLimits} label="评分分值" value={lockedScore} disabled />
        <p className={noteClassName}>评分方案已发布，分值已锁定。</p>
      </div>
    </>
  );
}

function ProjectionSpecimen() {
  const [zoom, setZoom] = useState<number>(originalSize);

  return (
    <>
      <Field className="min-w-0 gap-0">
        <Slider
          getAriaLabel={() => projectionLabel}
          getAriaValueText={(formatted) => `${formatted}%`}
          largeStep={projectionStep}
          locale={locale}
          min={originalSize}
          max={largestSize}
          step={projectionStep}
          value={zoom}
          onValueChange={(value) => { if (typeof value === "number") setZoom(value); }}
        >
          <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <FieldLabel className="text-ui-action font-semibold">{projectionLabel}</FieldLabel>
            <SliderValue className="text-ui-action font-semibold tabular-nums">
              {([formatted]) => `${formatted}%`}
            </SliderValue>
          </div>
        </Slider>
        <div aria-hidden="true" className="flex w-full justify-between px-2.5 text-ui-meta text-muted-foreground tabular-nums sm:px-2">
          {projectionMarks.map((mark) => (
            <span key={mark} className="flex w-0 flex-col items-center gap-1">
              <span className="h-1 w-px bg-muted-foreground" />
              <span>{mark}%</span>
            </span>
          ))}
        </div>
      </Field>
      <div className="grid gap-1 border-t border-border pt-3">
        <p className={noteClassName}>讲义预览</p>
        <p
          className="min-h-20 wrap-anywhere font-medium leading-tight"
          style={{ fontSize: `calc(var(--ole-typography-scale-section-title-font-size) * ${zoom / originalSize})` }}
        >
          观察并记录数据。
        </p>
      </div>
    </>
  );
}

const presets: Record<SliderPreset, { label: string; Scene: typeof SpeedSpecimen }> = {
  speed: { label: "课堂演示速度设置", Scene: SpeedSpecimen },
  range: { label: "分数区间设置", Scene: RangeSpecimen },
  locked: { label: "已锁定的评分参数", Scene: LockedSpecimen },
  projection: { label: projectionLabel, Scene: ProjectionSpecimen },
};

export default function SliderSpecimen({ state }: { state: string }) {
  const preset = state === "range" || state === "locked" || state === "projection" ? state : "speed";
  const { label, Scene } = presets[preset];

  return (
    <section aria-label={label} data-stage-specimen="" data-slider-specimen={preset} className={panelClassName}>
      <Scene />
    </section>
  );
}
