import {
  Field,
  FieldDescription,
  FieldLabel,
  Meter,
  MeterIndicator,
  MeterLabel,
  MeterTrack,
  MeterValue,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ole/ui";
import { useId, useState, type ComponentProps } from "react";

const specimenClassName =
  "mx-auto w-full min-w-0 max-w-sm rounded-(--ole-radius-floating) border border-border bg-card px-4 text-card-foreground sm:px-5";

function SwitchField({ label, description, disabled, ...props }: Pick<ComponentProps<typeof Switch>, "checked" | "disabled" | "onCheckedChange"> & {
  label: string;
  description: string;
}) {
  const id = useId();

  return (
    <Field disabled={disabled} className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-0 py-4">
      <Switch {...props} id={id} aria-describedby={`${id}-description`} className="mt-0.5 sm:mt-1" />
      <div className="min-w-0">
        <FieldLabel htmlFor={id} className="min-h-(--ole-interaction-min-hit-target)">{label}</FieldLabel>
        <FieldDescription id={`${id}-description`} className="text-ui-meta">{description}</FieldDescription>
      </div>
    </Field>
  );
}

function TextureSpecimen() {
  const [hatched, setHatched] = useState(true);
  const marked = 72;
  const total = 100;

  return (
    <section aria-label="批阅进度显示设置" data-stage-specimen="" data-visual-scope="component"
      data-switch-specimen="texture" className={specimenClassName}>
      <SwitchField label="显示斜纹" description="用斜纹标出待批阅的部分。"
        checked={hatched} onCheckedChange={setHatched} />
      <Meter value={marked} max={total} locale="zh-CN"
        getAriaValueText={() => `已批阅 ${marked} 份，共 ${total} 份`}
        className="border-t border-border py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <MeterLabel>AI 批阅进度</MeterLabel>
          <MeterValue>{(_formatted, value) => `${value} / ${total} 份`}</MeterValue>
        </div>
        <MeterTrack pattern={hatched ? "hatch" : "solid"} className="h-3">
          <MeterIndicator />
        </MeterTrack>
        <p className="text-ui-meta text-muted-foreground tabular-nums">待批阅 {total - marked} 份</p>
      </Meter>
    </section>
  );
}

function RevisionsSpecimen({ locked }: { locked: boolean }) {
  const titleId = useId();
  const [allowed, setAllowed] = useState(true);
  const studentAccess = locked ? "提交已截止" : allowed ? "可替换已提交的作答" : "每人仅可提交一次";

  return (
    <section aria-labelledby={titleId} data-stage-specimen="" data-visual-scope="component"
      data-switch-specimen={locked ? "locked" : "revisions"} className={specimenClassName}>
      <header className="border-b border-border pt-4 pb-3">
        <h3 id={titleId} className="text-ui-action font-semibold">一次函数课后练习</h3>
      </header>
      <SwitchField label="允许重新提交"
        description={locked ? "作业已截止，提交设置已锁定。" : "在作业截止前，可随时调整此设置。"}
        checked={allowed} disabled={locked} onCheckedChange={setAllowed} />
      <dl className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-border py-3 text-ui-meta">
        <dt className="text-muted-foreground">学生端</dt>
        <dd><span role="status">{studentAccess}</span></dd>
      </dl>
    </section>
  );
}

const projectionStudents = [
  { number: "01", name: "林知夏", score: 92 },
  { number: "02", name: "陈星野", score: 86 },
  { number: "03", name: "许安禾", score: 95 },
];

function ProjectionSpecimen() {
  const [hideNames, setHideNames] = useState(false);

  return (
    <section aria-label="投影名单显示设置" data-stage-specimen="" data-visual-scope="component"
      data-switch-specimen="projection" className={specimenClassName}>
      <SwitchField label="投影时隐藏姓名" description="开启后，讲评名单以学生编号显示。"
        checked={hideNames} onCheckedChange={setHideNames} />
      <Table aria-label="讲评名单" className="border-t border-border text-ui-meta">
        <TableHeader>
          <TableRow className="border-border hover:bg-transparent">
            <TableHead scope="col" className="h-8 px-0">学生</TableHead>
            <TableHead scope="col" className="h-8 px-0 text-right">得分</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {projectionStudents.map(({ number, name, score }) => (
            <TableRow key={number} className="border-border hover:bg-transparent">
              <TableHead scope="row" className="h-auto px-0 py-2 text-foreground">
                {hideNames ? `学生 ${number}` : name}
              </TableHead>
              <TableCell className="px-0 py-2 text-right tabular-nums">{score}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}

export default function SwitchSpecimen({ state }: { state: string }) {
  if (state === "revisions" || state === "locked") {
    return <RevisionsSpecimen key={state} locked={state === "locked"} />;
  }

  if (state === "projection") {
    return <ProjectionSpecimen />;
  }

  return <TextureSpecimen />;
}
