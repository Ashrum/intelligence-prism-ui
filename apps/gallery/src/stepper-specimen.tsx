import { Button, Stepper, type StepperState, type StepperStep } from "@ole/ui";
import { ArrowDownRight, ArrowLeft, ArrowRight, CircleAlert } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { specimenHref } from "./gallery-routes";
import "./stepper-specimen.css";

const stepLabels = { exam: "确认测验", roster: "核对名单", scans: "检查答卷", review: "核对结果" } as const;
type StepId = keyof typeof stepLabels;
type ScanState = StepperState;

const presets = {
  horizontal: { step: "roster", rosterDone: false, scans: "upcoming", hasSecondPage: false },
  vertical: { step: "scans", rosterDone: true, scans: "upcoming", hasSecondPage: true },
  revisit: { step: "review", rosterDone: true, scans: "done", hasSecondPage: true },
  pending: { step: "scans", rosterDone: true, scans: "pending", hasSecondPage: true },
  error: { step: "scans", rosterDone: true, scans: "error", hasSecondPage: false },
} satisfies Record<string, { step: StepId; rosterDone: boolean; scans: ScanState; hasSecondPage: boolean }>;
type Preset = keyof typeof presets;

const exam = "一次函数单元练习";
const classroom = "九年级（2）班";
const rosterStudentIds = new Set(Array.from({ length: 24 }, (_, index) => index + 1));
const scanBatch = {
  studentIds: Array.from({ length: 24 }, (_, index) => index + 1),
  pagesPerSubmission: 2,
  incompleteStudent: 24,
};
const submissionCount = scanBatch.studentIds.length;
const matchedCount = new Set(scanBatch.studentIds.filter((studentId) => rosterStudentIds.has(studentId))).size;
const expectedPages = submissionCount * scanBatch.pagesPerSubmission;

function GradingSteps({ preset }: { preset: Preset }) {
  const initial = presets[preset];
  const [step, setStep] = useState<StepId>(initial.step);
  const [rosterDone, setRosterDone] = useState(initial.rosterDone);
  const [scans, setScans] = useState<ScanState>(initial.scans);
  const [hasSecondPage, setHasSecondPage] = useState(initial.hasSecondPage);
  const [readingReport, setReadingReport] = useState(false);
  const id = useId();
  const panelHeading = useRef<HTMLHeadingElement>(null);
  const issue = useRef<HTMLParagraphElement>(null);
  const nextFocus = useRef<"heading" | "issue" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const observedPages = expectedPages - Number(!hasSecondPage);

  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);

  useLayoutEffect(() => {
    if (nextFocus.current === "heading") panelHeading.current?.focus();
    if (nextFocus.current === "issue") issue.current?.focus();
    nextFocus.current = null;
  }, [step, scans]);

  function go(next: StepId) {
    if (next === step) return;
    nextFocus.current = "heading";
    setStep(next);
  }

  function checkScans(secondPage = hasSecondPage) {
    if (timer.current !== null) return;
    setHasSecondPage(secondPage);
    setReadingReport(true);
    setScans("pending");
    timer.current = setTimeout(() => {
      timer.current = null;
      setReadingReport(false);
      if (!secondPage) {
        nextFocus.current = "issue";
        setScans("error");
        return;
      }
      setScans("done");
      go("review");
    }, 500);
  }

  const steps: StepperStep[] = [
    { id: "exam", label: stepLabels.exam, description: "测验与参考班级", state: "done", selectable: !readingReport },
    { id: "roster", label: stepLabels.roster, description: "按学号匹配", state: rosterDone ? "done" : "upcoming", selectable: !readingReport },
    { id: "scans", label: stepLabels.scans, description: scans === "error" ? "缺少第 2 页" : "扫描页数",
      state: scans, selectable: rosterDone && !readingReport },
    { id: "review", label: stepLabels.review, description: "批阅准备清单",
      selectable: scans === "done" && !readingReport },
  ];

  const vertical = preset === "vertical";
  const previous: Record<Exclude<StepId, "exam">, StepId> = { roster: "exam", scans: "roster", review: "scans" };
  const panelTitles: Record<StepId, string> = {
    exam: "测验与班级",
    roster: rosterDone ? "匹配已确认" : "名册与答卷匹配",
    scans: scans === "done" ? "答卷检查通过" : "扫描页核验",
    review: "批阅准备就绪",
  };

  return <section className="stepper-specimen" aria-labelledby={`${id}-title`} data-stage-specimen="" data-stepper-specimen={preset}>
    <header className="stepper-specimen-heading">
      <div>
        <p className="text-ui-meta text-muted-foreground">智能批阅 · {classroom}</p>
        <h3 id={`${id}-title`} className="stepper-specimen-title">{exam}</h3>
      </div>
      <Button variant="link" size="sm" render={<a href={specimenHref("exam-stepper", "")} />}>
        考试创建向导<ArrowDownRight aria-hidden="true" />
      </Button>
    </header>

    <div className="stepper-specimen-workspace" data-layout={vertical ? "vertical" : "horizontal"}>
      <div className="stepper-specimen-track">
        <Stepper presentation="track" orientation={vertical ? "vertical" : "horizontal"} label="批阅准备步骤"
          steps={steps} value={step} onValueChange={(next) => { if (Object.hasOwn(stepLabels, next)) go(next as StepId); }} />
      </div>

      <section className="stepper-specimen-stage" aria-labelledby={`${id}-active`} aria-busy={readingReport || undefined}>
        <div className="stepper-specimen-context">
          <h4 id={`${id}-active`} ref={panelHeading} tabIndex={-1} className="text-ui-action font-semibold">{panelTitles[step]}</h4>
          {step === "exam" && <p>{classroom} · 数学 · {exam}</p>}
          {step === "scans" && scans === "pending" && <p role="status">{readingReport ? "正在读取本批答卷的检查结果。" : "答卷已进入扫描检查队列。"}</p>}
          {step === "scans" && scans === "error" && (
            <p className="stepper-specimen-issue" ref={issue} tabIndex={-1} role="alert">
              <CircleAlert aria-hidden="true" />学号末尾 {String(scanBatch.incompleteStudent).padStart(3, "0")} 的答卷缺少第 2 页。
            </p>
          )}
          {step === "scans" && scans === "upcoming" && <p>每份答卷应包含 {scanBatch.pagesPerSubmission} 页。</p>}
        </div>
        <div className="stepper-specimen-stage-bottom">
          {step !== "exam" && <dl className="stepper-specimen-evidence">
            {step === "roster" && <>
              <div><dt>班级名册</dt><dd>{rosterStudentIds.size} <span>人</span></dd></div>
              <div><dt>提交答卷</dt><dd>{submissionCount} <span>份</span></dd></div>
            </>}
            {(step === "roster" || step === "review") && <div><dt>已匹配</dt><dd>{matchedCount} <span>份</span></dd></div>}
            {(step === "scans" || step === "review") && <div><dt>已扫描</dt><dd>{observedPages} / {expectedPages} <span>页</span></dd></div>}
          </dl>}
          <div className="stepper-specimen-actions">
            {step !== "exam" && <Button variant="ghost" size="sm" disabled={readingReport} onClick={() => go(previous[step])}>
              <ArrowLeft aria-hidden="true" />上一步
            </Button>}
            {step === "exam" && <Button size="sm" onClick={() => go("roster")}>核对匹配<ArrowRight aria-hidden="true" /></Button>}
            {step === "roster" && <Button size="sm" onClick={() => { setRosterDone(true); go("scans"); }}>
              {rosterDone ? "查看答卷" : "确认匹配"}<ArrowRight aria-hidden="true" />
            </Button>}
            {step === "scans" && <Button size="sm" loading={readingReport}
              onClick={() => scans === "done" ? go("review") : checkScans(scans === "error" || hasSecondPage)}>
              {scans === "error" ? "使用补扫样页" : scans === "done" ? "查看结果" : scans === "pending" ? "读取检查结果" : "检查扫描页"}
              {!readingReport && <ArrowRight aria-hidden="true" />}
            </Button>}
          </div>
        </div>
      </section>
    </div>
  </section>;
}

export default function StepperSpecimen({ state }: { state: string }) {
  const preset = Object.hasOwn(presets, state) ? state as Preset : "horizontal";
  return <GradingSteps key={preset} preset={preset} />;
}
